package store

import (
	"strings"
	"time"
)

// AIPriceSample ghép một tin đăng có dùng gợi ý AI với giá AI đề xuất và (nếu đã bán) giá bán thực (B14).
// Nguồn: nhật ký `listing.ai_job` (tin nào dùng job nào), `ai_jobs.result` (giá AI) và `orders` (giá bán thực).
type AIPriceSample struct {
	ListingID    string
	JobID        string
	Category     string
	Condition    string
	AIQuick      int64
	AIOptimal    int64 // 0 nghĩa là AI không đề xuất giá (thiếu dữ liệu)
	AIConfidence int
	ListingPrice int64     // giá niêm yết hiện tại (sau khi người bán sửa)
	SoldAmount   int64     // 0 nếu chưa bán; giá bán thực là số tiền của đơn
	SoldAt       time.Time // zero nếu chưa bán
}

func (m *Memory) AIPriceSamples() []AIPriceSample {
	m.mu.RLock()
	defer m.mu.RUnlock()
	var out []AIPriceSample
	seen := map[string]bool{}
	for _, a := range m.audits {
		if a.Action != "listing.ai_job" {
			continue
		}
		lid, jid, ok := strings.Cut(a.Target, ": ")
		if !ok || seen[lid] {
			continue
		}
		l, lok := m.listing[lid]
		j, jok := m.jobs[jid]
		if !lok || !jok || j.Status != "SUCCEEDED" || j.Result == nil {
			continue
		}
		seen[lid] = true
		s := AIPriceSample{ListingID: lid, JobID: jid, Category: l.Category, Condition: l.Condition,
			AIQuick: j.Result.Quick, AIOptimal: j.Result.Optimal, AIConfidence: j.Result.Confidence, ListingPrice: l.Price}
		for _, o := range m.orders {
			if o.ListingID == lid && paidLike(o.Status) {
				s.SoldAmount, s.SoldAt = o.Amount, o.CreatedAt
			}
		}
		out = append(out, s)
	}
	return out
}

func (p *Postgres) AIPriceSamples() []AIPriceSample {
	c, cancel := ctx()
	defer cancel()
	rows, err := p.pool.Query(c, `
	  select distinct on (l.id) l.id, j.id, l.category, l.condition,
	         coalesce((j.result->>'price_quick')::bigint,0), coalesce((j.result->>'price_optimal')::bigint,0), coalesce((j.result->>'confidence')::int,0),
	         l.price, coalesce(o.amount,0), o.created_at
	  from audit_logs a
	  join listings l on l.id = split_part(a.target, ': ', 1)
	  join ai_jobs j on j.id = split_part(a.target, ': ', 2) and j.status='SUCCEEDED' and j.result is not null
	  left join orders o on o.listing_id = l.id and o.status in ('paid','shipping','delivered')
	  where a.action='listing.ai_job'
	  order by l.id, a.created_at desc`)
	if err != nil {
		logErr("AIPriceSamples", err)
		return nil
	}
	defer rows.Close()
	var out []AIPriceSample
	for rows.Next() {
		var s AIPriceSample
		var soldAt *time.Time
		if err := rows.Scan(&s.ListingID, &s.JobID, &s.Category, &s.Condition, &s.AIQuick, &s.AIOptimal, &s.AIConfidence, &s.ListingPrice, &s.SoldAmount, &soldAt); err != nil {
			logErr("AIPriceSamples.scan", err)
			continue
		}
		if soldAt != nil {
			s.SoldAt = *soldAt
		}
		out = append(out, s)
	}
	return out
}
