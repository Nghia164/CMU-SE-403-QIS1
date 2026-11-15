package dbgateway_test

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"masm/backend/internal/dbgateway"
	"masm/backend/internal/store"
	"masm/backend/migrations"
)

const (
	tokRW = "rw-token-0123456789-0123456789-abcdef"
	tokRO = "ro-token-0123456789-0123456789-abcdef"
)

func TestParseServices(t *testing.T) {
	if _, err := dbgateway.ParseServices("ai:short:read"); err == nil {
		t.Fatal("token ngắn phải bị từ chối")
	}
	if _, err := dbgateway.ParseServices("ai:" + tokRW + ":delete"); err == nil {
		t.Fatal("quyền lạ phải bị từ chối")
	}
	if _, err := dbgateway.ParseServices(""); err == nil {
		t.Fatal("cấu hình rỗng phải bị từ chối")
	}
	s, err := dbgateway.ParseServices("ai:" + tokRW + ":read,write; xem:" + tokRO + ":read")
	if err != nil || len(s) != 2 || !s[0].Scopes["write"] || s[1].Scopes["write"] {
		t.Fatalf("%+v %v", s, err)
	}
}

type fixture struct {
	t        *testing.T
	repo     *store.Postgres
	url      string
	listingA store.Listing
	listingB store.Listing
}

func setup(t *testing.T) *fixture {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("đặt TEST_DATABASE_URL để chạy trên Postgres")
	}
	ctx := context.Background()
	pg, err := store.NewPostgres(ctx, url, migrations.FS)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(pg.Close)
	if err := pg.Reset(ctx); err != nil {
		t.Fatal(err)
	}
	seller, _ := pg.CreateUser(store.User{Name: "Bán", Email: "ban@x.vn", PasswordHash: "h", Role: store.RoleSeller, Status: "active"})
	mk := func(title string, price int64, cat string) store.Listing {
		return pg.CreateListing(store.Listing{Title: title, Description: "mô tả", Price: price, Condition: "Tốt", Location: "HN", Category: cat,
			Icon: "bike", SellerID: seller.ID, SellerName: seller.Name, Status: "active"})
	}
	f := &fixture{t: t, repo: pg, url: url}
	f.listingA = mk("Xe đạp Asama", 1000000, "xe")
	f.listingB = mk("Xe đạp Thống Nhất", 3000000, "xe")
	mk("Xe máy cũ", 5000000, "xe")
	pg.SaveJob(store.AIJob{ID: "job_1", SellerID: seller.ID, Status: "SUCCEEDED", Progress: 100, CreatedAt: time.Now(), Steps: []store.AIStep{},
		Result: &store.AIResult{Optimal: 1450000}})
	return f
}

func (f *fixture) count(q string) int {
	conn, err := pgx.Connect(context.Background(), f.url)
	if err != nil {
		f.t.Fatal(err)
	}
	defer conn.Close(context.Background())
	var n int
	if err := conn.QueryRow(context.Background(), q).Scan(&n); err != nil {
		f.t.Fatal(err)
	}
	return n
}

func (f *fixture) server(primaryURL, backupURL string) (http.Handler, *dbgateway.DB) {
	db, err := dbgateway.Open(context.Background(), primaryURL, backupURL)
	if err != nil {
		f.t.Fatal(err)
	}
	f.t.Cleanup(db.Close)
	svcs, _ := dbgateway.ParseServices("ai-service:" + tokRW + ":read,write;viewer:" + tokRO + ":read")
	gw := dbgateway.NewServer(db, svcs)
	ctx, cancel := context.WithCancel(context.Background())
	f.t.Cleanup(cancel)
	go gw.RunAudit(ctx)
	return gw.Router(), db
}

func call(h http.Handler, method, path, token string, body any) (int, map[string]any, http.Header) {
	var rd *bytes.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		rd = bytes.NewReader(b)
	} else {
		rd = bytes.NewReader(nil)
	}
	req := httptest.NewRequest(method, path, rd)
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, req)
	var out map[string]any
	_ = json.Unmarshal(w.Body.Bytes(), &out)
	return w.Code, out, w.Header()
}

func vec(first float64) []float64 {
	v := make([]float64, 768)
	v[0] = first
	v[1] = 1 - first
	return v
}

