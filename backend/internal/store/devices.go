package store

import "time"

// Device là một thiết bị di động đã đăng ký nhận thông báo đẩy (F6).
type Device struct {
	Token     string    `json:"token"`
	UserID    string    `json:"-"`
	Platform  string    `json:"platform"` // android | ios
	UpdatedAt time.Time `json:"updated_at"`
}

// SaveDevice gắn token với người dùng. Token đã có (kể cả của người khác, ví dụ máy dùng chung đăng nhập tài khoản mới) được chuyển sang người này.
func (m *Memory) SaveDevice(userID, token, platform string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.devices == nil {
		m.devices = map[string]Device{}
	}
	m.devices[token] = Device{Token: token, UserID: userID, Platform: platform, UpdatedAt: time.Now()}
}

// RemoveDevice bỏ token của đúng người đó; token của người khác không bị đụng tới.
func (m *Memory) RemoveDevice(userID, token string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if d, ok := m.devices[token]; ok && d.UserID == userID {
		delete(m.devices, token)
	}
}

// DropDevice xóa token bất kể chủ (dịch vụ đẩy báo token không còn hợp lệ).
func (m *Memory) DropDevice(token string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	delete(m.devices, token)
}

func (m *Memory) DevicesOf(userID string) []Device {
	m.mu.RLock()
	defer m.mu.RUnlock()
	var out []Device
	for _, d := range m.devices {
		if d.UserID == userID {
			out = append(out, d)
		}
	}
	return out
}

func (p *Postgres) SaveDevice(userID, token, platform string) {
	c, cancel := ctx()
	defer cancel()
	_, err := p.pool.Exec(c, `insert into device_tokens (token,user_id,platform) values ($1,$2,$3)
		on conflict (token) do update set user_id=excluded.user_id, platform=excluded.platform, updated_at=now()`, token, userID, platform)
	logErr("SaveDevice", err)
}

func (p *Postgres) RemoveDevice(userID, token string) {
	c, cancel := ctx()
	defer cancel()
	_, err := p.pool.Exec(c, `delete from device_tokens where token=$1 and user_id=$2`, token, userID)
	logErr("RemoveDevice", err)
}

func (p *Postgres) DropDevice(token string) {
	c, cancel := ctx()
	defer cancel()
	_, err := p.pool.Exec(c, `delete from device_tokens where token=$1`, token)
	logErr("DropDevice", err)
}

func (p *Postgres) DevicesOf(userID string) []Device {
	c, cancel := ctx()
	defer cancel()
	rows, err := p.pool.Query(c, `select token, platform, updated_at from device_tokens where user_id=$1 order by updated_at desc limit 10`, userID)
	if err != nil {
		logErr("DevicesOf", err)
		return nil
	}
	defer rows.Close()
	var out []Device
	for rows.Next() {
		d := Device{UserID: userID}
		if err := rows.Scan(&d.Token, &d.Platform, &d.UpdatedAt); err != nil {
			logErr("DevicesOf.scan", err)
			return out
		}
		out = append(out, d)
	}
	return out
}
