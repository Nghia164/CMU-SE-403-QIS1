package store

import (
	"sort"
	"time"
)

// ---------- Yêu thích (US-8.5) ----------

// AddFavorite thêm tin vào danh sách yêu thích; thêm lại là không có tác dụng.
func (m *Memory) AddFavorite(userID, listingID string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if _, ok := m.listing[listingID]; !ok {
		return ErrNotFound
	}
	if m.favs == nil {
		m.favs = map[string]map[string]time.Time{}
	}
	if m.favs[userID] == nil {
		m.favs[userID] = map[string]time.Time{}
	}
	if _, dup := m.favs[userID][listingID]; !dup {
		m.favs[userID][listingID] = time.Now()
	}
	return nil
}

func (m *Memory) RemoveFavorite(userID, listingID string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	delete(m.favs[userID], listingID)
}

// Favorites trả các tin yêu thích, mới thêm trước. Tin đã bán hoặc đã gỡ vẫn nằm trong danh sách (client đánh dấu).
func (m *Memory) Favorites(userID string) []Listing {
	m.mu.RLock()
	defer m.mu.RUnlock()
	type fav struct {
		l  Listing
		at time.Time
	}
	var fs []fav
	for id, at := range m.favs[userID] {
		if l, ok := m.listing[id]; ok {
			fs = append(fs, fav{l, at})
		}
	}
	sort.Slice(fs, func(i, j int) bool { return fs[i].at.After(fs[j].at) })
	out := make([]Listing, len(fs))
	for i, f := range fs {
		out[i] = f.l
	}
	return out
}

func (p *Postgres) AddFavorite(userID, listingID string) error {
	c, cancel := ctx()
	defer cancel()
	_, err := p.pool.Exec(c, `insert into favorites (user_id,listing_id) values ($1,$2) on conflict do nothing`, userID, listingID)
	return mapErr(err)
}

func (p *Postgres) RemoveFavorite(userID, listingID string) {
	c, cancel := ctx()
	defer cancel()
	_, err := p.pool.Exec(c, `delete from favorites where user_id=$1 and listing_id=$2`, userID, listingID)
	logErr("RemoveFavorite", err)
}

func (p *Postgres) Favorites(userID string) []Listing {
	c, cancel := ctx()
	defer cancel()
	cols := ""
	for i, col := range splitCols(listingCols) {
		if i > 0 {
			cols += ","
		}
		cols += "l." + col
	}
	rows, err := p.pool.Query(c, `select `+cols+` from favorites f join listings l on l.id=f.listing_id where f.user_id=$1 order by f.created_at desc`, userID)
	if err != nil {
		logErr("Favorites", err)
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

// ---------- Đánh giá người bán (US-8.3) ----------

type Review struct {
	ID        string    `json:"id"`
	OrderID   string    `json:"order_id"`
	SellerID  string    `json:"seller_id"`
	BuyerID   string    `json:"-"`
	BuyerName string    `json:"buyer_name"`
	Rating    int       `json:"rating"`
	Comment   string    `json:"comment"`
	Hidden    bool      `json:"hidden"`
	CreatedAt time.Time `json:"created_at"`
}

// ReviewSummary là điểm trung bình (chỉ tính đánh giá không bị ẩn).
type ReviewSummary struct {
	Average float64 `json:"average"`
	Count   int     `json:"count"`
}

// AddReview lưu đánh giá; mỗi đơn một đánh giá (ErrConflict nếu đã có).
func (m *Memory) AddReview(r Review) (Review, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, x := range m.reviews {
		if x.OrderID == r.OrderID {
			return Review{}, ErrConflict
		}
	}
	r.ID = NewID("rv_")
	if r.CreatedAt.IsZero() {
		r.CreatedAt = time.Now()
	}
	m.reviews = append(m.reviews, r)
	return r, nil
}

func (m *Memory) ReviewOfOrder(orderID string) (Review, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	for _, x := range m.reviews {
		if x.OrderID == orderID {
			return x, nil
		}
	}
	return Review{}, ErrNotFound
}

// ReviewsOf trả đánh giá của người bán, mới nhất trước. includeHidden=true dành cho Admin.
func (m *Memory) ReviewsOf(sellerID string, includeHidden bool) ([]Review, ReviewSummary) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	var out []Review
	var sum, n int
	for i := len(m.reviews) - 1; i >= 0; i-- {
		x := m.reviews[i]
		if x.SellerID != sellerID {
			continue
		}
		if !x.Hidden {
			sum += x.Rating
			n++
		}
		if includeHidden || !x.Hidden {
			out = append(out, x)
		}
	}
	s := ReviewSummary{Count: n}
	if n > 0 {
		s.Average = float64(sum*10/n) / 10
	}
	return out, s
}

func (m *Memory) SetReviewHidden(id string, hidden bool) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	for i := range m.reviews {
		if m.reviews[i].ID == id {
			m.reviews[i].Hidden = hidden
			return nil
		}
	}
	return ErrNotFound
}

