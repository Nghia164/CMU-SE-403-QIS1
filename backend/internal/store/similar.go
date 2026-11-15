package store

import (
	"math"
	"sort"
)

// SimilarListings trả tối đa limit tin đang bán gần giống tin id (US-4.4). Bản RAM không có vector nên
// xếp theo cùng danh mục rồi giá gần nhất.
func (m *Memory) SimilarListings(id string, limit int) []Listing {
	m.mu.RLock()
	defer m.mu.RUnlock()
	base, ok := m.listing[id]
	if !ok {
		return nil
	}
	var out []Listing
	for _, l := range m.listing {
		if l.ID != id && l.Status == "active" && l.Category == base.Category {
			out = append(out, l)
		}
	}
	sort.Slice(out, func(i, j int) bool {
		return math.Abs(float64(out[i].Price-base.Price)) < math.Abs(float64(out[j].Price-base.Price))
	})
	if len(out) > limit {
		out = out[:limit]
	}
	return out
}

// SimilarListings dùng khoảng cách cosine của pgvector khi tin gốc đã có embedding; chưa có thì
// dự phòng theo cùng danh mục và giá gần nhất.
func (p *Postgres) SimilarListings(id string, limit int) []Listing {
	c, cancel := ctx()
	defer cancel()
	cols := ""
	for i, col := range splitCols(listingCols) {
		if i > 0 {
			cols += ","
		}
		cols += "l." + col
	}
	q := `select ` + cols + ` from listings l, listings b
	  where b.id=$1 and l.id<>b.id and l.status='active' and `
	var sql string
	var has bool
	_ = p.pool.QueryRow(c, `select embedding is not null from listings where id=$1`, id).Scan(&has)
	if has {
		sql = q + `l.embedding is not null order by l.embedding <=> b.embedding limit $2`
	} else {
		sql = q + `l.category=b.category order by abs(l.price-b.price) limit $2`
	}
	rows, err := p.pool.Query(c, sql, id, limit)
	if err != nil {
		logErr("SimilarListings", err)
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

func splitCols(s string) []string {
	var out []string
	cur := ""
	for _, r := range s {
		if r == ',' {
			out = append(out, cur)
			cur = ""
			continue
		}
		cur += string(r)
	}
	return append(out, cur)
}
