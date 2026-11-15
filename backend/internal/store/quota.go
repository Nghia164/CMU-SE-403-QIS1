package store

import (
	"time"
)

// Hạn mức gợi ý AI theo người dùng (US-2.10, CN-6). Đếm theo ngày giờ Việt Nam; mỗi job trừ 1 lượt, job lỗi do
// hệ thống thì hoàn lại. Hạn mức riêng ghi đè hạn mức mặc định; mặc định lấy từ bảng (scope "default") rồi tới cấu hình.

const QuotaDefaultScope = "default"

var vnZone = time.FixedZone("ICT", 7*3600)

// DayVN trả ngày (YYYY-MM-DD) theo giờ Việt Nam; bộ đếm làm mới lúc 00:00 giờ này.
func DayVN(t time.Time) string { return t.In(vnZone).Format("2006-01-02") }

// NextResetVN là 00:00 giờ Việt Nam của ngày kế tiếp.
func NextResetVN(t time.Time) time.Time {
	l := t.In(vnZone)
	return time.Date(l.Year(), l.Month(), l.Day()+1, 0, 0, 0, 0, vnZone)
}

type AIQuotaRow struct {
	UserID string `json:"user_id"`
	Name   string `json:"name"`
	Used   int    `json:"used"`
	Limit  int    `json:"limit"`
	Custom bool   `json:"custom"` // true = có hạn mức riêng
}

/* ---------- Memory ---------- */

func (m *Memory) quotaLimit(scope string, def int) int {
	if v, ok := m.limits[scope]; ok {
		return v
	}
	if v, ok := m.limits[QuotaDefaultScope]; ok {
		return v
	}
	return def
}

func (m *Memory) AIQuotaStatus(userID, day string, def int) (int, int) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	return m.usage[userID+"|"+day], m.quotaLimit(userID, def)
}

func (m *Memory) ConsumeAI(userID, day string, def int) (int, int, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	k, lim := userID+"|"+day, m.quotaLimit(userID, def)
	if m.usage[k] >= lim {
		return m.usage[k], lim, false
	}
	m.usage[k]++
	return m.usage[k], lim, true
}

func (m *Memory) RefundAI(userID, day string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if k := userID + "|" + day; m.usage[k] > 0 {
		m.usage[k]--
	}
}

func (m *Memory) SetAIQuota(scope string, limit int) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if limit < 0 {
		return ErrConflict
	}
	m.limits[scope] = limit
	return nil
}

func (m *Memory) ClearAIQuota(userID string) {
	if userID == QuotaDefaultScope {
		return
	}
	m.mu.Lock()
	defer m.mu.Unlock()
	delete(m.limits, userID)
}

func (m *Memory) AIQuotaTable(day string, def int) (int, []AIQuotaRow) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	var rows []AIQuotaRow
	for _, u := range m.users {
		if u.Role != RoleSeller && u.Role != RoleAdmin {
			continue
		}
		_, custom := m.limits[u.ID]
		rows = append(rows, AIQuotaRow{UserID: u.ID, Name: u.Name, Used: m.usage[u.ID+"|"+day], Limit: m.quotaLimit(u.ID, def), Custom: custom})
	}
	sortRows(rows)
	return m.quotaLimit(QuotaDefaultScope, def), rows
}

func sortRows(r []AIQuotaRow) {
	for i := 1; i < len(r); i++ {
		for j := i; j > 0 && (r[j].Name < r[j-1].Name || (r[j].Name == r[j-1].Name && r[j].UserID < r[j-1].UserID)); j-- {
			r[j], r[j-1] = r[j-1], r[j]
		}
	}
}

/* ---------- Postgres ---------- */

const limitSQL = `coalesce((select max_per_day from ai_quota_limits where scope=$1),
                           (select max_per_day from ai_quota_limits where scope='default'), $2)`

func (p *Postgres) AIQuotaStatus(userID, day string, def int) (int, int) {
	c, cancel := ctx()
	defer cancel()
	var used, lim int
	err := p.pool.QueryRow(c, `select coalesce((select used from ai_usage where user_id=$3 and day=$4::date),0), `+limitSQL, userID, def, userID, day).Scan(&used, &lim)
	logErr("AIQuotaStatus", err)
	return used, lim
}

// ConsumeAI trừ một lượt một cách nguyên tử: upsert chỉ tăng khi used < hạn mức, nên hai yêu cầu đồng thời không vượt mức.
func (p *Postgres) ConsumeAI(userID, day string, def int) (int, int, bool) {
	c, cancel := ctx()
	defer cancel()
	used, lim := p.AIQuotaStatus(userID, day, def)
	if lim <= 0 || used >= lim {
		return used, lim, false
	}
	var n int
	err := p.pool.QueryRow(c, `insert into ai_usage (user_id, day, used) values ($1,$2::date,1)
	  on conflict (user_id, day) do update set used = ai_usage.used + 1 where ai_usage.used < $3 returning used`, userID, day, lim).Scan(&n)
	if err != nil { // không có dòng trả về: đã đủ hạn mức do yêu cầu khác chen vào
		return used, lim, false
	}
	return n, lim, true
}

func (p *Postgres) RefundAI(userID, day string) {
	c, cancel := ctx()
	defer cancel()
	_, err := p.pool.Exec(c, `update ai_usage set used = used - 1 where user_id=$1 and day=$2::date and used > 0`, userID, day)
	logErr("RefundAI", err)
}

func (p *Postgres) SetAIQuota(scope string, limit int) error {
	if limit < 0 {
		return ErrConflict
	}
	c, cancel := ctx()
	defer cancel()
	_, err := p.pool.Exec(c, `insert into ai_quota_limits (scope, max_per_day) values ($1,$2)
	  on conflict (scope) do update set max_per_day=$2, updated_at=now()`, scope, limit)
	return mapErr(err)
}

func (p *Postgres) ClearAIQuota(userID string) {
	c, cancel := ctx()
	defer cancel()
	_, err := p.pool.Exec(c, `delete from ai_quota_limits where scope=$1 and scope <> 'default'`, userID)
	logErr("ClearAIQuota", err)
}

func (p *Postgres) AIQuotaTable(day string, def int) (int, []AIQuotaRow) {
	c, cancel := ctx()
	defer cancel()
	var defLimit int
	logErr("AIQuotaTable", p.pool.QueryRow(c, `select coalesce((select max_per_day from ai_quota_limits where scope='default'), $1)`, def).Scan(&defLimit))
	rows, err := p.pool.Query(c, `select u.id, u.name, coalesce(us.used,0), coalesce(l.max_per_day, $2), l.max_per_day is not null
	  from users u
	  left join ai_usage us on us.user_id=u.id and us.day=$1::date
	  left join ai_quota_limits l on l.scope=u.id
	  where u.role in ('seller','admin') order by u.name, u.id`, day, defLimit)
	if err != nil {
		logErr("AIQuotaTable", err)
		return defLimit, nil
	}
	defer rows.Close()
	var out []AIQuotaRow
	for rows.Next() {
		var r AIQuotaRow
		if rows.Scan(&r.UserID, &r.Name, &r.Used, &r.Limit, &r.Custom) == nil {
			out = append(out, r)
		}
	}
	return defLimit, out
}
