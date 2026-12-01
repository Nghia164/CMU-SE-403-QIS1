package httpapi

import (
	"bytes"
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"masm/backend/internal/ai"
	"masm/backend/internal/config"
	"masm/backend/internal/devmedia"
	"masm/backend/internal/notify"
	"masm/backend/internal/store"
)

// Chưa có R2: ảnh người bán tải lên phải đi hết luồng presign > PUT > complete > phục vụ, đúng như với R2, nhưng do backend tự làm
// (lỗi "Không kết nối được máy chủ" ở bước Phân tích bằng AI khi chạy dev đến từ URL tải lên giả không ai nhận).
func TestLocalMediaUploadFlowWithoutR2(t *testing.T) {
	cfg := config.Load()
	cfg.AIStepDelay = time.Millisecond
	repo := store.NewMemory()
	store.Seed(repo, cfg.AdminEmail, cfg.AdminPassword, true)
	ctx, stop := context.WithCancel(context.Background())
	t.Cleanup(stop)
	hub := notify.NewMemHub()
	nrepo := notify.Repo{Repo: repo, Hub: hub}
	dm := devmedia.New("http://api.test/media")
	srv := New(cfg, nrepo, ai.NewRunner(ctx, nrepo, ai.Stub{}, ai.NewMemQueue(), cfg.AIStepDelay, 1), dm, nil)
	srv.SetHub(hub)
	srv.SetObjects(dm)
	srv.SetExtraRoutes(dm.Register)
	e := &env{t, srv.Router(), cfg, nrepo, srv}
	tok := e.login("seller@masm.vn", "Demo@12345")

	img := testJPEG(t, 64, 48, "")
	code, r := e.do("POST", "/api/v1/uploads/presign", tok, map[string]any{"content_type": "image/jpeg", "size": len(img)})
	if code != 200 {
		t.Fatalf("presign = %d %v", code, r)
	}
	key, url := r["key"].(string), r["upload_url"].(string)
	if !strings.HasPrefix(url, "http://api.test/media/uploads/") {
		t.Fatalf("upload_url = %q", url)
	}
	put := func(body []byte) *httptest.ResponseRecorder {
		req := httptest.NewRequest("PUT", strings.TrimPrefix(url, "http://api.test"), bytes.NewReader(body))
		req.Header.Set("Content-Type", "image/jpeg")
		req.Header.Set("Origin", "http://localhost:3000")
		w := httptest.NewRecorder()
		e.h.ServeHTTP(w, req)
		return w
	}
	if w := put(img); w.Code != 200 {
		t.Fatalf("PUT = %d", w.Code)
	}
	if code, r := e.do("POST", "/api/v1/uploads/complete", tok, map[string]string{"key": key}); code != 200 || r["thumb_key"] == nil {
		t.Fatalf("complete = %d %v", code, r)
	}
	for _, k := range []string{key, r["key"].(string)[:len(key)-4] + ".thumb.jpg"} {
		req := httptest.NewRequest("GET", "/media/"+k, nil)
		w := httptest.NewRecorder()
		e.h.ServeHTTP(w, req)
		if w.Code != 200 || w.Header().Get("Cross-Origin-Resource-Policy") != "cross-origin" || w.Body.Len() == 0 {
			t.Fatalf("GET %s = %d %v", k, w.Code, w.Header())
		}
	}
	// ảnh lớn hơn giới hạn 1 MB của API JSON vẫn tải lên được (giới hạn riêng của /media là 6 MB)
	big := append(append([]byte{}, img...), make([]byte, 2<<20)...)
	code, r = e.do("POST", "/api/v1/uploads/presign", tok, map[string]any{"content_type": "image/jpeg", "size": len(big)})
	url = r["upload_url"].(string)
	if w := put(big); code != 200 || w.Code != 200 {
		t.Fatalf("ảnh 2 MB: presign=%d PUT=%d", code, w.Code)
	}
	// khóa ảnh mẫu không bị ghi đè
	req := httptest.NewRequest("PUT", "/media/seed/l_x-1.jpg", bytes.NewReader(img))
	req.Header.Set("Content-Type", "image/jpeg")
	w := httptest.NewRecorder()
	e.h.ServeHTTP(w, req)
	if w.Code != http.StatusUnprocessableEntity {
		t.Fatalf("ghi đè ảnh mẫu = %d", w.Code)
	}
}