func (p *Postgres) AddReview(r Review) (Review, error) {
	c, cancel := ctx()
	defer cancel()
	r.ID = NewID("rv_")
	err := p.pool.QueryRow(c, `insert into reviews (id,order_id,seller_id,buyer_id,buyer_name,rating,comment,created_at) values ($1,$2,$3,$4,$5,$6,$7,coalesce($8::timestamptz, now())) returning created_at`,
		r.ID, r.OrderID, r.SellerID, r.BuyerID, r.BuyerName, r.Rating, r.Comment, nullTime(r.CreatedAt)).Scan(&r.CreatedAt)
	if err != nil {
		return Review{}, mapErr(err)
	}
	return r, nil
}

const reviewCols = `id,order_id,seller_id,buyer_id,buyer_name,rating,comment,hidden,created_at`

func (p *Postgres) ReviewOfOrder(orderID string) (Review, error) {
	c, cancel := ctx()
	defer cancel()
	var r Review
	err := p.pool.QueryRow(c, `select `+reviewCols+` from reviews where order_id=$1`, orderID).
		Scan(&r.ID, &r.OrderID, &r.SellerID, &r.BuyerID, &r.BuyerName, &r.Rating, &r.Comment, &r.Hidden, &r.CreatedAt)
	return r, mapErr(err)
}

func (p *Postgres) ReviewsOf(sellerID string, includeHidden bool) ([]Review, ReviewSummary) {
	c, cancel := ctx()
	defer cancel()
	rows, err := p.pool.Query(c, `select `+reviewCols+` from reviews where seller_id=$1 and ($2 or not hidden) order by created_at desc limit 200`, sellerID, includeHidden)
	if err != nil {
		logErr("ReviewsOf", err)
		return nil, ReviewSummary{}
	}
	defer rows.Close()
	var out []Review
	for rows.Next() {
		var r Review
		if rows.Scan(&r.ID, &r.OrderID, &r.SellerID, &r.BuyerID, &r.BuyerName, &r.Rating, &r.Comment, &r.Hidden, &r.CreatedAt) == nil {
			out = append(out, r)
		}
	}
	var sum ReviewSummary
	var avg *float64
	if err := p.pool.QueryRow(c, `select avg(rating)::float8, count(*) from reviews where seller_id=$1 and not hidden`, sellerID).Scan(&avg, &sum.Count); err == nil && avg != nil {
		sum.Average = float64(int(*avg*10+0.5)) / 10
	}
	return out, sum
}

func (p *Postgres) SetReviewHidden(id string, hidden bool) error {
	c, cancel := ctx()
	defer cancel()
	tag, err := p.pool.Exec(c, `update reviews set hidden=$2 where id=$1`, id, hidden)
	if err == nil && tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return mapErr(err)
}
