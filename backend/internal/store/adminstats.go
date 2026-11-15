package store



// AIStats tổng hợp chất lượng AI từ các job (US-5.6).
type AIStats struct {
	Total        int     `json:"total"`
	Succeeded    int     `json:"succeeded"`
	Failed       int     `json:"failed"`
	SuccessRate  float64 `json:"success_rate"`
	AvgConfidence float64 `json:"avg_confidence"`
	// Số tin đăng có dùng gợi ý AI.
	AIListings int `json:"ai_listings"`
}

func (m *Memory) Audits(limit int) []AuditLog {
	m.mu.RLock()
	defer m.mu.RUnlock()
	out := make([]AuditLog, 0, limit)
	for i := len(m.audits) - 1; i >= 0 && len(out) < limit; i-- {
		out = append(out, m.audits[i])
	}
	return out
}

func (m *Memory) AIStats() AIStats {
	m.mu.RLock()
	defer m.mu.RUnlock()
	var s AIStats
	var conf, n int
	for _, j := range m.jobs {
		s.Total++
		switch j.Status {
		case "SUCCEEDED":
			s.Succeeded++
			if j.Result != nil {
				conf += j.Result.Confidence
				n++
			}
		case "FAILED":
			s.Failed++
		}
	}
	for _, l := range m.listing {
		if l.AIGenerated {
			s.AIListings++
		}
	}
	return finishAIStats(s, conf, n)
}

func finishAIStats(s AIStats, conf, n int) AIStats {
	if done := s.Succeeded + s.Failed; done > 0 {
		s.SuccessRate = float64(s.Succeeded*1000/done) / 10
	}
	if n > 0 {
		s.AvgConfidence = float64(conf*10/n) / 10
	}
	return s
}

func (p *Postgres) Audits(limit int) []AuditLog {
	c, cancel := ctx()
	defer cancel()
	rows, err := p.pool.Query(c, `select id,actor_id,action,target,created_at from audit_logs order by created_at desc limit $1`, limit)
	if err != nil {
		logErr("Audits", err)
		return nil
	}
	defer rows.Close()
	var out []AuditLog
	for rows.Next() {
		var a AuditLog
		if rows.Scan(&a.ID, &a.ActorID, &a.Action, &a.Target, &a.CreatedAt) == nil {
			out = append(out, a)
		}
	}
	return out
}

func (p *Postgres) AIStats() AIStats {
	c, cancel := ctx()
	defer cancel()
	var s AIStats
	var avg *float64
	err := p.pool.QueryRow(c, `select count(*), count(*) filter (where status='SUCCEEDED'), count(*) filter (where status='FAILED'),
	  avg((result->>'confidence')::float8) filter (where status='SUCCEEDED'),
	  (select count(*) from listings where ai_generated) from ai_jobs`).Scan(&s.Total, &s.Succeeded, &s.Failed, &avg, &s.AIListings)
	logErr("AIStats", err)
	if done := s.Succeeded + s.Failed; done > 0 {
		s.SuccessRate = float64(s.Succeeded*1000/done) / 10
	}
	if avg != nil {
		s.AvgConfidence = float64(int(*avg*10+0.5)) / 10
	}
	return s
}

