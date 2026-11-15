package httpapi

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestSecurityHeaders(t *testing.T) {
	e := newEnv(t)
	req := httptest.NewRequest("GET", "/api/v1/categories", nil)
	req.Header.Set("X-Forwarded-Proto", "https")
	w := httptest.NewRecorder()
	e.h.ServeHTTP(w, req)
	for k, want := range map[string]string{
		"X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer",
		"Cache-Control": "no-store",
	} {
		if got := w.Header().Get(k); got != want {
			t.Errorf("%s = %q, want %q", k, got, want)
		}
	}
	if w.Header().Get("Strict-Transport-Security") == "" {
		t.Error("thiếu HSTS khi đi qua HTTPS")
	}
	w = httptest.NewRecorder()
	e.h.ServeHTTP(w, httptest.NewRequest("GET", "/healthz", nil))
	if w.Header().Get("Strict-Transport-Security") != "" {
		t.Error("không được đặt HSTS khi không phải HTTPS")
	}
}

func TestMetricsExposeAIQueue(t *testing.T) {
	e := newEnv(t)
	w := httptest.NewRecorder()
	e.h.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/metrics", nil))
	body := w.Body.String()
	for _, want := range []string{"masm_ai_jobs_total{status=\"failed\"}", "masm_ai_queue_length 0", "masm_http_requests_total"} {
		if !strings.Contains(body, want) {
			t.Errorf("/metrics thiếu %q:\n%s", want, body)
		}
	}
}

func TestOversizedBodyRejected(t *testing.T) {
	e := newEnv(t)
	big := `{"email":"a@b.vn","password":"` + strings.Repeat("x", 2<<20) + `"}`
	req := httptest.NewRequest("POST", "/api/v1/auth/login", strings.NewReader(big))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	e.h.ServeHTTP(w, req)
	if w.Code < 400 || w.Code == 401 {
		t.Fatalf("thân quá lớn phải bị từ chối bằng lỗi 4xx (không phải 401 do đăng nhập sai), nhận %d", w.Code)
	}
}
