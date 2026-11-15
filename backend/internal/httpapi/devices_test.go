package httpapi

import "testing"

func TestDeviceRegistration(t *testing.T) {
	e := newEnv(t)
	tok := e.register("Người Dùng", "dev@example.vn")
	other := e.register("Người Khác", "dev2@example.vn")
	good := map[string]any{"token": "ExponentPushToken[abcdefghijklmnopqrstuv]", "platform": "android"}

	if code, _ := e.do("PUT", "/api/v1/me/devices", "", good); code != 401 {
		t.Fatalf("chưa đăng nhập: %d", code)
	}
	if code, _ := e.do("PUT", "/api/v1/me/devices", tok, good); code != 204 {
		t.Fatalf("đăng ký thiết bị: %d", code)
	}
	if code, _ := e.do("PUT", "/api/v1/me/devices", tok, good); code != 204 {
		t.Fatalf("đăng ký lại phải idempotent: %d", code)
	}
	for _, bad := range []map[string]any{
		{"token": "abc", "platform": "android"},
		{"token": good["token"], "platform": "windows"},
		{"platform": "ios"},
	} {
		if code, _ := e.do("PUT", "/api/v1/me/devices", tok, bad); code != 422 {
			t.Errorf("%v phải bị từ chối 422, nhận %d", bad, code)
		}
	}
	// Người khác gỡ token không có tác dụng với token của mình.
	e.do("DELETE", "/api/v1/me/devices", other, good)
	if n := len(e.repo.DevicesOf(e.userID("dev@example.vn"))); n != 1 {
		t.Fatalf("token của người khác bị gỡ: còn %d", n)
	}
	if code, _ := e.do("DELETE", "/api/v1/me/devices", tok, good); code != 204 {
		t.Fatalf("gỡ thiết bị: %d", code)
	}
	if n := len(e.repo.DevicesOf(e.userID("dev@example.vn"))); n != 0 {
		t.Fatalf("còn %d thiết bị sau khi gỡ", n)
	}
}
