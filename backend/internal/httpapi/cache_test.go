package httpapi

import (
	"context"
	"net/http"
	"net/http/httptest"
	"sort"
	"strconv"
	"sync"
	"testing"
	"time"

	"github.com/alicebob/miniredis/v2"
	"github.com/redis/go-redis/v9"

	"masm/backend/internal/ai"
	"masm/backend/internal/store"
)

func (e *env) search(q string) (*httptest.ResponseRecorder, string) {
	req := httptest.NewRequest("GET", "/api/v1/listings"+q, nil)
	w := httptest.NewRecorder()
	e.h.ServeHTTP(w, req)
	return w, w.Header().Get("X-Cache")
}

func TestSearchCacheHitThenInvalidatedByListingChanges(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	buyer := e.newUser("Người mua cache", "cache-buyer@masm.vn", "buyer")
	admin := e.login(e.cfg.AdminEmail, e.cfg.AdminPassword)

	if w, x := e.search("?q=guitar"); w.Code != 200 || x != "MISS" {
		t.Fatalf("lần đầu: %d %q", w.Code, x)
	}
	w, x := e.search("?q=guitar")
	if x != "HIT" || w.Header().Get("Content-Type") != "application/json; charset=utf-8" {
		t.Fatalf("lần hai phải HIT: %q", x)
	}
	if _, x := e.search("?q=guitar&page=1&page_size=2"); x != "MISS" {
		t.Fatalf("truy vấn khác phải MISS: %q", x)
	}

	// Đăng tin mới: kết quả cũ phải mất hiệu lực và tin mới hiện ngay.
	c, l := e.do("POST", "/api/v1/listings", seller, map[string]any{"title": "Guitar điện Squier mới", "description": "x", "price": 900000, "condition": "Tốt", "category": "khac", "confirmed": true})
	if c != 201 {
		t.Fatalf("đăng tin: %d", c)
	}
	id := l["id"].(string)
	if w, x := e.search("?q=guitar"); x != "MISS" || !contains(w.Body.String(), "Squier") {
		t.Fatalf("tin mới phải hiện ngay: %q %s", x, w.Body.String())
	}
	e.search("?q=guitar") // nạp lại cache

	steps := []struct {
		name string
		do   func()
		gone bool // tin còn hiện sau bước này?
	}{
		{"người bán ẩn tin", func() { e.do("POST", "/api/v1/listings/"+id+"/hide", seller, nil) }, false},
		{"người bán hiện lại", func() { e.do("POST", "/api/v1/listings/"+id+"/unhide", seller, nil) }, true},
		{"admin gỡ tin", func() { e.do("POST", "/api/v1/admin/listings/"+id+"/takedown", admin, map[string]string{"reason": "Hàng nghi giả"}) }, false},
		{"admin khôi phục", func() { e.do("POST", "/api/v1/admin/listings/"+id+"/restore", admin, nil) }, true},
		{"người bán sửa tiêu đề", func() { e.do("PATCH", "/api/v1/listings/"+id, seller, map[string]any{"title": "Guitar Fender Squier"}) }, true},
		{"người bán gỡ tin", func() { e.do("DELETE", "/api/v1/listings/"+id, seller, nil) }, false},
	}
	for _, st := range steps {
		e.search("?q=guitar") // đảm bảo đang có bản cache
		st.do()
		w, x := e.search("?q=guitar")
		if x != "MISS" {
			t.Fatalf("%s: cache không bị vô hiệu (%q)", st.name, x)
		}
		if got := contains(w.Body.String(), "Squier"); got != st.gone {
			t.Fatalf("%s: tin hiện=%v, muốn %v", st.name, got, st.gone)
		}
	}

	// Thanh toán: tin chuyển sang "đã bán" và kết quả cache phải phản ánh ngay.
	_, l2 := e.do("POST", "/api/v1/listings", seller, map[string]any{"title": "Đàn ukulele cache", "description": "x", "price": 300000, "condition": "Tốt", "category": "khac", "confirmed": true})
	id2 := l2["id"].(string)
	e.do("POST", "/api/v1/cart/items", buyer, map[string]any{"listing_id": id2})
	e.search("?q=ukulele")
	if c, r := e.doKey("POST", "/api/v1/cart/checkout", buyer, "cache-1", rcv); c != 201 && c != 200 {
		t.Fatalf("checkout: %d %v", c, r)
	}
	w, x = e.search("?q=ukulele")
	if x != "MISS" || !contains(w.Body.String(), `"status":"sold"`) {
		t.Fatalf("sau thanh toán phải thấy đã bán: %q %s", x, w.Body.String())
	}
}

func contains(s, sub string) bool { return len(sub) == 0 || (len(s) >= len(sub) && indexOf(s, sub) >= 0) }

func indexOf(s, sub string) int {
	for i := 0; i+len(sub) <= len(s); i++ {
		if s[i:i+len(sub)] == sub {
			return i
		}
	}
	return -1
}

