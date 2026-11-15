package store

import (
	"context"
	"strings"
	"time"
)

// DeletedUserName là tên hiển thị thay cho người dùng đã xóa tài khoản (C28).
const DeletedUserName = "Người dùng đã xóa"

// Thời hạn lưu dữ liệu (docs/PRIVACY-POLICY.md mục "Thời gian lưu"; C29).
const (
	DraftRetention      = 30 * 24 * time.Hour
	AIHistoryRetention  = 180 * 24 * time.Hour
	TokenGraceRetention = 7 * 24 * time.Hour
)

// PurgeResult là số bản ghi đã xóa trong một lần dọn.
type PurgeResult struct {
	Drafts      int `json:"drafts"`
	AIJobs      int `json:"ai_jobs"`
	Suggestions int `json:"suggestions"`
	Tokens      int `json:"tokens"`
}

// ---------------------------------------------------------------- RAM

// AnonymizeUser xóa tài khoản bằng cách ẩn danh. Từ chối (ErrConflict) khi còn đơn đang xử lý (đã thanh toán hoặc đang giao).
func (m *Memory) AnonymizeUser(id string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	u, ok := m.users[id]
	if !ok {
		return ErrNotFound
	}
	for _, o := range m.orders {
		if (o.BuyerID == id || o.SellerID == id) && (o.Status == "paid" || o.Status == "shipping") {
			return ErrConflict
		}
	}
	now := time.Now()
	u.Name, u.Email, u.PasswordHash, u.Status = DeletedUserName, "deleted-"+id+"@deleted.invalid", "", "deleted"
	u.Phone, u.Address, u.Bio, u.AvatarKey = "", "", "", ""
	u.TokenVersion++
	u.DeletedAt = now
	m.users[id] = u
	for k, j := range m.jobs {
		if j.SellerID == id {
			delete(m.jobs, k)
		}
	}
	for k, t := range m.tokens {
		if t.UserID == id {
			delete(m.tokens, k)
		}
	}
	for k, d := range m.devices {
		if d.UserID == id {
			delete(m.devices, k)
		}
	}
	for k, d := range m.drafts {
		if d.SellerID == id {
			delete(m.drafts, k)
		}
	}
	delete(m.carts, id)
	delete(m.favs, id)
	kept := m.notifs[:0]
	for _, n := range m.notifs {
		if n.UserID != id {
			kept = append(kept, n)
		}
	}
	m.notifs = kept
	for k, l := range m.listing {
		if l.SellerID != id {
			continue
		}
		l.SellerName = DeletedUserName
		l.ImageKeys = nil
		if l.Status == "active" || l.Status == "hidden" {
			l.Status = "removed"
		}
		m.listing[k] = l
	}
	for k, o := range m.orders {
		if o.BuyerID == id {
			o.ReceiverName, o.Phone, o.Address = "", "", ""
			m.orders[k] = o
		}
	}
	for i := range m.reviews {
		if m.reviews[i].BuyerID == id {
			m.reviews[i].BuyerName = DeletedUserName
			m.reviews[i].Comment = ""
		}
	}
	for cid, ms := range m.msgs {
		for i := range ms {
			if ms[i].SenderID == id {
				ms[i].Body = "[Tin nhắn đã xóa]"
			}
		}
		m.msgs[cid] = ms
	}
	return nil
}

// Purge xóa dữ liệu quá hạn lưu (C29).
func (m *Memory) Purge(now time.Time) PurgeResult {
	m.mu.Lock()
	defer m.mu.Unlock()
	var r PurgeResult
	for k, d := range m.drafts {
		if now.Sub(d.UpdatedAt) > DraftRetention {
			delete(m.drafts, k)
			r.Drafts++
		}
	}
	for k, j := range m.jobs {
		if now.Sub(j.CreatedAt) > AIHistoryRetention {
			delete(m.jobs, k)
			r.AIJobs++
		}
	}
	for k, t := range m.tokens {
		if now.Sub(t.ExpiresAt) > TokenGraceRetention {
			delete(m.tokens, k)
			r.Tokens++
		}
	}
	return r
}

