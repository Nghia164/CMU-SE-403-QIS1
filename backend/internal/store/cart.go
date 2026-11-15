package store

import (
	"encoding/json"
	"errors"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// Giỏ hàng và thanh toán giả lập (docs/PLAN.md mục 8): giỏ không giữ hàng; Checkout tạo một đơn
// "paid" cho MỖI tin còn bán và đổi tin sang "sold", tất cả trong một giao dịch.

var (
	ErrEmptyCart    = errors.New("giỏ hàng trống")
	ErrNothingToBuy = errors.New("không còn sản phẩm khả dụng trong giỏ")
)

// CheckoutInput là đầu vào của Checkout. Giá luôn lấy từ CSDL, không nhận từ client.
type CheckoutInput struct {
	UserID       string
	Key          string // idempotency key; rỗng = không chống gửi lặp
	Method       string // tên PaymentProvider, hiện là "demo"
	PaymentRef   string
	ReceiverName string
	Phone        string
	Address      string
}

type SkippedItem struct {
	ListingID string `json:"listing_id"`
	Title     string `json:"title"`
}

type CheckoutResult struct {
	Orders   []Order       `json:"orders"`
	Skipped  []SkippedItem `json:"skipped"` // tin đã bán/gỡ giữa lúc thêm vào giỏ và lúc thanh toán
	Replayed bool          `json:"replayed"`
}

func (in CheckoutInput) order(l Listing, now time.Time) Order {
	return Order{
		ID: NewID("DH-"), ListingID: l.ID, ListingTitle: l.Title, BuyerID: in.UserID, SellerID: l.SellerID,
		Amount: l.Price, Method: in.Method, Status: "paid", PaymentRef: in.PaymentRef,
		ReceiverName: in.ReceiverName, Phone: in.Phone, Address: in.Address,
		Events: map[string]time.Time{"placed": now, "paid": now}, CreatedAt: now,
	}
}

/* ---------- Memory ---------- */

func (m *Memory) Cart(userID string) []Listing {
	m.mu.RLock()
	defer m.mu.RUnlock()
	var out []Listing
	for _, id := range m.carts[userID] {
		if l, ok := m.listing[id]; ok {
			out = append(out, l)
		}
	}
	return out
}

func (m *Memory) AddToCart(userID, listingID string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if _, ok := m.listing[listingID]; !ok {
		return ErrNotFound
	}
	for _, id := range m.carts[userID] {
		if id == listingID {
			return nil // đã có: idempotent
		}
	}
	m.carts[userID] = append(m.carts[userID], listingID)
	return nil
}

func (m *Memory) RemoveFromCart(userID, listingID string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	var keep []string
	for _, id := range m.carts[userID] {
		if id != listingID {
			keep = append(keep, id)
		}
	}
	m.carts[userID] = keep
}

func (m *Memory) Checkout(in CheckoutInput) (CheckoutResult, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	ck := in.UserID + ":" + in.Key
	if in.Key != "" {
		if r, ok := m.checkouts[ck]; ok {
			r.Replayed = true
			return r, nil
		}
	}
	var res CheckoutResult
	ids := m.carts[in.UserID]
	if len(ids) == 0 {
		return res, ErrEmptyCart
	}
	now := time.Now()
	for _, id := range ids {
		l, ok := m.listing[id]
		if !ok || l.Status != "active" || l.SellerID == in.UserID {
			res.Skipped = append(res.Skipped, SkippedItem{ListingID: id, Title: l.Title})
			continue
		}
		o := in.order(l, now)
		m.orders[o.ID] = o
		l.Status = "sold"
		m.listing[id] = l
		res.Orders = append(res.Orders, o)
	}
	delete(m.carts, in.UserID)
	if len(res.Orders) == 0 {
		return res, ErrNothingToBuy
	}
	if in.Key != "" {
		m.checkouts[ck] = res
	}
	return res, nil
}

/* ---------- Postgres ---------- */

func (p *Postgres) Cart(userID string) []Listing {
	c, cancel := ctx()
	defer cancel()
	cols := "l." + strings.ReplaceAll(listingCols, ",", ",l.")
	rows, err := p.pool.Query(c, `select `+cols+` from cart_items ci join listings l on l.id=ci.listing_id where ci.user_id=$1 order by ci.created_at, l.id`, userID)
	if err != nil {
		logErr("Cart", err)
		return nil
	}
	defer rows.Close()
	var out []Listing
	for rows.Next() {
		if l, err := scanListing(rows); err == nil {
			out = append(out, l)
		}
	}
	return out
}

func (p *Postgres) AddToCart(userID, listingID string) error {
	c, cancel := ctx()
	defer cancel()
	_, err := p.pool.Exec(c, `insert into cart_items (user_id, listing_id) values ($1,$2) on conflict do nothing`, userID, listingID)
	var pe *pgconn.PgError
	if errors.As(err, &pe) && pe.Code == "23503" { // khóa ngoại: tin không tồn tại
		return ErrNotFound
	}
	return mapErr(err)
}

func (p *Postgres) RemoveFromCart(userID, listingID string) {
	c, cancel := ctx()
	defer cancel()
	_, err := p.pool.Exec(c, `delete from cart_items where user_id=$1 and listing_id=$2`, userID, listingID)
	logErr("RemoveFromCart", err)
}

// Checkout chạy trong MỘT giao dịch: khóa theo người mua (idempotency an toàn khi gửi đồng thời), khóa các
// tin theo thứ tự id (tránh deadlock), kiểm tra còn bán, tạo đơn, đổi tin sang sold, làm trống giỏ.
// Chỉ mục duy nhất one_paid_order_per_listing là chốt chặn cuối cùng chống bán trùng.
func (p *Postgres) Checkout(in CheckoutInput) (CheckoutResult, error) {
	c, cancel := ctx()
	defer cancel()
	var res CheckoutResult
	tx, err := p.pool.Begin(c)
	if err != nil {
		return res, err
	}
	defer func() { _ = tx.Rollback(c) }()
	if _, err := tx.Exec(c, `select pg_advisory_xact_lock(hashtext($1))`, "checkout:"+in.UserID); err != nil {
		return res, err
	}
	if in.Key != "" {
		var raw []byte
		switch err := tx.QueryRow(c, `select result from checkouts where user_id=$1 and key=$2`, in.UserID, in.Key).Scan(&raw); {
		case err == nil:
			if err := json.Unmarshal(raw, &res); err != nil {
				return res, err
			}
			res.Replayed = true
			return res, nil
		case !errors.Is(err, pgx.ErrNoRows):
			return res, err
		}
	}
	rows, err := tx.Query(c, `select `+listingCols+` from listings where id in (select listing_id from cart_items where user_id=$1) order by id for update`, in.UserID)
	if err != nil {
		return res, err
	}
	var ls []Listing
	for rows.Next() {
		l, err := scanListing(rows)
		if err != nil {
			rows.Close()
			return res, err
		}
		ls = append(ls, l)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return res, err
	}
	if len(ls) == 0 {
		return res, ErrEmptyCart
	}
	now := time.Now()
	for _, l := range ls {
		if l.Status != "active" || l.SellerID == in.UserID {
			res.Skipped = append(res.Skipped, SkippedItem{ListingID: l.ID, Title: l.Title})
			continue
		}
		o := in.order(l, now)
		if _, err := tx.Exec(c, `insert into orders (`+orderCols+`) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
			o.ID, o.ListingID, o.ListingTitle, o.BuyerID, o.SellerID, o.Amount, o.Method, o.Status,
			o.ReceiverName, o.Phone, o.Address, o.Events, o.PaymentRef, o.CreatedAt); err != nil {
			return res, mapErr(err)
		}
		if _, err := tx.Exec(c, `update listings set status='sold' where id=$1`, l.ID); err != nil {
			return res, err
		}
		res.Orders = append(res.Orders, o)
	}
	if _, err := tx.Exec(c, `delete from cart_items where user_id=$1`, in.UserID); err != nil {
		return res, err
	}
	if len(res.Orders) > 0 && in.Key != "" {
		raw, _ := json.Marshal(res)
		if _, err := tx.Exec(c, `insert into checkouts (user_id,key,result) values ($1,$2,$3)`, in.UserID, in.Key, raw); err != nil {
			return res, mapErr(err)
		}
	}
	if err := tx.Commit(c); err != nil {
		return res, err
	}
	if len(res.Orders) == 0 {
		return res, ErrNothingToBuy
	}
	return res, nil
}
