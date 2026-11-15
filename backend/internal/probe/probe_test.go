package probe

import (
	"net"
	"net/http"
	"net/http/httptest"
	"testing"
)

func serve(t *testing.T, code int) string {
	t.Helper()
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	ts := httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(code) }))
	ts.Listener.Close()
	ts.Listener = l
	ts.Start()
	t.Cleanup(ts.Close)
	_, port, _ := net.SplitHostPort(l.Addr().String())
	return port
}

func TestRun(t *testing.T) {
	if got := Run(serve(t, 200)); got != 0 {
		t.Fatalf("khỏe: want 0, got %d", got)
	}
	if got := Run(serve(t, 503)); got != 1 {
		t.Fatalf("lỗi: want 1, got %d", got)
	}
	if got := Run("1"); got != 1 {
		t.Fatalf("không kết nối: want 1, got %d", got)
	}
}

func TestRequested(t *testing.T) {
	if !Requested([]string{"/api", "-healthcheck"}) || Requested([]string{"/api"}) {
		t.Fatal("Requested sai")
	}
}