func TestGatewayOperations(t *testing.T) {
	f := setup(t)
	// Có TEST_GATEWAY_DATABASE_URL thì Gateway kết nối bằng role `gateway` hạn chế (không bỏ qua RLS),
	// giống môi trường thật; không thì dùng role chủ sở hữu.
	gwURL := os.Getenv("TEST_GATEWAY_DATABASE_URL")
	if gwURL == "" {
		gwURL = f.url
	}
	h, _ := f.server(gwURL, "")

	// xác thực và phân quyền
	if c, _, _ := call(h, "GET", "/v1/price-stats?category=xe", "", nil); c != 401 {
		t.Fatalf("không token: %d", c)
	}
	if c, _, _ := call(h, "GET", "/v1/price-stats?category=xe", "sai-token", nil); c != 401 {
		t.Fatalf("sai token: %d", c)
	}
	if c, _, _ := call(h, "POST", "/v1/comparables", tokRO, map[string]any{"ai_job_id": "job_1", "items": []any{}}); c != 403 {
		t.Fatalf("dịch vụ chỉ đọc mà ghi được: %d", c)
	}
	if c, _, _ := call(h, "GET", "/v1/khong-co", tokRW, nil); c != 404 {
		t.Fatalf("thao tác chưa khai báo: %d", c)
	}

	// comparables: hợp lệ, sai tham số, job không tồn tại
	item := map[string]any{"source": "chotot", "title": "Xe đạp Asama 26", "price": 1200000, "condition": "Tốt"}
	if c, r, _ := call(h, "POST", "/v1/comparables", tokRW, map[string]any{"ai_job_id": "job_1", "items": []any{item, item}}); c != 201 || r["saved"] != float64(2) {
		t.Fatalf("comparables: %d %v", c, r)
	}
	bad := map[string]any{"source": "", "title": "x", "price": 1}
	if c, _, _ := call(h, "POST", "/v1/comparables", tokRW, map[string]any{"ai_job_id": "job_1", "items": []any{bad}}); c != 422 {
		t.Fatalf("item sai: %d", c)
	}
	if c, _, _ := call(h, "POST", "/v1/comparables", tokRW, map[string]any{"ai_job_id": "job_khong_co", "items": []any{item}}); c != 422 {
		t.Fatalf("job không tồn tại: %d", c)
	}
	var n int
	n = f.count(`select count(*) from comparables`)
	if n != 2 {
		t.Fatalf("có %d comparables trong DB, muốn 2 (lần lỗi không được ghi dở)", n)
	}

	// suggestions
	if c, r, _ := call(h, "POST", "/v1/suggestions", tokRW, map[string]any{"ai_job_id": "job_1", "listing_id": f.listingA.ID, "suggested": map[string]any{"price": 1450000}}); c != 201 || r["id"] == nil {
		t.Fatalf("suggestions: %d %v", c, r)
	}
	if c, _, _ := call(h, "POST", "/v1/suggestions", tokRW, map[string]any{"ai_job_id": "job_1", "suggested": []int{1}}); c != 422 {
		t.Fatalf("suggested không phải object: %d", c)
	}

	// embedding + similar
	if c, _, _ := call(h, "PUT", "/v1/listings/"+f.listingA.ID+"/embedding", tokRW, map[string]any{"embedding": []float64{1, 2}}); c != 422 {
		t.Fatalf("embedding sai độ dài: %d", c)
	}
	if c, _, _ := call(h, "PUT", "/v1/listings/khong-co/embedding", tokRW, map[string]any{"embedding": vec(1)}); c != 404 {
		t.Fatalf("listing không tồn tại: %d", c)
	}
	call(h, "PUT", "/v1/listings/"+f.listingA.ID+"/embedding", tokRW, map[string]any{"embedding": vec(1)})
	if c, _, _ := call(h, "PUT", "/v1/listings/"+f.listingB.ID+"/embedding", tokRW, map[string]any{"embedding": vec(0.2)}); c != 204 {
		t.Fatalf("set embedding: %d", c)
	}
	// pending-embedding: chỉ còn tin "Xe máy cũ" chưa có vector
	cp, rp, _ := call(h, "GET", "/v1/listings/pending-embedding?limit=10", tokRO, nil)
	pending, _ := rp["items"].([]any)
	if cp != 200 || len(pending) != 1 || pending[0].(map[string]any)["title"] != "Xe máy cũ" {
		t.Fatalf("pending-embedding: %d %v", cp, rp)
	}
	if c, _, _ := call(h, "GET", "/v1/listings/pending-embedding?limit=0", tokRO, nil); c != 422 {
		t.Fatalf("limit sai: %d", c)
	}
	c, r, _ := call(h, "POST", "/v1/listings/similar", tokRO, map[string]any{"embedding": vec(0.95), "limit": 5})
	items, _ := r["items"].([]any)
	if c != 200 || len(items) != 2 || items[0].(map[string]any)["id"] != f.listingA.ID {
		t.Fatalf("similar: %d %v", c, r)
	}

	// price-stats
	c, r, hd := call(h, "GET", "/v1/price-stats?category=xe", tokRO, nil)
	if c != 200 || r["count"] != float64(3) || r["median"] != float64(3000000) || r["min"] != float64(1000000) || hd.Get("X-Data-Source") != "primary" {
		t.Fatalf("price-stats: %d %v %v", c, r, hd)
	}
	if _, r, _ = call(h, "GET", "/v1/price-stats?category=xe&q=xe+dap", tokRO, nil); r["count"] != float64(2) {
		t.Fatalf("price-stats lọc q: %v", r)
	}
	if c, _, _ = call(h, "GET", "/v1/price-stats", tokRO, nil); c != 422 {
		t.Fatalf("thiếu category: %d", c)
	}

	// ai job: không lộ seller_id
	c, r, _ = call(h, "GET", "/v1/ai-jobs/job_1", tokRO, nil)
	if c != 200 || r["status"] != "SUCCEEDED" || r["seller_id"] != nil {
		t.Fatalf("ai-jobs: %d %v", c, r)
	}
	if c, _, _ = call(h, "GET", "/v1/ai-jobs/khong-co", tokRO, nil); c != 404 {
		t.Fatalf("job không có: %d", c)
	}

	// nhật ký truy cập được ghi
	deadline := time.Now().Add(3 * time.Second)
	for {
		n = f.count(`select count(*) from gateway_audit where service='ai-service' and op='comparables.write' and status=201`)
		if n >= 1 || time.Now().After(deadline) {
			break
		}
		time.Sleep(50 * time.Millisecond)
	}
	if n < 1 {
		t.Fatal("không thấy nhật ký gateway_audit")
	}
}