// ---------------------------------------------------------------- Postgres

// AnonymizeUser: một giao dịch. Khóa hàng người dùng, từ chối khi còn đơn đang xử lý, rồi ẩn danh hồ sơ và xóa dữ liệu
// chỉ có ý nghĩa với chính chủ. Đơn, đánh giá và nhật ký quản trị được giữ (ẩn danh) để không làm hỏng lịch sử của người khác.
func (p *Postgres) AnonymizeUser(id string) error {
	c, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	tx, err := p.pool.Begin(c)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(c) }()
	var status string
	if err := tx.QueryRow(c, `select status from users where id=$1 for update`, id).Scan(&status); err != nil {
		return mapErr(err)
	}
	var open int
	if err := tx.QueryRow(c, `select count(*) from orders where (buyer_id=$1 or seller_id=$1) and status in ('paid','shipping')`, id).Scan(&open); err != nil {
		return err
	}
	if open > 0 {
		return ErrConflict
	}
	steps := []string{
		`update users set name=$2, email='deleted-'||id||'@deleted.invalid', password_hash='', status='deleted', phone='', address='', bio='',
		   avatar_key='', token_version=token_version+1, deleted_at=now(), failed_logins=0, locked_until=null where id=$1`,
		`delete from refresh_tokens where user_id=$1`,
		`delete from device_tokens where user_id=$1`,
		`delete from listing_drafts where seller_id=$1`,
		`delete from cart_items where user_id=$1`,
		`delete from favorites where user_id=$1`,
		`delete from notifications where user_id=$1`,
		`delete from suggestion_history where ai_job_id in (select id from ai_jobs where seller_id=$1)`,
		`delete from ai_jobs where seller_id=$1`,
		`update listings set seller_name=$2, image_keys='{}', status=case when status in ('active','hidden') then 'removed' else status end where seller_id=$1`,
		`update orders set receiver_name='', phone='', address='' where buyer_id=$1`,
		`update reviews set buyer_name=$2, comment='' where buyer_id=$1`,
		`update messages set body='[Tin nhắn đã xóa]' where sender_id=$1`,
		`update conversations set last_message='' where buyer_id=$1 or seller_id=$1`,
	}
	for _, q := range steps {
		var err error
		if strings.Contains(q, "$2") {
			_, err = tx.Exec(c, q, id, DeletedUserName)
		} else {
			_, err = tx.Exec(c, q, id)
		}
		if err != nil {
			return err
		}
	}
	return tx.Commit(c)
}

// Purge xóa dữ liệu quá hạn lưu (C29): bản nháp 30 ngày kể từ lần sửa cuối, kết quả và lịch sử gợi ý AI 180 ngày,
// token hết hạn quá 7 ngày. Chạy lại bao nhiêu lần cũng được.
func (p *Postgres) Purge(now time.Time) PurgeResult {
	c, cancel := context.WithTimeout(context.Background(), time.Minute)
	defer cancel()
	var r PurgeResult
	run := func(dst *int, q string, args ...any) {
		tag, err := p.pool.Exec(c, q, args...)
		logErr("Purge", err)
		if err == nil {
			*dst = int(tag.RowsAffected())
		}
	}
	run(&r.Drafts, `delete from listing_drafts where updated_at < $1`, now.Add(-DraftRetention))
	old := now.Add(-AIHistoryRetention)
	run(&r.Suggestions, `delete from suggestion_history where created_at < $1`, old)
	// comparables tự xóa theo (on delete cascade); job còn được tham chiếu bởi lịch sử gợi ý mới hơn thì giữ lại.
	run(&r.AIJobs, `delete from ai_jobs j where j.created_at < $1 and not exists (select 1 from suggestion_history s where s.ai_job_id=j.id)`, old)
	run(&r.Tokens, `delete from refresh_tokens where expires_at < $1`, now.Add(-TokenGraceRetention))
	return r
}