func TestMemCacheTTLAndBump(t *testing.T) {
	c := newMemCache()
	now := time.Unix(1000, 0)
	c.now = func() time.Time { return now }
	ctx := context.Background()
	c.Set(ctx, "k", []byte("v"), 30*time.Second)
	if v, ok := c.Get(ctx, "k"); !ok || string(v) != "v" {
		t.Fatal("phải có")
	}
	now = now.Add(31 * time.Second)
	if _, ok := c.Get(ctx, "k"); ok {
		t.Fatal("hết hạn mà vẫn còn")
	}
	c.Set(ctx, "k", []byte("v"), time.Minute)
	c.Bump(ctx)
	if _, ok := c.Get(ctx, "k"); ok {
		t.Fatal("Bump không làm mất hiệu lực")
	}
}

func TestRedisCacheSharedAcrossInstancesAndFailsOpen(t *testing.T) {
	mr := miniredis.RunT(t)
	a := NewRedisCache(redis.NewClient(&redis.Options{Addr: mr.Addr()}))
	b := NewRedisCache(redis.NewClient(&redis.Options{Addr: mr.Addr()}))
	ctx := context.Background()
	a.Set(ctx, "q", []byte("kết quả"), time.Minute)
	if v, ok := b.Get(ctx, "q"); !ok || string(v) != "kết quả" {
		t.Fatalf("instance khác phải thấy cache: %q %v", v, ok)
	}
	b.Bump(ctx) // instance khác bump thì instance này cũng mất cache
	if _, ok := a.Get(ctx, "q"); ok {
		t.Fatal("Bump ở instance khác không có tác dụng")
	}
	a.Set(ctx, "q2", []byte("x"), time.Minute)
	mr.Close() // Redis chết: không panic, không treo, chỉ coi như không có cache
	start := time.Now()
	if _, ok := a.Get(ctx, "q2"); ok {
		t.Fatal("Redis đã tắt mà vẫn có kết quả")
	}
	a.Set(ctx, "q3", []byte("x"), time.Minute)
	a.Bump(ctx)
	if time.Since(start) > 2*time.Second {
		t.Fatalf("cache hỏng làm chậm yêu cầu: %v", time.Since(start))
	}
}

// BenchmarkSearch đo độ trễ lớp ứng dụng (kho RAM, không có Postgres) với 5.000 tin; p95 thật phải đo trên Postgres (docs/LOAD-TEST.md).
func BenchmarkSearchCached(b *testing.B)   { benchSearch(b, true) }
func BenchmarkSearchUncached(b *testing.B) { benchSearch(b, false) }

func benchSearch(b *testing.B, cached bool) {
	e := newEnvB(b)
	if !cached {
		e.srv.SetCache(noCache{})
		e.h = e.srv.Router()
	}
	var lat []time.Duration
	var mu sync.Mutex
	queries := []string{"?q=xe+dap", "?q=iphone", "?cat=dien-tu&sort=price_asc", "?q=ban&page=2&page_size=24", "?q=may+anh&sort=newest"}
	b.ResetTimer()
	b.SetParallelism(8)
	b.RunParallel(func(pb *testing.PB) {
		i := 0
		for pb.Next() {
			i++
			req := httptest.NewRequest("GET", "/api/v1/listings"+queries[i%len(queries)], nil)
			w := httptest.NewRecorder()
			t0 := time.Now()
			e.h.ServeHTTP(w, req)
			d := time.Since(t0)
			if w.Code != http.StatusOK {
				b.Errorf("status %d", w.Code)
				return
			}
			mu.Lock()
			lat = append(lat, d)
			mu.Unlock()
		}
	})
	b.StopTimer()
	if len(lat) > 0 {
		sort.Slice(lat, func(i, j int) bool { return lat[i] < lat[j] })
		b.ReportMetric(float64(lat[len(lat)*95/100].Microseconds())/1000, "p95-ms")
		b.ReportMetric(float64(lat[len(lat)/2].Microseconds())/1000, "p50-ms")
	}
}

type noCache struct{}

func (noCache) Get(context.Context, string) ([]byte, bool)      { return nil, false }
func (noCache) Set(context.Context, string, []byte, time.Duration) {}
func (noCache) Bump(context.Context)                              {}

func newEnvB(b *testing.B) *env {
	b.Helper()
	e := newEnvWith(b, ai.Stub{})
	for i := 0; i < 5000; i++ {
		e.repo.CreateListing(store.Listing{
			Title: "Xe đạp iPhone bàn máy ảnh mẫu " + strconv.Itoa(i), Description: "mô tả " + strconv.Itoa(i), Price: int64(100000 + i*1000),
			Condition: "Tốt", Category: []string{"xe", "dien-tu", "nha"}[i%3], Icon: "package", SellerID: "u_bench", SellerName: "Bench", Status: "active",
		})
	}
	return e
}