// Primary không kết nối được: đọc chuyển sang Backup, ghi bị từ chối (không bao giờ ghi vào Backup).
func TestGatewayFailsOverToBackup(t *testing.T) {
	f := setup(t)
	dead := "postgres://postgres:pw@127.0.0.1:1/masm?sslmode=disable&connect_timeout=1"
	h, db := f.server(dead, f.url) // f.url đóng vai Backup (đã có dữ liệu)

	start := time.Now()
	c, r, hd := call(h, "GET", "/v1/price-stats?category=xe", tokRO, nil)
	if c != 200 || r["count"] != float64(3) || hd.Get("X-Data-Source") != "backup" {
		t.Fatalf("đọc dự phòng: %d %v nguồn=%s", c, r, hd.Get("X-Data-Source"))
	}
	if time.Since(start) > 5*time.Second {
		t.Fatalf("chuyển sang Backup quá chậm: %v", time.Since(start))
	}
	// các lần sau đọc thẳng Backup, không chờ Primary hết giờ nữa
	start = time.Now()
	if c, _, hd = call(h, "GET", "/v1/ai-jobs/job_1", tokRO, nil); c != 200 || hd.Get("X-Data-Source") != "backup" || time.Since(start) > time.Second {
		t.Fatalf("lần 2: %d nguồn=%s %v", c, hd.Get("X-Data-Source"), time.Since(start))
	}
	item := map[string]any{"source": "chotot", "title": "Xe", "price": 1000, "condition": "Tốt"}
	if c, r, _ = call(h, "POST", "/v1/comparables", tokRW, map[string]any{"ai_job_id": "job_1", "items": []any{item}}); c != 503 || r["error"].(map[string]any)["code"] != "primary_unavailable" {
		t.Fatalf("ghi khi Primary lỗi phải 503: %d %v", c, r)
	}
	var n int
	n = f.count(`select count(*) from comparables`)
	if n != 0 {
		t.Fatalf("Backup bị ghi: %d dòng", n)
	}
	// healthz: còn Backup nên vẫn 200 nhưng báo degraded
	if c, r, _ = call(h, "GET", "/healthz", "", nil); c != 200 || r["degraded"] != true || r["primary"] != false || r["backup"] != true {
		t.Fatalf("healthz: %d %v", c, r)
	}
	// phiên kết nối Backup là chỉ-đọc ngay ở tầng CSDL
	_, err := db.Read(context.Background(), func(ctx context.Context, p dbgateway.Pool) error {
		_, e := p.Exec(ctx, `delete from listings`)
		return e
	})
	if err == nil || !strings.Contains(err.Error(), "read-only") {
		t.Fatalf("Backup phải chặn ghi, được: %v", err)
	}
}

func TestNoBackupMeansReadErrorsWhenPrimaryDown(t *testing.T) {
	f := setup(t)
	dead := "postgres://postgres:pw@127.0.0.1:1/masm?sslmode=disable&connect_timeout=1"
	h, _ := f.server(dead, "")
	if c, _, _ := call(h, "GET", "/v1/price-stats?category=xe", tokRO, nil); c != 503 {
		t.Fatalf("không có Backup thì phải 503: %d", c)
	}
	if c, _, _ := call(h, "GET", "/healthz", "", nil); c != 503 {
		t.Fatalf("healthz: %d", c)
	}
}
