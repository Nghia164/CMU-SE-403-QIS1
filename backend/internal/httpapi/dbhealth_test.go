package httpapi

import (
	"context"
	"errors"
	"sync/atomic"
	"testing"
	"time"

	"masm/backend/internal/store"
)

type flakyDB struct {
	store.Repo
	down atomic.Bool
}

func (f *flakyDB) Ping(context.Context) error {
	if f.down.Load() {
		return errors.New("connection refused")
	}
	return nil
}

// Khi CSDL hỏng, API phải trả 503 thay vì danh sách rỗng mã 200 (H4); /healthz vẫn 200, /readyz phản ánh đúng.
func TestDBOutageReturns503NotEmpty200(t *testing.T) {
	e := newEnv(t)
	old1, old2 := dbCheckEvery, dbCheckLimit
	dbCheckEvery, dbCheckLimit = 20*time.Millisecond, 100*time.Millisecond
	t.Cleanup(func() { dbCheckEvery, dbCheckLimit = old1, old2 })
	db := &flakyDB{Repo: e.srv.repo}
	e.srv.repo = db
	ctx, stop := context.WithCancel(context.Background())
	t.Cleanup(stop)
	e.srv.StartDBMonitor(ctx)

	wait := func(want int, path string) {
		t.Helper()
		var got int
		for i := 0; i < 100; i++ {
			got, _ = e.do("GET", path, "", nil)
			if got == want {
				return
			}
			time.Sleep(20 * time.Millisecond)
		}
		t.Fatalf("%s: muốn %d, cuối cùng vẫn %d", path, want, got)
	}
	wait(200, "/api/v1/listings")
	db.down.Store(true)
	wait(503, "/api/v1/listings")
	c, r := e.do("GET", "/api/v1/listings", "", nil)
	if c != 503 || errCode(r) != "db_unavailable" {
		t.Fatalf("khi CSDL hỏng: %d %v", c, r)
	}
	if c, _ := e.do("GET", "/healthz", "", nil); c != 200 {
		t.Fatalf("/healthz phải còn 200 (còn sống): %d", c)
	}
	if c, _ := e.do("GET", "/readyz", "", nil); c != 503 {
		t.Fatalf("/readyz khi CSDL hỏng: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/auth/login", "", map[string]string{"email": "buyer@masm.vn", "password": "Demo@12345"}); c != 503 {
		t.Fatalf("đăng nhập khi CSDL hỏng không được báo 'sai mật khẩu': %d", c)
	}
	db.down.Store(false)
	wait(200, "/api/v1/listings")
	wait(200, "/readyz")
}
