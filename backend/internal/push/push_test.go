package push

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"

	"masm/backend/internal/store"
)

func TestValidToken(t *testing.T) {
	for tok, want := range map[string]bool{
		"ExponentPushToken[abcdefghijklmnopqrstuv]": true,
		"ExpoPushToken[abcdefghijklmnopqrstuvwxyz]": true,
		"ExponentPushToken[]":                       false,
		"abc":                                       false,
		"ExponentPushToken[abcdefghijklmnopqrstuv":  false,
		"<script>alert(1)</script>xxxxxxxxxxxxxxxxxx": false,
	} {
		if got := ValidToken(tok); got != want {
			t.Errorf("ValidToken(%q) = %v, muốn %v", tok, got, want)
		}
	}
}

func TestExpoSendReportsInvalidTokens(t *testing.T) {
	var got []Message
	var auth string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		auth = r.Header.Get("Authorization")
		b, _ := io.ReadAll(r.Body)
		_ = json.Unmarshal(b, &got)
		io.WriteString(w, `{"data":[{"status":"ok"},{"status":"error","details":{"error":"DeviceNotRegistered"}}]}`)
	}))
	defer srv.Close()
	e := Expo{URL: srv.URL, AccessToken: "secret"}
	bad, err := e.Send(context.Background(), []Message{{To: "ExponentPushToken[a]", Title: "x"}, {To: "ExponentPushToken[b]", Title: "y"}})
	if err != nil {
		t.Fatal(err)
	}
	if len(bad) != 1 || bad[0] != "ExponentPushToken[b]" {
		t.Fatalf("token không hợp lệ = %v", bad)
	}
	if len(got) != 2 || auth != "Bearer secret" {
		t.Fatalf("yêu cầu gửi đi sai: %v %q", got, auth)
	}
}

func TestExpoSendHTTPError(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(500) }))
	defer srv.Close()
	if _, err := (Expo{URL: srv.URL}).Send(context.Background(), []Message{{To: "t"}}); err == nil {
		t.Fatal("HTTP 500 phải là lỗi")
	}
}

type fakeSender struct {
	sent    []Message
	invalid []string
}

func (f *fakeSender) Send(_ context.Context, m []Message) ([]string, error) {
	f.sent = append(f.sent, m...)
	return f.invalid, nil
}

func TestPusherSendsToAllDevicesAndDropsInvalid(t *testing.T) {
	repo := store.NewMemory()
	repo.SaveDevice("u1", "ExponentPushToken[one]", "android")
	repo.SaveDevice("u1", "ExponentPushToken[two]", "ios")
	repo.SaveDevice("u2", "ExponentPushToken[other]", "ios")
	f := &fakeSender{invalid: []string{"ExponentPushToken[two]"}}
	p := &Pusher{Repo: repo, Sender: f}
	p.Notify(store.Notification{ID: "n1", UserID: "u1", Kind: "message", Title: "Tin mới", Body: "Xin chào", Link: "/messages/c1"})
	if len(f.sent) != 2 {
		t.Fatalf("gửi %d tin, muốn 2 (không gửi cho người khác)", len(f.sent))
	}
	if f.sent[0].Data["link"] != "/messages/c1" {
		t.Fatalf("thiếu link: %v", f.sent[0].Data)
	}
	if left := repo.DevicesOf("u1"); len(left) != 1 || left[0].Token != "ExponentPushToken[one]" {
		t.Fatalf("token hỏng chưa bị xóa: %v", left)
	}
	// Không có thiết bị: không gọi dịch vụ.
	f.sent = nil
	p.Notify(store.Notification{UserID: "nobody"})
	if len(f.sent) != 0 {
		t.Fatal("không có thiết bị thì không được gửi")
	}
	var nilP *Pusher
	nilP.Notify(store.Notification{UserID: "u1"}) // không panic khi tắt tính năng
}

func TestDeviceMovesToNewOwner(t *testing.T) {
	repo := store.NewMemory()
	repo.SaveDevice("a", "ExponentPushToken[x]", "android")
	repo.SaveDevice("b", "ExponentPushToken[x]", "android") // máy dùng chung đổi tài khoản
	if len(repo.DevicesOf("a")) != 0 || len(repo.DevicesOf("b")) != 1 {
		t.Fatal("token phải chuyển sang người đăng nhập sau")
	}
	repo.RemoveDevice("a", "ExponentPushToken[x]") // người cũ không gỡ được token của người mới
	if len(repo.DevicesOf("b")) != 1 {
		t.Fatal("RemoveDevice không được xóa token của người khác")
	}
	repo.RemoveDevice("b", "ExponentPushToken[x]")
	if len(repo.DevicesOf("b")) != 0 {
		t.Fatal("chủ token phải gỡ được")
	}
}
