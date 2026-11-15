package store

import (
	"encoding/json"
	"sort"
	"time"
)

// Draft là bản nháp của wizard đăng tin (US-2.9, QA-U2). Bản AI gợi ý (AI) và bản người bán đã sửa (Form)
// được lưu riêng để so sánh và đo chất lượng AI; cả hai là JSON do client định dạng.
type Draft struct {
	ID        string          `json:"id"`
	SellerID  string          `json:"-"`
	JobID     string          `json:"job_id,omitempty"`
	ImageKeys []string        `json:"image_keys"`
	AI        json.RawMessage `json:"ai,omitempty"`
	Form      json.RawMessage `json:"form,omitempty"`
	CreatedAt time.Time       `json:"created_at"`
	UpdatedAt time.Time       `json:"updated_at"`
}

// SaveDraft tạo mới (ID rỗng) hoặc ghi đè nháp của chính người bán. Nháp của người khác: ErrNotFound.
func (m *Memory) SaveDraft(d Draft) (Draft, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.drafts == nil {
		m.drafts = map[string]Draft{}
	}
	now := time.Now()
	if d.ID == "" {
		d.ID, d.CreatedAt = NewID("d_"), now
	} else {
		old, ok := m.drafts[d.ID]
		if !ok || old.SellerID != d.SellerID {
			return Draft{}, ErrNotFound
		}
		d.CreatedAt = old.CreatedAt
	}
	d.UpdatedAt = now
	m.drafts[d.ID] = d
	return d, nil
}

func (m *Memory) Draft(sellerID, id string) (Draft, error) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	d, ok := m.drafts[id]
	if !ok || d.SellerID != sellerID {
		return Draft{}, ErrNotFound
	}
	return d, nil
}

func (m *Memory) DraftsOf(sellerID string) []Draft {
	m.mu.RLock()
	defer m.mu.RUnlock()
	var out []Draft
	for _, d := range m.drafts {
		if d.SellerID == sellerID {
			out = append(out, d)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].UpdatedAt.After(out[j].UpdatedAt) })
	return out
}

func (m *Memory) DeleteDraft(sellerID, id string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if d, ok := m.drafts[id]; ok && d.SellerID == sellerID {
		delete(m.drafts, id)
	}
}

func (p *Postgres) SaveDraft(d Draft) (Draft, error) {
	c, cancel := ctx()
	defer cancel()
	if d.ImageKeys == nil {
		d.ImageKeys = []string{}
	}
	if d.ID == "" {
		d.ID = NewID("d_")
		err := p.pool.QueryRow(c, `insert into listing_drafts (id,seller_id,job_id,image_keys,ai,form) values ($1,$2,$3,$4,$5,$6) returning created_at,updated_at`,
			d.ID, d.SellerID, d.JobID, d.ImageKeys, d.AI, d.Form).Scan(&d.CreatedAt, &d.UpdatedAt)
		return d, mapErr(err)
	}
	err := p.pool.QueryRow(c, `update listing_drafts set job_id=$3,image_keys=$4,ai=$5,form=$6,updated_at=now() where id=$1 and seller_id=$2 returning created_at,updated_at`,
		d.ID, d.SellerID, d.JobID, d.ImageKeys, d.AI, d.Form).Scan(&d.CreatedAt, &d.UpdatedAt)
	return d, mapErr(err)
}

const draftCols = `id,seller_id,job_id,image_keys,ai,form,created_at,updated_at`

func (p *Postgres) Draft(sellerID, id string) (Draft, error) {
	c, cancel := ctx()
	defer cancel()
	var d Draft
	err := p.pool.QueryRow(c, `select `+draftCols+` from listing_drafts where id=$1 and seller_id=$2`, id, sellerID).
		Scan(&d.ID, &d.SellerID, &d.JobID, &d.ImageKeys, &d.AI, &d.Form, &d.CreatedAt, &d.UpdatedAt)
	return d, mapErr(err)
}

func (p *Postgres) DraftsOf(sellerID string) []Draft {
	c, cancel := ctx()
	defer cancel()
	rows, err := p.pool.Query(c, `select `+draftCols+` from listing_drafts where seller_id=$1 order by updated_at desc limit 50`, sellerID)
	if err != nil {
		logErr("DraftsOf", err)
		return nil
	}
	defer rows.Close()
	var out []Draft
	for rows.Next() {
		var d Draft
		if rows.Scan(&d.ID, &d.SellerID, &d.JobID, &d.ImageKeys, &d.AI, &d.Form, &d.CreatedAt, &d.UpdatedAt) == nil {
			out = append(out, d)
		}
	}
	return out
}

func (p *Postgres) DeleteDraft(sellerID, id string) {
	c, cancel := ctx()
	defer cancel()
	_, err := p.pool.Exec(c, `delete from listing_drafts where id=$1 and seller_id=$2`, id, sellerID)
	logErr("DeleteDraft", err)
}
