package devmedia

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"

	"github.com/gin-gonic/gin"

	"masm/backend/internal/storage"
)

func newRouter() (*gin.Engine, *Store) {
	gin.SetMode(gin.TestMode)
	s := New("http://api.test/media/")
	r := gin.New()
	s.Register(r)
	return r, s
}

func do(r http.Handler, method, path, ct string, body []byte) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, path, bytes.NewReader(body))
	if ct != "" {
		req.Header.Set("Content-Type", ct)
	}
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w
}

// Luồng thật của trình duyệt: xin URL ký sẵn, PUT ảnh, backend đọc lại, rồi ảnh được phục vụ ở /media.
func TestUploadFlowLikePresignedURL(t *testing.T) {
	r, s := newRouter()
	url, err := s.PresignPut(context.Background(), "uploads/u_1/img_abc.jpg", "image/jpeg", 10, 0)
	if err != nil || url != "http://api.test/media/uploads/u_1/img_abc.jpg" {
		t.Fatalf("url=%q err=%v", url, err)
	}
	if w := do(r, "PUT", "/media/uploads/u_1/img_abc.jpg", "image/jpeg", []byte("\xff\xd8\xff\xe0data")); w.Code != 200 {
		t.Fatalf("PUT = %d", w.Code)
	}
	ok, _ := s.Exists(context.Background(), "uploads/u_1/img_abc.jpg")
	got, err := s.Get(context.Background(), "uploads/u_1/img_abc.jpg", 1<<20)
	if !ok || err != nil || !bytes.HasPrefix(got, []byte("\xff\xd8")) {
		t.Fatalf("Get: ok=%v err=%v", ok, err)
	}
	w := do(r, "GET", "/media/uploads/u_1/img_abc.jpg", "", nil)
	if w.Code != 200 || w.Header().Get("Content-Type") != "image/jpeg" || w.Header().Get("Cross-Origin-Resource-Policy") != "cross-origin" {
		t.Fatalf("GET = %d %v", w.Code, w.Header())
	}
	if _, err := s.Get(context.Background(), "uploads/u_1/img_abc.jpg", 3); !errors.Is(err, storage.ErrTooLarge) {
		t.Fatalf("phải ErrTooLarge, được %v", err)
	}
	if _, err := s.Get(context.Background(), "uploads/u_1/none.jpg", 10); !errors.Is(err, storage.ErrNotFound) {
		t.Fatalf("phải ErrNotFound, được %v", err)
	}
}

func TestRejectsBadKeysTypesAndSizes(t *testing.T) {
	r, _ := newRouter()
	for _, c := range []struct {
		path, ct string
		body     []byte
		want     int
	}{
		{"/media/seed/x.jpg", "image/jpeg", []byte("a"), 422},                // không được ghi đè ảnh mẫu
		{"/media/uploads/u_1/../../etc.jpg", "image/jpeg", []byte("a"), 422}, // đường dẫn lạ
		{"/media/uploads/u_1/a.exe", "image/jpeg", []byte("a"), 422},
		{"/media/uploads/u_1/a.jpg", "text/html", []byte("a"), 422},
		{"/media/uploads/u_1/a.jpg", "image/jpeg", nil, 413},
		{"/media/uploads/u_1/a.jpg", "image/jpeg", make([]byte, maxObject+10), 413},
	} {
		if w := do(r, "PUT", c.path, c.ct, c.body); w.Code != c.want {
			t.Fatalf("%s %s: %d, muốn %d", c.path, c.ct, w.Code, c.want)
		}
	}
}

func TestServesEmbeddedSeedImagesOnly(t *testing.T) {
	r, _ := newRouter()
	entries, err := seedFS.ReadDir("seed")
	if err != nil || len(entries) == 0 {
		t.Fatalf("không có ảnh mẫu nhúng: %v", err)
	}
	var name string
	for _, e := range entries {
		if strings.HasSuffix(e.Name(), ".jpg") {
			name = e.Name()
			break
		}
	}
	w := do(r, "GET", "/media/seed/"+name, "", nil)
	if w.Code != 200 || w.Header().Get("Content-Type") != "image/jpeg" || w.Body.Len() < 500 {
		t.Fatalf("GET ảnh mẫu = %d, %d byte", w.Code, w.Body.Len())
	}
	for _, p := range []string{"/media/seed/none.jpg", "/media/seed/x.png", "/media/other/a.jpg", "/media/uploads/u_1/none.jpg"} {
		if w := do(r, "GET", p, "", nil); w.Code != 404 {
			t.Fatalf("%s = %d, muốn 404", p, w.Code)
		}
	}
}

func TestEvictsOldestBeyondCap(t *testing.T) {
	_, s := newRouter()
	ctx := context.Background()
	for i := 0; i < maxObjects+25; i++ {
		if err := s.Put(ctx, fmt.Sprintf("uploads/u_1/img_%d.jpg", i), "image/jpeg", []byte("x")); err != nil {
			t.Fatal(err)
		}
	}
	if ok, _ := s.Exists(ctx, "uploads/u_1/img_0.jpg"); ok {
		t.Fatal("object cũ nhất phải bị loại")
	}
	if ok, _ := s.Exists(ctx, fmt.Sprintf("uploads/u_1/img_%d.jpg", maxObjects+24)); !ok {
		t.Fatal("object mới nhất phải còn")
	}
	if len(s.items) > maxObjects {
		t.Fatalf("giữ %d object, tối đa %d", len(s.items), maxObjects)
	}
}

func TestUploadSeedSendsEveryEmbeddedImage(t *testing.T) {
	entries, _ := seedFS.ReadDir("seed")
	var mu sync.Mutex
	got := map[string]int{}
	n, err := UploadSeed(context.Background(), 4, func(_ context.Context, key, ct string, data []byte) error {
		mu.Lock()
		defer mu.Unlock()
		if ct != "image/jpeg" || len(data) < 500 || !strings.HasPrefix(key, "seed/") {
			t.Errorf("put lạ: %s %s %dB", key, ct, len(data))
		}
		got[key]++
		return nil
	})
	if err != nil || n != len(entries) || len(got) != len(entries) {
		t.Fatalf("n=%d err=%v got=%d, muốn %d ảnh", n, err, len(got), len(entries))
	}
	_, err = UploadSeed(context.Background(), 2, func(context.Context, string, string, []byte) error { return errors.New("r2 hỏng") })
	if err == nil {
		t.Fatal("lỗi từ put phải được trả về")
	}
}
