// Package push gửi thông báo đẩy tới app di động qua Expo Push Service (bọc FCM cho Android và APNs cho iOS).
// Gửi lỗi không bao giờ chặn nghiệp vụ: thông báo vẫn nằm trong ứng dụng và đến qua SSE/GET /notifications.
package push

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"masm/backend/internal/store"
)

const DefaultURL = "https://exp.host/--/api/v2/push/send"

// Message là một thông báo gửi tới một thiết bị.
type Message struct {
	To    string         `json:"to"`
	Title string         `json:"title"`
	Body  string         `json:"body"`
	Data  map[string]any `json:"data,omitempty"`
	Sound string         `json:"sound,omitempty"`
}

// Sender gửi một lô tin và trả danh sách token không còn hợp lệ (thiết bị đã gỡ app).
type Sender interface {
	Send(ctx context.Context, msgs []Message) (invalid []string, err error)
}

// Expo gọi Expo Push API. AccessToken tùy chọn (bật "Enhanced Security" trong tài khoản Expo thì bắt buộc).
type Expo struct {
	URL         string
	AccessToken string
	HTTP        *http.Client
}

// ValidToken kiểm tra dạng token Expo: ExponentPushToken[...] hoặc ExpoPushToken[...].
func ValidToken(t string) bool {
	if len(t) < 20 || len(t) > 200 || !strings.HasSuffix(t, "]") {
		return false
	}
	return strings.HasPrefix(t, "ExponentPushToken[") || strings.HasPrefix(t, "ExpoPushToken[")
}

func (e Expo) Send(ctx context.Context, msgs []Message) ([]string, error) {
	if len(msgs) == 0 {
		return nil, nil
	}
	url := e.URL
	if url == "" {
		url = DefaultURL
	}
	hc := e.HTTP
	if hc == nil {
		hc = &http.Client{Timeout: 10 * time.Second}
	}
	b, _ := json.Marshal(msgs)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, url, bytes.NewReader(b))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")
	if e.AccessToken != "" {
		req.Header.Set("Authorization", "Bearer "+e.AccessToken)
	}
	res, err := hc.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	body, _ := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if res.StatusCode/100 != 2 {
		return nil, fmt.Errorf("expo push: HTTP %d", res.StatusCode)
	}
	var out struct {
		Data []struct {
			Status  string `json:"status"`
			Details struct {
				Error string `json:"error"`
			} `json:"details"`
		} `json:"data"`
	}
	if err := json.Unmarshal(body, &out); err != nil {
		return nil, fmt.Errorf("expo push: phản hồi không hợp lệ: %w", err)
	}
	var invalid []string
	for i, t := range out.Data {
		if i < len(msgs) && t.Status == "error" && t.Details.Error == "DeviceNotRegistered" {
			invalid = append(invalid, msgs[i].To)
		}
	}
	return invalid, nil
}

// Pusher đổi thông báo trong ứng dụng thành thông báo đẩy tới mọi thiết bị của người nhận.
type Pusher struct {
	Repo   store.Repo
	Sender Sender
}

// Notify gửi đồng bộ (gọi trong goroutine riêng ở nơi dùng). Token bị báo không hợp lệ sẽ bị xóa.
func (p *Pusher) Notify(n store.Notification) {
	if p == nil || p.Sender == nil {
		return
	}
	devs := p.Repo.DevicesOf(n.UserID)
	if len(devs) == 0 {
		return
	}
	msgs := make([]Message, 0, len(devs))
	for _, d := range devs {
		msgs = append(msgs, Message{
			To: d.Token, Title: n.Title, Body: n.Body, Sound: "default",
			Data: map[string]any{"id": n.ID, "kind": n.Kind, "link": n.Link},
		})
	}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	invalid, err := p.Sender.Send(ctx, msgs)
	if err != nil {
		slog.Warn("push: gửi thất bại", "err", err, "user_id", n.UserID)
		return
	}
	for _, t := range invalid {
		p.Repo.DropDevice(t)
	}
}
