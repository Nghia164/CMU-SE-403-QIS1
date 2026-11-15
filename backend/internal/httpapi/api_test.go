package httpapi

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"masm/backend/internal/ai"
	"masm/backend/internal/config"
	"masm/backend/internal/notify"
	"masm/backend/internal/storage"
	"masm/backend/internal/store"
	"masm/backend/migrations"
)

type env struct {
	t    testing.TB
	h    http.Handler
	cfg  config.Config
	repo store.Repo
	srv  *Server
}

func newEnv(t testing.TB) *env { return newEnvWith(t, ai.Stub{}) }

func newEnvWith(t testing.TB, client ai.Client) *env {
	cfg := config.Load()
	cfg.AIStepDelay = time.Millisecond
	var repo store.Repo = store.NewMemory()
	// Có TEST_DATABASE_URL thì chạy cả bộ test trên Postgres thật (xoá sạch dữ liệu trước mỗi test).
	if url := os.Getenv("TEST_DATABASE_URL"); url != "" {
		pg, err := store.NewPostgres(context.Background(), url, migrations.FS)
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(pg.Close)
		if err := pg.Reset(context.Background()); err != nil {
			t.Fatal(err)
		}
		repo = pg
	}
	store.Seed(repo, cfg.AdminEmail, cfg.AdminPassword, true)
	ctx, stop := context.WithCancel(context.Background())
	t.Cleanup(stop)
	hub := notify.NewMemHub()
	repo = notify.Repo{Repo: repo, Hub: hub}
	srv := New(cfg, repo, ai.NewRunner(ctx, repo, client, ai.NewMemQueue(), cfg.AIStepDelay, 2), storage.Fake{BaseURL: "http://fake"}, nil)
	srv.SetHub(hub)
	return &env{t, srv.Router(), cfg, repo, srv}
}

func (e *env) do(method, path, token string, body any) (int, map[string]any) {
	var buf bytes.Buffer
	if body != nil {
		_ = json.NewEncoder(&buf).Encode(body)
	}
	req := httptest.NewRequest(method, path, &buf)
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	w := httptest.NewRecorder()
	e.h.ServeHTTP(w, req)
	var out map[string]any
	_ = json.Unmarshal(w.Body.Bytes(), &out)
	return w.Code, out
}

// doKey như do nhưng gửi thêm Idempotency-Key.
func (e *env) doKey(method, path, token, key string, body any) (int, map[string]any) {
	var buf bytes.Buffer
	if body != nil {
		_ = json.NewEncoder(&buf).Encode(body)
	}
	req := httptest.NewRequest(method, path, &buf)
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	if key != "" {
		req.Header.Set("Idempotency-Key", key)
	}
	w := httptest.NewRecorder()
	e.h.ServeHTTP(w, req)
	var out map[string]any
	_ = json.Unmarshal(w.Body.Bytes(), &out)
	return w.Code, out
}

func (e *env) login(email, pw string) string {
	code, r := e.do("POST", "/api/v1/auth/login", "", map[string]string{"email": email, "password": pw})
	if code != 200 {
		e.t.Fatalf("login %s: %d %v", email, code, r)
	}
	return r["token"].(string)
}

func TestListingsSearchAccentInsensitive(t *testing.T) {
	e := newEnv(t)
	_, r := e.do("GET", "/api/v1/listings?q=may+anh", "", nil)
	if r["total"].(float64) != 1 {
		t.Fatalf("want 1 got %v", r["total"])
	}
	// tin chờ duyệt không hiện công khai
	_, r = e.do("GET", "/api/v1/listings?q=hang+hieu", "", nil)
	if r["total"].(float64) != 0 {
		t.Fatalf("pending listing leaked: %v", r)
	}
}

func TestAuthRBACAndLockout(t *testing.T) {
	e := newEnv(t)
	if c, _ := e.do("GET", "/api/v1/me", "", nil); c != 401 {
		t.Fatalf("me without token: %d", c)
	}
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	if c, _ := e.do("GET", "/api/v1/admin/stats", buyer, nil); c != 403 {
		t.Fatalf("buyer on admin: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/ai/jobs", buyer, map[string]any{"image_keys": []string{"a"}}); c != 403 {
		t.Fatalf("buyer creating AI job: %d", c)
	}
	// không cho tự đăng ký admin
	_, r := e.do("POST", "/api/v1/auth/register", "", map[string]any{"age_confirmed": true, "name": "X", "email": "x@x.vn", "password": "12345678", "role": "admin", "terms_version": store.CurrentTermsVersion})
	if r["user"].(map[string]any)["role"] != "buyer" {
		t.Fatalf("self-registered admin: %v", r)
	}
	for i := 0; i < 5; i++ {
		e.do("POST", "/api/v1/auth/login", "", map[string]string{"email": "buyer@masm.vn", "password": "sai"})
	}
	if c, _ := e.do("POST", "/api/v1/auth/login", "", map[string]string{"email": "buyer@masm.vn", "password": "Demo@12345"}); c != 423 {
		t.Fatalf("want 423 lockout, got %d", c)
	}
}

func TestPublishImmediatelyAndAdminTakedownRestore(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	admin := e.login(e.cfg.AdminEmail, e.cfg.AdminPassword)
	body := map[string]any{"title": "Xe đạp thể thao", "description": "Còn tốt", "price": 1000000, "condition": "Tốt", "category": "xe", "ai_generated": true}
	if c, r := e.do("POST", "/api/v1/listings", seller, body); c != 422 || r["error"].(map[string]any)["code"] != "confirm_required" {
		t.Fatalf("publish without confirm: %d %v", c, r)
	}
	body["confirmed"] = true
	c, l := e.do("POST", "/api/v1/listings", seller, body)
	if c != 201 || l["status"] != "active" { // không cần Admin duyệt trước
		t.Fatalf("publish: %d %v", c, l)
	}
	id := l["id"].(string)
	if c, _ := e.do("GET", "/api/v1/listings/"+id, "", nil); c != 200 {
		t.Fatalf("tin phải hiển thị ngay: %d", c)
	}
	// Admin chỉ gỡ sau khi đăng
	if c, _ := e.do("POST", "/api/v1/admin/listings/"+id+"/takedown", buyer, map[string]string{"reason": "vi phạm"}); c != 403 {
		t.Fatalf("người mua gỡ tin: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/admin/listings/"+id+"/takedown", admin, map[string]string{"reason": "x"}); c != 422 {
		t.Fatalf("thiếu lý do: %d", c)
	}
	if c, r := e.do("POST", "/api/v1/admin/listings/"+id+"/takedown", admin, map[string]string{"reason": "Hàng nghi giả"}); c != 200 || r["status"] != "removed" {
		t.Fatalf("takedown: %d %v", c, r)
	}
	if c, _ := e.do("GET", "/api/v1/listings/"+id, "", nil); c != 404 {
		t.Fatalf("tin bị gỡ vẫn hiển thị: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/admin/listings/"+id+"/takedown", admin, map[string]string{"reason": "Hàng nghi giả"}); c != 409 {
		t.Fatalf("gỡ lần hai: %d", c)
	}
	if _, n := e.do("GET", "/api/v1/notifications", seller, nil); n["items"].([]any)[0].(map[string]any)["kind"] != "listing_removed" {
		t.Fatalf("người bán không được thông báo: %v", n)
	}
	if c, r := e.do("POST", "/api/v1/admin/listings/"+id+"/restore", admin, nil); c != 200 || r["status"] != "active" {
		t.Fatalf("restore: %d %v", c, r)
	}
	if c, _ := e.do("GET", "/api/v1/listings/"+id, "", nil); c != 200 {
		t.Fatalf("tin khôi phục không hiển thị: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/admin/listings/"+id+"/restore", admin, nil); c != 404 {
		t.Fatalf("khôi phục tin đang đăng: %d", c)
	}
	if _, r := e.do("GET", "/api/v1/admin/listings?status=removed", admin, nil); len(r["items"].([]any)) != 1 { // tin seed bị gỡ
		t.Fatalf("danh sách tin bị gỡ: %v", r)
	}
	// route duyệt trước đã bỏ
	if c, _ := e.do("GET", "/api/v1/admin/moderation", admin, nil); c != 404 {
		t.Fatalf("route duyệt trước còn tồn tại: %d", c)
	}
}

func TestAIQuotaPerUser(t *testing.T) {
	e := newEnv(t)
	e.srv.cfg.AIDailyLimit = 2
	seller := e.login("seller@masm.vn", "Demo@12345")
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	admin := e.login(e.cfg.AdminEmail, e.cfg.AdminPassword)
	sid := e.userID("seller@masm.vn")
	job := func() (int, map[string]any) {
		return e.do("POST", "/api/v1/ai/jobs", seller, map[string]any{"image_keys": []string{"uploads/" + sid + "/k.jpg"}})
	}
	if c, q := e.do("GET", "/api/v1/me/ai-quota", seller, nil); c != 200 || q["limit"].(float64) != 2 || q["remaining"].(float64) != 2 || q["resets_at"] == nil {
		t.Fatalf("hạn mức ban đầu: %d %v", c, q)
	}
	if c, _ := e.do("GET", "/api/v1/me/ai-quota", buyer, nil); c != 403 {
		t.Fatalf("người mua xem hạn mức AI: %d", c)
	}
	for i := 0; i < 2; i++ {
		if c, r := job(); c != 202 {
			t.Fatalf("job %d: %d %v", i, c, r)
		}
	}
	c, r := job()
	if c != 429 || r["error"].(map[string]any)["code"] != "ai_quota_exceeded" || r["limit"].(float64) != 2 {
		t.Fatalf("hết lượt: %d %v", c, r)
	}
	if _, q := e.do("GET", "/api/v1/me/ai-quota", seller, nil); q["remaining"].(float64) != 0 {
		t.Fatalf("còn lại: %v", q)
	}
	// Admin nâng hạn mức riêng cho người bán
	if c, _ := e.do("PUT", "/api/v1/admin/ai-quota", seller, map[string]any{"user_id": sid, "limit": 5}); c != 403 {
		t.Fatalf("người bán đổi hạn mức: %d", c)
	}
	if c, _ := e.do("PUT", "/api/v1/admin/ai-quota", admin, map[string]any{"user_id": sid, "limit": -1}); c != 422 {
		t.Fatalf("hạn mức âm: %d", c)
	}
	if c, _ := e.do("PUT", "/api/v1/admin/ai-quota", admin, map[string]any{"user_id": "khong-co", "limit": 3}); c != 404 {
		t.Fatalf("người dùng không có: %d", c)
	}
	if c, a := e.do("PUT", "/api/v1/admin/ai-quota", admin, map[string]any{"user_id": sid, "limit": 5}); c != 200 || a["used_today"].(float64) != 2 {
		t.Fatalf("đặt hạn mức riêng: %d %v", c, a)
	}
	if c, _ := job(); c != 202 {
		t.Fatalf("sau khi nâng hạn mức: %d", c)
	}
	// bỏ hạn mức riêng: về mặc định (2) và đã dùng 3 nên bị chặn
	if c, a := e.do("DELETE", "/api/v1/admin/ai-quota/"+sid, admin, nil); c != 200 {
		t.Fatalf("bỏ hạn mức riêng: %d %v", c, a)
	}
	if c, _ := job(); c != 429 {
		t.Fatalf("sau khi bỏ hạn mức riêng: %d", c)
	}
	// hạn mức mặc định do Admin đặt ghi đè cấu hình
	e.do("PUT", "/api/v1/admin/ai-quota", admin, map[string]any{"limit": 9})
	if _, a := e.do("GET", "/api/v1/admin/ai-quota", admin, nil); a["default_limit"].(float64) != 9 {
		t.Fatalf("hạn mức mặc định: %v", a)
	}
	if c, _ := job(); c != 202 {
		t.Fatalf("sau khi nâng mặc định: %d", c)
	}
	// quá 5 ảnh bị từ chối trước khi trừ lượt
	keys := []string{}
	for i := 0; i < 6; i++ {
		keys = append(keys, "uploads/"+sid+"/k"+string(rune('a'+i))+".jpg")
	}
	if _, q0 := e.do("GET", "/api/v1/me/ai-quota", seller, nil); true {
		if c, _ := e.do("POST", "/api/v1/ai/jobs", seller, map[string]any{"image_keys": keys}); c != 422 {
			t.Fatalf("6 ảnh: %d", c)
		}
		if _, q1 := e.do("GET", "/api/v1/me/ai-quota", seller, nil); q1["used"] != q0["used"] {
			t.Fatalf("ảnh sai không được trừ lượt: %v -> %v", q0, q1)
		}
	}
}

func TestTermsConsent(t *testing.T) {
	e := newEnv(t)
	reg := func(v string) (int, map[string]any) {
		return e.do("POST", "/api/v1/auth/register", "", map[string]any{"age_confirmed": true, "name": "N", "email": "n@x.vn", "password": "12345678", "terms_version": v})
	}
	if c, r := reg(""); c != 422 || r["error"].(map[string]any)["code"] != "terms_required" {
		t.Fatalf("đăng ký không đồng ý điều khoản: %d %v", c, r)
	}
	if c, _ := reg("0.0"); c != 422 {
		t.Fatalf("sai phiên bản: %d", c)
	}
	if c, r := e.do("GET", "/api/v1/legal/versions", "", nil); c != 200 || r["terms_version"] != store.CurrentTermsVersion {
		t.Fatalf("legal/versions: %d %v", c, r)
	}
	c, r := reg(store.CurrentTermsVersion)
	if c != 201 || r["terms_outdated"] != false || r["user"].(map[string]any)["terms_version"] != store.CurrentTermsVersion {
		t.Fatalf("đăng ký: %d %v", c, r)
	}
	tok := r["token"].(string)
	if c, _ := e.do("GET", "/api/v1/cart", tok, nil); c != 200 {
		t.Fatalf("người đã đồng ý dùng API: %d", c)
	}

	// Có phiên bản mới (mô phỏng: người dùng cũ chưa đồng ý) -> chặn mọi API trừ /me và đồng ý lại
	u, _ := e.repo.UserByEmail("n@x.vn")
	u.TermsVersion = "0.0"
	_ = e.repo.UpdateUser(u)
	if c, r := e.do("GET", "/api/v1/cart", tok, nil); c != 403 || r["error"].(map[string]any)["code"] != "terms_required" {
		t.Fatalf("API khi chưa đồng ý phiên bản mới: %d %v", c, r)
	}
	if _, r := e.do("POST", "/api/v1/auth/login", "", map[string]string{"email": "n@x.vn", "password": "12345678"}); r["terms_outdated"] != true {
		t.Fatalf("login phải báo cần đồng ý lại: %v", r)
	}
	if c, r := e.do("GET", "/api/v1/me", tok, nil); c != 200 || r["terms_outdated"] != true {
		t.Fatalf("/me khi chưa đồng ý: %d %v", c, r)
	}
	if c, _ := e.do("POST", "/api/v1/me/terms-consent", tok, map[string]string{"terms_version": "0.0"}); c != 422 {
		t.Fatalf("đồng ý sai phiên bản: %d", c)
	}
	if c, r := e.do("POST", "/api/v1/me/terms-consent", tok, map[string]string{"terms_version": store.CurrentTermsVersion}); c != 200 || r["terms_outdated"] != false {
		t.Fatalf("đồng ý lại: %d %v", c, r)
	}
	if c, _ := e.do("GET", "/api/v1/cart", tok, nil); c != 200 {
		t.Fatalf("sau khi đồng ý lại: %d", c)
	}
	if got, _ := e.repo.UserByEmail("n@x.vn"); got.TermsAcceptedAt.IsZero() {
		t.Fatal("chưa lưu thời điểm đồng ý")
	}
}

func TestAIJobAsync(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	c, r := e.do("POST", "/api/v1/ai/jobs", seller, map[string]any{"image_keys": []string{"uploads/" + e.userID("seller@masm.vn") + "/k1.jpg"}, "hint": "Xe đạp"})
	if c != 202 || r["job_id"] == nil {
		t.Fatalf("create job: %d %v", c, r)
	}
	id := r["job_id"].(string)
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	if c, _ := e.do("GET", "/api/v1/ai/jobs/"+id, buyer, nil); c != 403 {
		t.Fatalf("buyer reading job: %d", c)
	}
	for i := 0; i < 200; i++ {
		_, j := e.do("GET", "/api/v1/ai/jobs/"+id, seller, nil)
		if j["status"] == "SUCCEEDED" {
			if j["result"] == nil {
				t.Fatal("no result")
			}
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatal("job did not finish")
}

func (e *env) firstListing(q string) string {
	_, ls := e.do("GET", "/api/v1/listings?q="+q, "", nil)
	return ls["items"].([]any)[0].(map[string]any)["id"].(string)
}

var rcv = map[string]any{"receiver_name": "Trâm", "phone": "0912345678", "address": "Q.3"}

func (e *env) register(name, email string) string {
	e.do("POST", "/api/v1/auth/register", "", map[string]any{"age_confirmed": true, "name": name, "email": email, "password": "12345678", "terms_version": store.CurrentTermsVersion})
	return e.login(email, "12345678")
}

func TestCartAndFakePaymentFlow(t *testing.T) {
	e := newEnv(t)
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	seller := e.login("seller@masm.vn", "Demo@12345")
	lid := e.firstListing("asama")
	add := func(tok, id string) (int, map[string]any) {
		return e.do("POST", "/api/v1/cart/items", tok, map[string]string{"listing_id": id})
	}

	if c, _ := e.do("GET", "/api/v1/cart", "", nil); c != 401 {
		t.Fatalf("giỏ khi chưa đăng nhập: %d", c)
	}
	if c, _ := add(seller, lid); c != 403 {
		t.Fatalf("thêm tin của chính mình: %d", c)
	}
	if c, _ := add(buyer, "khong-co"); c != 404 {
		t.Fatalf("tin không tồn tại: %d", c)
	}
	if c, r := add(buyer, lid); c != 200 || r["available_count"].(float64) != 1 || r["total"].(float64) != 1450000 {
		t.Fatalf("thêm vào giỏ: %d %v", c, r)
	}
	if _, r := add(buyer, lid); len(r["items"].([]any)) != 1 { // thêm lại: vẫn một mục
		t.Fatalf("thêm trùng: %v", r)
	}

	// kiểm tra đầu vào trước khi thanh toán
	if c, _ := e.doKey("POST", "/api/v1/cart/checkout", buyer, "k0", map[string]any{"receiver_name": "Trâm", "phone": "123", "address": "Q.3"}); c != 422 {
		t.Fatalf("sai số điện thoại: %d", c)
	}
	if c, _ := e.doKey("POST", "/api/v1/cart/checkout", buyer, "k0", map[string]any{"phone": "0912345678"}); c != 422 {
		t.Fatalf("thiếu người nhận: %d", c)
	}

	c, r := e.doKey("POST", "/api/v1/cart/checkout", buyer, "key-1", rcv)
	if c != 201 {
		t.Fatalf("thanh toán: %d %v", c, r)
	}
	orders := r["orders"].([]any)
	o := orders[0].(map[string]any)
	if len(orders) != 1 || o["status"] != "paid" || o["method"] != "demo" || o["amount"].(float64) != 1450000 || r["replayed"] != false {
		t.Fatalf("đơn sau thanh toán: %v", r)
	}
	oid := o["id"].(string)
	if _, l := e.do("GET", "/api/v1/listings/"+lid, "", nil); l["status"] != "sold" {
		t.Fatalf("tin phải chuyển sang đã bán: %v", l)
	}
	if _, g := e.do("GET", "/api/v1/cart", buyer, nil); len(g["items"].([]any)) != 0 {
		t.Fatalf("giỏ phải trống: %v", g)
	}

	// gửi lại cùng Idempotency-Key: trả kết quả cũ, không tạo đơn thứ hai, không thông báo thêm
	c, r2 := e.doKey("POST", "/api/v1/cart/checkout", buyer, "key-1", rcv)
	if c != 201 || r2["replayed"] != true || r2["orders"].([]any)[0].(map[string]any)["id"] != oid {
		t.Fatalf("gửi lại: %d %v", c, r2)
	}
	if _, l := e.do("GET", "/api/v1/orders", buyer, nil); l["total"].(float64) != 1 {
		t.Fatalf("số đơn sau gửi lại: %v", l)
	}
	if _, n := e.do("GET", "/api/v1/notifications", seller, nil); n["unread"].(float64) != 1 {
		t.Fatalf("người bán nhận thông báo trùng: %v", n)
	}

	// giao hàng và xác nhận nhận hàng
	if c, _ := e.do("POST", "/api/v1/orders/"+oid+"/confirm-received", buyer, nil); c != 409 {
		t.Fatalf("xác nhận khi chưa giao: %d", c)
	}
	if c, o := e.do("POST", "/api/v1/orders/"+oid+"/ship", seller, nil); c != 200 || o["status"] != "shipping" {
		t.Fatalf("ship: %d %v", c, o)
	}
	if c, o := e.do("POST", "/api/v1/orders/"+oid+"/confirm-received", buyer, nil); c != 200 || o["status"] != "delivered" {
		t.Fatalf("confirm: %d %v", c, o)
	}

	// tin đã bán không thêm được; người lạ không xem được đơn
	other := e.register("Lạ", "la@x.vn")
	if c, _ := add(other, lid); c != 409 {
		t.Fatalf("thêm tin đã bán: %d", c)
	}
	if c, _ := e.do("GET", "/api/v1/orders/"+oid, other, nil); c != 404 {
		t.Fatalf("người lạ xem đơn: %d", c)
	}
	// giỏ trống: thanh toán bị từ chối
	if c, _ := e.doKey("POST", "/api/v1/cart/checkout", other, "key-x", rcv); c != 422 {
		t.Fatalf("giỏ trống: %d", c)
	}
	// các đường cũ (cổng thanh toán, tạo đơn trực tiếp) đã bỏ
	if c, _ := e.do("POST", "/api/v1/orders", buyer, map[string]any{"listing_id": lid}); c != 404 {
		t.Fatalf("POST /orders còn tồn tại: %d", c)
	}
}

func TestCheckoutSkipsSoldItems(t *testing.T) {
	e := newEnv(t)
	u1 := e.register("Một", "u1@x.vn")
	u2 := e.register("Hai", "u2@x.vn")
	x, y := e.firstListing("asama"), e.firstListing("guitar")
	add := func(tok, id string) { e.do("POST", "/api/v1/cart/items", tok, map[string]string{"listing_id": id}) }

	// u2 giữ x và y trong giỏ (giỏ không giữ hàng); u1 mua x trước
	add(u2, x)
	add(u2, y)
	add(u1, x)
	if c, _ := e.doKey("POST", "/api/v1/cart/checkout", u1, "a", rcv); c != 201 {
		t.Fatalf("u1 thanh toán: %d", c)
	}
	// giỏ của u2 đánh dấu x không còn khả dụng
	_, g := e.do("GET", "/api/v1/cart", u2, nil)
	if g["available_count"].(float64) != 1 || g["total"].(float64) != 1750000 {
		t.Fatalf("giỏ u2: %v", g)
	}
	c, r := e.doKey("POST", "/api/v1/cart/checkout", u2, "b", rcv)
	if c != 201 || len(r["orders"].([]any)) != 1 || len(r["skipped"].([]any)) != 1 {
		t.Fatalf("u2 thanh toán: %d %v", c, r)
	}
	// chỉ còn tin đã bán: không thêm được
	if c, _ := e.do("POST", "/api/v1/cart/items", u2, map[string]string{"listing_id": x}); c != 409 {
		t.Fatalf("thêm tin đã bán: %d", c)
	}
}

func TestConcurrentCheckoutSellsOnce(t *testing.T) {
	e := newEnv(t)
	lid := e.firstListing("asama")
	const n = 6
	toks := make([]string, n)
	for i := range toks {
		toks[i] = e.register("U", "race"+string(rune('a'+i))+"@x.vn")
		e.do("POST", "/api/v1/cart/items", toks[i], map[string]string{"listing_id": lid})
	}
	codes := make(chan int, n)
	var wg sync.WaitGroup
	for i := range toks {
		wg.Add(1)
		go func(tok string, i int) {
			defer wg.Done()
			c, _ := e.doKey("POST", "/api/v1/cart/checkout", tok, "race-"+string(rune('a'+i)), rcv)
			codes <- c
		}(toks[i], i)
	}
	wg.Wait()
	close(codes)
	ok, conflict := 0, 0
	for c := range codes {
		switch c {
		case 201:
			ok++
		case 409:
			conflict++
		default:
			t.Fatalf("mã không mong đợi: %d", c)
		}
	}
	if ok != 1 || conflict != n-1 {
		t.Fatalf("thành công=%d xung đột=%d (phải đúng 1 người mua được)", ok, conflict)
	}
}

func TestReportAndAdminResolve(t *testing.T) {
	e := newEnv(t)
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	admin := e.login(e.cfg.AdminEmail, e.cfg.AdminPassword)
	_, ls := e.do("GET", "/api/v1/listings?q=guitar", "", nil)
	lid := ls["items"].([]any)[0].(map[string]any)["id"].(string)
	c, rep := e.do("POST", "/api/v1/reports", buyer, map[string]any{"target_type": "listing", "target_id": lid, "reason": "Mô tả sai tình trạng"})
	if c != 201 {
		t.Fatalf("report: %d %v", c, rep)
	}
	if c, r := e.do("POST", "/api/v1/reports", buyer, map[string]any{"target_type": "listing", "target_id": lid, "reason": "Gửi lại lần hai"}); c != 409 || r["error"].(map[string]any)["code"] != "duplicate_report" {
		t.Fatalf("báo cáo trùng: %d %v", c, r)
	}
	if c, _ := e.do("POST", "/api/v1/reports", e.login("seller@masm.vn", "Demo@12345"), map[string]any{"target_type": "listing", "target_id": lid, "reason": "Báo cáo tin của chính mình"}); c != 422 {
		t.Fatalf("tự báo cáo: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/admin/reports/"+rep["id"].(string)+"/resolve", admin, map[string]string{"action": "remove"}); c != 200 {
		t.Fatalf("resolve: %d", c)
	}
	if c, _ := e.do("GET", "/api/v1/listings/"+lid, "", nil); c != 404 {
		t.Fatalf("removed listing still public: %d", c)
	}
}

func TestLockedUserBlocked(t *testing.T) {
	e := newEnv(t)
	admin := e.login(e.cfg.AdminEmail, e.cfg.AdminPassword)
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	_, u := e.do("GET", "/api/v1/me", buyer, nil)
	e.do("POST", "/api/v1/admin/users/"+u["id"].(string)+"/lock", admin, map[string]any{"reason": "Vi phạm điều khoản"})
	if c, _ := e.do("GET", "/api/v1/me", buyer, nil); c != 403 {
		t.Fatalf("locked user still allowed: %d", c)
	}
}

func (e *env) userID(email string) string {
	u, err := e.repo.UserByEmail(email)
	if err != nil {
		e.t.Fatal(err)
	}
	return u.ID
}

func TestPresignUploadAndKeyOwnership(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	buyer := e.login("buyer@masm.vn", "Demo@12345")

	if c, _ := e.do("POST", "/api/v1/uploads/presign", "", map[string]any{"content_type": "image/png", "size": 1000}); c != 401 {
		t.Fatalf("presign chưa đăng nhập: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/uploads/presign", buyer, map[string]any{"content_type": "image/png", "size": 1000}); c != 200 { // người mua cũng cần ảnh đại diện
		t.Fatalf("buyer presign: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/uploads/presign", seller, map[string]any{"content_type": "application/pdf", "size": 1000}); c != 422 {
		t.Fatalf("bad type: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/uploads/presign", seller, map[string]any{"content_type": "image/png", "size": 6 << 20}); c != 422 {
		t.Fatalf("too big: %d", c)
	}
	c, r := e.do("POST", "/api/v1/uploads/presign", seller, map[string]any{"content_type": "image/jpeg", "size": 2000})
	if c != 200 || r["upload_url"] == nil {
		t.Fatalf("presign: %d %v", c, r)
	}
	key := r["key"].(string)
	if want := "uploads/" + e.userID("seller@masm.vn") + "/"; len(key) < len(want) || key[:len(want)] != want {
		t.Fatalf("key không nằm trong thư mục người dùng: %s", key)
	}
	if c, _ := e.do("POST", "/api/v1/ai/jobs", seller, map[string]any{"image_keys": []string{key}}); c != 202 {
		t.Fatalf("job with own key: %d", c)
	}
	other := "uploads/" + e.userID("buyer@masm.vn") + "/x.jpg"
	if c, _ := e.do("POST", "/api/v1/ai/jobs", seller, map[string]any{"image_keys": []string{other}}); c != 403 {
		t.Fatalf("job with foreign key: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/ai/jobs", seller, map[string]any{"image_keys": []string{"uploads/" + e.userID("seller@masm.vn") + "/../x.jpg"}}); c != 403 {
		t.Fatalf("path traversal: %d", c)
	}
}

type captureMailer struct{ last string }

func (m *captureMailer) Send(_, _, body string) error { m.last = body; return nil }

func tokenFrom(body string) string {
	i := strings.Index(body, "token=")
	rest := body[i+len("token="):]
	if j := strings.IndexAny(rest, " \n"); j >= 0 {
		rest = rest[:j]
	}
	v, _ := url.QueryUnescape(rest)
	return v
}

func TestRefreshRotationAndReuseDetection(t *testing.T) {
	e := newEnv(t)
	c, r := e.do("POST", "/api/v1/auth/login", "", map[string]string{"email": "buyer@masm.vn", "password": "Demo@12345"})
	if c != 200 || r["refresh_token"] == nil {
		t.Fatalf("login: %d %v", c, r)
	}
	rt1 := r["refresh_token"].(string)
	c, r = e.do("POST", "/api/v1/auth/refresh", "", map[string]string{"refresh_token": rt1})
	if c != 200 || r["token"] == nil {
		t.Fatalf("refresh: %d %v", c, r)
	}
	rt2 := r["refresh_token"].(string)
	if rt2 == rt1 {
		t.Fatal("refresh token phải được xoay vòng")
	}
	// trình lại token cũ: bị từ chối và thu hồi luôn token mới
	if c, _ := e.do("POST", "/api/v1/auth/refresh", "", map[string]string{"refresh_token": rt1}); c != 401 {
		t.Fatalf("reuse: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/auth/refresh", "", map[string]string{"refresh_token": rt2}); c != 401 {
		t.Fatalf("token mới phải bị thu hồi sau khi phát hiện dùng lại: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/auth/refresh", "", map[string]string{"refresh_token": "bogus"}); c != 401 {
		t.Fatalf("bogus: %d", c)
	}
}

func TestLogoutRevokesRefresh(t *testing.T) {
	e := newEnv(t)
	_, r := e.do("POST", "/api/v1/auth/login", "", map[string]string{"email": "buyer@masm.vn", "password": "Demo@12345"})
	rt := r["refresh_token"].(string)
	if c, _ := e.do("POST", "/api/v1/auth/logout", "", map[string]string{"refresh_token": rt}); c != 204 {
		t.Fatalf("logout: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/auth/refresh", "", map[string]string{"refresh_token": rt}); c != 401 {
		t.Fatalf("sau logout: %d", c)
	}
}

func TestChangePassword(t *testing.T) {
	e := newEnv(t)
	_, r := e.do("POST", "/api/v1/auth/login", "", map[string]string{"email": "buyer@masm.vn", "password": "Demo@12345"})
	access, oldRT := r["token"].(string), r["refresh_token"].(string)
	body := func(o, n string) map[string]string { return map[string]string{"old_password": o, "new_password": n} }
	if c, _ := e.do("POST", "/api/v1/auth/change-password", access, body("sai-mat-khau", "Moi@123456")); c != 403 {
		t.Fatalf("wrong old: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/auth/change-password", access, body("Demo@12345", "ngan")); c != 422 {
		t.Fatalf("weak: %d", c)
	}
	c, r := e.do("POST", "/api/v1/auth/change-password", access, body("Demo@12345", "Moi@123456"))
	if c != 200 || r["refresh_token"] == nil {
		t.Fatalf("change: %d %v", c, r)
	}
	if c, _ := e.do("POST", "/api/v1/auth/refresh", "", map[string]string{"refresh_token": oldRT}); c != 401 {
		t.Fatalf("refresh cũ phải bị thu hồi: %d", c)
	}
	if c, _ := e.do("GET", "/api/v1/me", access, nil); c != 401 {
		t.Fatalf("access token cũ phải bị từ chối ngay: %d", c)
	}
	if c, _ := e.do("GET", "/api/v1/me", r["token"].(string), nil); c != 200 {
		t.Fatalf("access token mới phải dùng được: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/auth/login", "", map[string]string{"email": "buyer@masm.vn", "password": "Demo@12345"}); c != 401 {
		t.Fatalf("mật khẩu cũ: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/auth/login", "", map[string]string{"email": "buyer@masm.vn", "password": "Moi@123456"}); c != 200 {
		t.Fatalf("mật khẩu mới: %d", c)
	}
}

func TestForgotAndResetPassword(t *testing.T) {
	e := newEnv(t)
	mail := &captureMailer{}
	e.srv.SetMailer(mail)

	// email không tồn tại: vẫn 202, không gửi gì
	if c, _ := e.do("POST", "/api/v1/auth/forgot-password", "", map[string]string{"email": "khong-co@masm.vn"}); c != 202 || mail.last != "" {
		t.Fatalf("unknown email: %d %q", c, mail.last)
	}
	if c, _ := e.do("POST", "/api/v1/auth/forgot-password", "", map[string]string{"email": "buyer@masm.vn"}); c != 202 || mail.last == "" {
		t.Fatalf("forgot: %d %q", c, mail.last)
	}
	tok := tokenFrom(mail.last)
	if c, _ := e.do("POST", "/api/v1/auth/reset-password", "", map[string]string{"token": tok, "new_password": "ngan"}); c != 422 {
		t.Fatalf("weak reset: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/auth/reset-password", "", map[string]string{"token": "sai", "new_password": "Moi@123456"}); c != 400 {
		t.Fatalf("bad token: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/auth/reset-password", "", map[string]string{"token": tok, "new_password": "Moi@123456"}); c != 204 {
		t.Fatalf("reset: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/auth/reset-password", "", map[string]string{"token": tok, "new_password": "Khac@123456"}); c != 400 {
		t.Fatalf("token chỉ dùng một lần: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/auth/login", "", map[string]string{"email": "buyer@masm.vn", "password": "Moi@123456"}); c != 200 {
		t.Fatalf("login sau reset: %d", c)
	}
}

func TestNotifications(t *testing.T) {
	e := newEnv(t)
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	seller := e.login("seller@masm.vn", "Demo@12345")
	admin := e.login(e.cfg.AdminEmail, e.cfg.AdminPassword)

	if c, r := e.do("GET", "/api/v1/notifications", seller, nil); c != 200 || r["unread"].(float64) != 0 {
		t.Fatalf("ban đầu: %d %v", c, r)
	}
	// admin gỡ tin vi phạm -> người bán nhận thông báo
	gid := e.firstListing("guitar")
	if c, _ := e.do("POST", "/api/v1/admin/listings/"+gid+"/takedown", admin, map[string]string{"reason": "Mô tả sai sự thật"}); c != 200 {
		t.Fatalf("takedown: %d", c)
	}
	// mua hàng và thanh toán -> cả hai bên nhận thông báo
	e.do("POST", "/api/v1/cart/items", buyer, map[string]string{"listing_id": e.firstListing("asama")})
	if c, _ := e.doKey("POST", "/api/v1/cart/checkout", buyer, "n1", rcv); c != 201 {
		t.Fatalf("checkout: %d", c)
	}

	_, r := e.do("GET", "/api/v1/notifications", seller, nil)
	if r["unread"].(float64) != 2 { // tin bị gỡ + có đơn mới
		t.Fatalf("seller: %v", r)
	}
	items := r["items"].([]any)
	if items[0].(map[string]any)["kind"] != "order_paid" { // mới nhất trước
		t.Fatalf("thứ tự: %v", items)
	}
	nid := items[0].(map[string]any)["id"].(string)
	if c, _ := e.do("POST", "/api/v1/notifications/"+nid+"/read", buyer, nil); c != 404 {
		t.Fatalf("đọc thông báo của người khác: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/notifications/"+nid+"/read", seller, nil); c != 204 {
		t.Fatalf("read: %d", c)
	}
	if _, r = e.do("GET", "/api/v1/notifications", seller, nil); r["unread"].(float64) != 1 {
		t.Fatalf("sau read: %v", r)
	}
	e.do("POST", "/api/v1/notifications/read-all", seller, nil)
	if _, r = e.do("GET", "/api/v1/notifications", seller, nil); r["unread"].(float64) != 0 {
		t.Fatalf("sau read-all: %v", r)
	}
	if _, r = e.do("GET", "/api/v1/notifications", buyer, nil); r["unread"].(float64) != 1 {
		t.Fatalf("buyer: %v", r)
	}
	if c, _ := e.do("GET", "/api/v1/notifications", "", nil); c != 401 {
		t.Fatalf("không đăng nhập: %d", c)
	}
}

func TestNotificationStreamSSE(t *testing.T) {
	e := newEnv(t)
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	ts := httptest.NewServer(e.h)
	defer ts.Close()

	if resp, err := http.Get(ts.URL + "/api/v1/notifications/stream"); err != nil || resp.StatusCode != 401 {
		t.Fatalf("không đăng nhập: %v %v", resp, err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	req, _ := http.NewRequestWithContext(ctx, "GET", ts.URL+"/api/v1/notifications/stream", nil)
	req.Header.Set("Authorization", "Bearer "+buyer)
	resp, err := http.DefaultClient.Do(req)
	if err != nil || resp.StatusCode != 200 || resp.Header.Get("Content-Type") != "text/event-stream" {
		t.Fatalf("mở luồng: %v %v", resp, err)
	}
	defer resp.Body.Close()
	rd := bufio.NewReader(resp.Body)
	if line, _ := rd.ReadString('\n'); !strings.HasPrefix(line, ": connected") {
		t.Fatalf("dòng đầu: %q", line)
	}
	rd.ReadString('\n')

	// tạo thông báo cho buyer -> luồng nhận được ngay
	e.repo.AddNotification(store.Notification{UserID: e.userID("buyer@masm.vn"), Kind: "order_paid", Title: "Thanh toán thành công"})
	var event, data string
	for data == "" {
		line, err := rd.ReadString('\n')
		if err != nil {
			t.Fatalf("đọc luồng: %v", err)
		}
		switch {
		case strings.HasPrefix(line, "event: "):
			event = strings.TrimSpace(strings.TrimPrefix(line, "event: "))
		case strings.HasPrefix(line, "data: "):
			data = strings.TrimSpace(strings.TrimPrefix(line, "data: "))
		}
	}
	if event != "notification" || !strings.Contains(data, "Thanh toán thành công") {
		t.Fatalf("event=%q data=%q", event, data)
	}
}

func TestMyListingsEditHideWithdraw(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	e.do("POST", "/api/v1/auth/register", "", map[string]any{"age_confirmed": true, "name": "Người bán khác", "email": "other-seller@masm.vn", "password": "12345678", "role": "seller", "terms_version": store.CurrentTermsVersion})
	other := e.login("other-seller@masm.vn", "12345678")
	body := map[string]any{"title": "Bàn học gỗ", "description": "Còn mới", "price": 500000, "condition": "Tốt", "category": "xe", "confirmed": true}
	_, l := e.do("POST", "/api/v1/listings", seller, body)
	id := l["id"].(string)

	if c, r := e.do("GET", "/api/v1/me/listings", seller, nil); c != 200 || len(r["items"].([]any)) == 0 {
		t.Fatalf("me/listings: %d %v", c, r)
	}
	if c, _ := e.do("PATCH", "/api/v1/listings/"+id, other, map[string]any{"price": 1}); c != 404 {
		t.Fatalf("người khác sửa tin: %d", c)
	}
	if c, _ := e.do("PATCH", "/api/v1/listings/"+id, seller, map[string]any{"price": 0}); c != 422 {
		t.Fatalf("giá không hợp lệ: %d", c)
	}
	if c, r := e.do("PATCH", "/api/v1/listings/"+id, seller, map[string]any{"price": 450000}); c != 200 || r["price"].(float64) != 450000 {
		t.Fatalf("sửa giá: %d %v", c, r)
	}
	if c, r := e.do("POST", "/api/v1/listings/"+id+"/hide", seller, nil); c != 200 || r["status"] != "hidden" {
		t.Fatalf("ẩn: %d %v", c, r)
	}
	if c, _ := e.do("GET", "/api/v1/listings/"+id, "", nil); c != 404 {
		t.Fatalf("tin ẩn vẫn hiển thị: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/listings/"+id+"/hide", seller, nil); c != 409 {
		t.Fatalf("ẩn lần hai: %d", c)
	}
	if c, r := e.do("POST", "/api/v1/listings/"+id+"/unhide", seller, nil); c != 200 || r["status"] != "active" {
		t.Fatalf("hiện lại: %d %v", c, r)
	}
	if _, h := e.do("GET", "/api/v1/listings/"+id+"/history", seller, nil); len(h["items"].([]any)) != 3 {
		t.Fatalf("lịch sử: %v", h)
	}
	if c, r := e.do("DELETE", "/api/v1/listings/"+id, seller, nil); c != 200 || r["status"] != "removed" {
		t.Fatalf("gỡ: %d %v", c, r)
	}
	if c, _ := e.do("PATCH", "/api/v1/listings/"+id, seller, map[string]any{"price": 1000}); c != 409 {
		t.Fatalf("sửa tin đã gỡ: %d", c)
	}
}

func TestDraftsSaveRestoreAndOwnership(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	e.do("POST", "/api/v1/auth/register", "", map[string]any{"age_confirmed": true, "name": "Người bán khác", "email": "draft-other@masm.vn", "password": "12345678", "role": "seller", "terms_version": store.CurrentTermsVersion})
	other := e.login("draft-other@masm.vn", "12345678")

	c, d := e.do("POST", "/api/v1/drafts", seller, map[string]any{
		"ai":   map[string]any{"titles": []string{"Tiêu đề AI"}},
		"form": map[string]any{"title": "Tiêu đề người bán sửa"},
	})
	if c != 201 || d["id"] == "" {
		t.Fatalf("tạo nháp: %d %v", c, d)
	}
	id := d["id"].(string)
	if c, _ := e.do("PUT", "/api/v1/drafts/"+id, seller, map[string]any{"form": map[string]any{"title": "Bản mới"}}); c != 200 {
		t.Fatalf("ghi đè nháp: %d", c)
	}
	_, got := e.do("GET", "/api/v1/drafts/"+id, seller, nil)
	if got["form"].(map[string]any)["title"] != "Bản mới" {
		t.Fatalf("khôi phục nháp: %v", got)
	}
	if c, _ := e.do("GET", "/api/v1/drafts/"+id, other, nil); c != 404 {
		t.Fatalf("đọc nháp người khác: %d", c)
	}
	if c, _ := e.do("PUT", "/api/v1/drafts/"+id, other, map[string]any{}); c != 404 {
		t.Fatalf("ghi nháp người khác: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/drafts", seller, map[string]any{"image_keys": []string{"uploads/someone-else/x.jpg"}}); c != 403 {
		t.Fatalf("ảnh không thuộc về mình: %d", c)
	}
	if _, l := e.do("GET", "/api/v1/drafts", seller, nil); len(l["items"].([]any)) != 1 {
		t.Fatalf("danh sách nháp: %v", l)
	}
	e.do("DELETE", "/api/v1/drafts/"+id, seller, nil)
	if c, _ := e.do("GET", "/api/v1/drafts/"+id, seller, nil); c != 404 {
		t.Fatalf("xoá nháp: %d", c)
	}
}

func TestRegenerateContentNoQuotaCost(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	body := map[string]any{"product": map[string]any{"name": "iPhone 12", "category": "dien-tu"}, "price_optimal": 1000000, "variant": 2}
	if c, _ := e.do("POST", "/api/v1/ai/regenerate", buyer, body); c != 403 {
		t.Fatalf("người mua gọi AI: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/ai/regenerate", seller, map[string]any{"product": map[string]any{"name": ""}}); c != 422 {
		t.Fatalf("thiếu sản phẩm: %d", c)
	}
	_, before := e.do("GET", "/api/v1/me/ai-quota", seller, nil)
	c, r := e.do("POST", "/api/v1/ai/regenerate", seller, body)
	if c != 200 || len(r["titles"].([]any)) == 0 {
		t.Fatalf("regenerate: %d %v", c, r)
	}
	_, after := e.do("GET", "/api/v1/me/ai-quota", seller, nil)
	if before["used"] != after["used"] {
		t.Fatalf("Tạo lại không được trừ lượt: %v -> %v", before, after)
	}
}

func TestListingSuggestionHistory(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	_, r := e.do("POST", "/api/v1/ai/jobs", seller, map[string]any{"image_keys": []string{"uploads/" + e.userID("seller@masm.vn") + "/k1.jpg"}, "hint": "Xe đạp"})
	jobID := r["job_id"].(string)
	for i := 0; i < 200; i++ {
		if _, j := e.do("GET", "/api/v1/ai/jobs/"+jobID, seller, nil); j["status"] == "SUCCEEDED" {
			break
		}
		time.Sleep(10 * time.Millisecond)
	}
	_, l := e.do("POST", "/api/v1/listings", seller, map[string]any{"title": "Xe đạp địa hình", "description": "Tốt", "price": 1400000, "condition": "Tốt", "category": "xe", "confirmed": true, "ai_generated": true, "job_id": jobID})
	id := l["id"].(string)
	c, h := e.do("GET", "/api/v1/listings/"+id+"/suggestions", seller, nil)
	items, _ := h["items"].([]any)
	if c != 200 || len(items) != 1 || items[0].(map[string]any)["job_id"] != jobID {
		t.Fatalf("lịch sử gợi ý: %d %v", c, h)
	}
}

func TestSimilarListingsPublic(t *testing.T) {
	e := newEnv(t)
	id := e.firstListing("")
	c, r := e.do("GET", "/api/v1/listings/"+id+"/similar", "", nil)
	if c != 200 || r["items"] == nil {
		t.Fatalf("similar: %d %v", c, r)
	}
	for _, it := range r["items"].([]any) {
		if it.(map[string]any)["id"] == id {
			t.Fatal("không được trả lại chính tin gốc")
		}
	}
	if c, _ := e.do("GET", "/api/v1/listings/khong-ton-tai/similar", "", nil); c != 404 {
		t.Fatalf("tin không tồn tại: %d", c)
	}
}

func TestProfileUpdateAndPublicView(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	id := e.userID("seller@masm.vn")
	if c, _ := e.do("PATCH", "/api/v1/me", seller, map[string]any{"phone": "123"}); c != 422 {
		t.Fatalf("SĐT sai: %d", c)
	}
	if c, _ := e.do("PATCH", "/api/v1/me", seller, map[string]any{"avatar_key": "uploads/u_khac/a.jpg"}); c != 403 {
		t.Fatalf("ảnh của người khác: %d", c)
	}
	c, r := e.do("PATCH", "/api/v1/me", seller, map[string]any{"name": "Lan Anh", "phone": "0912345678", "address": "Q.1, TP.HCM", "bio": "Bán đồ điện tử cũ"})
	if c != 200 || r["name"] != "Lan Anh" || r["phone"] != "0912345678" {
		t.Fatalf("sửa hồ sơ: %d %v", c, r)
	}
	c, p := e.do("GET", "/api/v1/users/"+id+"/profile", "", nil)
	if c != 200 || p["name"] != "Lan Anh" || p["bio"] != "Bán đồ điện tử cũ" {
		t.Fatalf("hồ sơ công khai: %d %v", c, p)
	}
	for _, k := range []string{"email", "phone", "address", "password_hash"} {
		if _, has := p[k]; has {
			t.Fatalf("hồ sơ công khai lộ %q", k)
		}
	}
	if c, _ := e.do("GET", "/api/v1/users/khong-co/profile", "", nil); c != 404 {
		t.Fatalf("người dùng không tồn tại: %d", c)
	}
}

func TestFavorites(t *testing.T) {
	e := newEnv(t)
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	id := e.firstListing("")
	if c, _ := e.do("PUT", "/api/v1/favorites/"+id, "", nil); c != 401 {
		t.Fatalf("chưa đăng nhập: %d", c)
	}
	for i := 0; i < 2; i++ { // thêm lại không lỗi, không trùng
		if c, _ := e.do("PUT", "/api/v1/favorites/"+id, buyer, nil); c != 204 {
			t.Fatalf("thêm yêu thích: %d", c)
		}
	}
	if _, r := e.do("GET", "/api/v1/favorites", buyer, nil); len(r["items"].([]any)) != 1 {
		t.Fatalf("danh sách: %v", r)
	}
	if c, _ := e.do("PUT", "/api/v1/favorites/khong-co", buyer, nil); c != 404 {
		t.Fatalf("tin không tồn tại: %d", c)
	}
	e.do("DELETE", "/api/v1/favorites/"+id, buyer, nil)
	if _, r := e.do("GET", "/api/v1/favorites", buyer, nil); len(r["items"].([]any)) != 0 {
		t.Fatalf("bỏ yêu thích: %v", r)
	}
}

func TestReviewAfterDeliveredOnce(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	admin := e.login(e.cfg.AdminEmail, e.cfg.AdminPassword)
	id := e.firstListing("")
	e.do("POST", "/api/v1/cart/items", buyer, map[string]any{"listing_id": id})
	c, r := e.doKey("POST", "/api/v1/cart/checkout", buyer, "rv-1", rcv)
	if c != 200 && c != 201 {
		t.Fatalf("checkout: %d %v", c, r)
	}
	_, os := e.do("GET", "/api/v1/orders", buyer, nil)
	oid := os["items"].([]any)[0].(map[string]any)["id"].(string)
	sellerID := os["items"].([]any)[0].(map[string]any)["seller_id"].(string)
	if c, _ := e.do("POST", "/api/v1/orders/"+oid+"/review", buyer, map[string]any{"rating": 5}); c != 409 {
		t.Fatalf("đánh giá khi chưa nhận hàng: %d", c)
	}
	e.do("POST", "/api/v1/orders/"+oid+"/ship", seller, nil) // mọi tin seed thuộc seller@masm.vn
	e.do("POST", "/api/v1/orders/"+oid+"/confirm-received", buyer, nil)
	if c, _ := e.do("POST", "/api/v1/orders/"+oid+"/review", buyer, map[string]any{"rating": 9}); c != 422 {
		t.Fatalf("điểm sai: %d", c)
	}
	c, rv := e.do("POST", "/api/v1/orders/"+oid+"/review", buyer, map[string]any{"rating": 4, "comment": "Giao nhanh"})
	if c != 201 {
		t.Fatalf("đánh giá: %d %v", c, rv)
	}
	if c, _ := e.do("POST", "/api/v1/orders/"+oid+"/review", buyer, map[string]any{"rating": 5}); c != 409 {
		t.Fatalf("đánh giá lần hai: %d", c)
	}
	_, p := e.do("GET", "/api/v1/users/"+sellerID+"/profile", "", nil)
	if p["rating"].(map[string]any)["average"].(float64) != 4 || len(p["reviews"].([]any)) != 1 {
		t.Fatalf("điểm trung bình: %v", p["rating"])
	}
	e.do("POST", "/api/v1/admin/reviews/"+rv["id"].(string)+"/hide", admin, nil)
	_, p = e.do("GET", "/api/v1/users/"+sellerID+"/profile", "", nil)
	if p["rating"].(map[string]any)["count"].(float64) != 0 {
		t.Fatalf("đánh giá bị ẩn vẫn được tính: %v", p["rating"])
	}
}

func TestMessagingParticipantsOnly(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	stranger := e.register("Người lạ", "stranger@masm.vn")
	id := e.firstListing("")

	if c, _ := e.do("POST", "/api/v1/conversations", seller, map[string]any{"listing_id": id}); c != 422 {
		t.Fatalf("nhắn cho chính tin của mình: %d", c)
	}
	c, cv := e.do("POST", "/api/v1/conversations", buyer, map[string]any{"listing_id": id})
	if c != 200 {
		t.Fatalf("mở hội thoại: %d %v", c, cv)
	}
	cid := cv["id"].(string)
	if _, again := e.do("POST", "/api/v1/conversations", buyer, map[string]any{"listing_id": id}); again["id"] != cid {
		t.Fatalf("mỗi cặp (tin, người mua) một hội thoại: %v", again)
	}
	if c, _ := e.do("POST", "/api/v1/conversations/"+cid+"/messages", buyer, map[string]any{"body": "   "}); c != 422 {
		t.Fatalf("tin nhắn rỗng: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/conversations/"+cid+"/messages", buyer, map[string]any{"body": "Còn hàng không bạn?"}); c != 201 {
		t.Fatalf("gửi tin: %d", c)
	}
	_, list := e.do("GET", "/api/v1/conversations", seller, nil)
	if list["items"].([]any)[0].(map[string]any)["unread"].(float64) != 1 {
		t.Fatalf("số chưa đọc của người bán: %v", list)
	}
	_, msgs := e.do("GET", "/api/v1/conversations/"+cid+"/messages", seller, nil)
	if len(msgs["items"].([]any)) != 1 {
		t.Fatalf("người bán đọc tin: %v", msgs)
	}
	_, list = e.do("GET", "/api/v1/conversations", seller, nil)
	if list["items"].([]any)[0].(map[string]any)["unread"].(float64) != 0 {
		t.Fatalf("đọc xong phải về 0: %v", list)
	}
	if c, _ := e.do("GET", "/api/v1/conversations/"+cid+"/messages", stranger, nil); c != 403 {
		t.Fatalf("người ngoài đọc hội thoại: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/conversations/"+cid+"/messages", stranger, map[string]any{"body": "xin chào"}); c != 403 {
		t.Fatalf("người ngoài gửi tin: %d", c)
	}
	if _, n := e.do("GET", "/api/v1/notifications", seller, nil); n["items"].([]any)[0].(map[string]any)["kind"] != "message" {
		t.Fatalf("người bán không được báo tin nhắn: %v", n)
	}
}

func TestAdminAuditAndAIStats(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	admin := e.login(e.cfg.AdminEmail, e.cfg.AdminPassword)
	id := e.firstListing("")
	e.do("POST", "/api/v1/admin/listings/"+id+"/takedown", admin, map[string]string{"reason": "Hàng nghi giả"})
	if c, _ := e.do("GET", "/api/v1/admin/audit-logs", seller, nil); c != 403 {
		t.Fatalf("người bán xem nhật ký: %d", c)
	}
	_, logs := e.do("GET", "/api/v1/admin/audit-logs", admin, nil)
	items := logs["items"].([]any)
	if len(items) == 0 || items[0].(map[string]any)["action"] != "listing.removed" {
		t.Fatalf("nhật ký: %v", logs)
	}
	if c, st := e.do("GET", "/api/v1/admin/ai-stats", admin, nil); c != 200 || st["total"] == nil {
		t.Fatalf("ai-stats: %d %v", c, st)
	}
	if c, r := e.do("GET", "/api/v1/admin/listings/"+id+"/ai", admin, nil); c != 200 || r["ai_jobs"] == nil {
		t.Fatalf("listing ai: %d %v", c, r)
	}
}

func TestErrorsCarryRequestID(t *testing.T) {
	e := newEnv(t)
	c, r := e.do("GET", "/api/v1/listings/khong-co", "", nil)
	er := r["error"].(map[string]any)
	if c != 404 || er["code"] != "not_found" || len(er["request_id"].(string)) < 8 {
		t.Fatalf("lỗi thiếu request_id: %d %v", c, r)
	}
}

func TestListingsPagination(t *testing.T) {
	e := newEnv(t)
	_, all := e.do("GET", "/api/v1/listings", "", nil)
	total := len(all["items"].([]any))
	_, p1 := e.do("GET", "/api/v1/listings?page=1&page_size=2", "", nil)
	if len(p1["items"].([]any)) != 2 || int(p1["total"].(float64)) != total {
		t.Fatalf("trang 1: %v", p1)
	}
	_, far := e.do("GET", "/api/v1/listings?page=999", "", nil)
	if len(far["items"].([]any)) != 0 {
		t.Fatalf("trang vượt quá: %v", far)
	}
	if _, pct := e.do("GET", "/api/v1/listings?q=100%25", "", nil); pct["items"] == nil {
		t.Fatalf("ký tự đặc biệt trong tìm kiếm: %v", pct)
	}
}

// Bộ lọc giá và tình trạng (D5) và CORS cho PATCH (trình duyệt gửi preflight trước khi sửa hồ sơ hoặc tin).
func TestListingsFiltersAndCORSPatch(t *testing.T) {
	e := newEnv(t)
	_, all := e.do("GET", "/api/v1/listings", "", nil)
	for _, it := range all["items"].([]any) {
		l := it.(map[string]any)
		if l["condition"] == "" || l["price"].(float64) <= 0 {
			t.Fatalf("tin thiếu dữ liệu: %v", l)
		}
	}
	_, hi := e.do("GET", "/api/v1/listings?price_min=5000000", "", nil)
	for _, it := range hi["items"].([]any) {
		if it.(map[string]any)["price"].(float64) < 5000000 {
			t.Fatalf("price_min không lọc: %v", it)
		}
	}
	_, lo := e.do("GET", "/api/v1/listings?price_max=700000", "", nil)
	for _, it := range lo["items"].([]any) {
		if it.(map[string]any)["price"].(float64) > 700000 {
			t.Fatalf("price_max không lọc: %v", it)
		}
	}
	if len(hi["items"].([]any))+len(lo["items"].([]any)) == 0 {
		t.Fatal("dữ liệu mẫu phải có tin ở cả hai đầu giá")
	}
	_, good := e.do("GET", "/api/v1/listings?condition="+url.QueryEscape("Như mới"), "", nil)
	for _, it := range good["items"].([]any) {
		if it.(map[string]any)["condition"] != "Như mới" {
			t.Fatalf("condition không lọc: %v", it)
		}
	}
	// khoảng giá không có tin nào
	if _, none := e.do("GET", "/api/v1/listings?price_min=900000000", "", nil); len(none["items"].([]any)) != 0 {
		t.Fatalf("khoảng giá rỗng vẫn có tin: %v", none)
	}

	req := httptest.NewRequest("OPTIONS", "/api/v1/me", nil)
	req.Header.Set("Origin", "http://localhost:3001")
	req.Header.Set("Access-Control-Request-Method", "PATCH")
	w := httptest.NewRecorder()
	e.h.ServeHTTP(w, req)
	if m := w.Header().Get("Access-Control-Allow-Methods"); !strings.Contains(m, "PATCH") {
		t.Fatalf("CORS thiếu PATCH: %q", m)
	}
}

// E2, E7: khóa tài khoản cần lý do (ghi vào nhật ký); Admin thêm, sửa, xóa danh mục; danh mục còn tin thì không xóa được.
func TestAdminLockReasonAndCategories(t *testing.T) {
	e := newEnv(t)
	admin := e.login("admin@masm.vn", "Admin@12345")
	buyerID := e.userID("buyer@masm.vn")

	if c, _ := e.do("POST", "/api/v1/admin/users/"+buyerID+"/lock", admin, nil); c != 422 {
		t.Fatalf("khóa không lý do = %d, muốn 422", c)
	}
	if c, _ := e.do("POST", "/api/v1/admin/users/"+buyerID+"/lock", admin, map[string]any{"reason": "abc"}); c != 422 {
		t.Fatalf("lý do quá ngắn = %d, muốn 422", c)
	}
	if c, r := e.do("POST", "/api/v1/admin/users/"+buyerID+"/lock", admin, map[string]any{"reason": "Lừa đảo người mua khác"}); c != 200 || r["status"] != "locked" {
		t.Fatalf("khóa = %d %v", c, r)
	}
	if c, r := e.do("POST", "/api/v1/admin/users/"+buyerID+"/unlock", admin, nil); c != 200 || r["status"] != "active" {
		t.Fatalf("mở khóa không cần lý do = %d %v", c, r)
	}
	_, logs := e.do("GET", "/api/v1/admin/audit-logs", admin, nil)
	found := false
	for _, it := range logs["items"].([]any) {
		m := it.(map[string]any)
		if m["action"] == "user.locked" && strings.Contains(m["target"].(string), "Lừa đảo") {
			found = true
		}
	}
	if !found {
		t.Fatalf("nhật ký thiếu lý do khóa: %v", logs)
	}

	// danh mục
	if c, _ := e.do("POST", "/api/v1/admin/categories", e.login("buyer@masm.vn", "Demo@12345"), map[string]any{"value": "do-choi", "label": "Đồ chơi"}); c != 403 {
		t.Fatalf("người mua tạo danh mục = %d, muốn 403", c)
	}
	if c, _ := e.do("POST", "/api/v1/admin/categories", admin, map[string]any{"value": "Do Choi", "label": "Đồ chơi"}); c != 422 {
		t.Fatalf("mã sai định dạng = %d, muốn 422", c)
	}
	if c, _ := e.do("POST", "/api/v1/admin/categories", admin, map[string]any{"value": "do-choi", "label": "Đồ chơi", "icon": "puzzle"}); c != 201 {
		t.Fatalf("tạo danh mục = %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/admin/categories", admin, map[string]any{"value": "do-choi", "label": "Trùng"}); c != 409 {
		t.Fatalf("trùng mã = %d, muốn 409", c)
	}
	if c, r := e.do("PUT", "/api/v1/admin/categories/do-choi", admin, map[string]any{"label": "Đồ chơi trẻ em", "icon": "puzzle"}); c != 200 || r["label"] != "Đồ chơi trẻ em" {
		t.Fatalf("sửa danh mục = %d %v", c, r)
	}
	if c, _ := e.do("PUT", "/api/v1/admin/categories/khong-co", admin, map[string]any{"label": "Không có"}); c != 404 {
		t.Fatalf("sửa danh mục không tồn tại = %d, muốn 404", c)
	}
	// danh mục "dien-tu" còn tin mẫu: không xóa được; "khac" được bảo vệ
	if c, _ := e.do("DELETE", "/api/v1/admin/categories/dien-tu", admin, nil); c != 409 {
		t.Fatalf("xóa danh mục còn tin = %d, muốn 409", c)
	}
	if c, _ := e.do("DELETE", "/api/v1/admin/categories/khac", admin, nil); c != 409 {
		t.Fatalf("xóa danh mục mặc định = %d, muốn 409", c)
	}
	if c, _ := e.do("DELETE", "/api/v1/admin/categories/do-choi", admin, nil); c != 204 {
		t.Fatalf("xóa danh mục trống = %d, muốn 204", c)
	}
	if c, _ := e.do("DELETE", "/api/v1/admin/categories/do-choi", admin, nil); c != 404 {
		t.Fatalf("xóa lần hai = %d, muốn 404", c)
	}
}

// indexRec ghi lại các tin được gửi sang AI Service để sinh embedding (B10).
type indexRec struct {
	ai.Stub
	docs chan ai.ListingDoc
}

func (r indexRec) IndexListing(_ context.Context, d ai.ListingDoc) error {
	r.docs <- d
	return nil
}

func TestListingPublishAndEditTriggerEmbedding(t *testing.T) {
	rec := indexRec{docs: make(chan ai.ListingDoc, 4)}
	e := newEnvWith(t, rec)
	seller := e.login("seller@masm.vn", "Demo@12345")
	want := func(title string) ai.ListingDoc {
		select {
		case d := <-rec.docs:
			if d.Title != title {
				t.Fatalf("title = %q, muốn %q", d.Title, title)
			}
			return d
		case <-time.After(2 * time.Second):
			t.Fatalf("AI Service không được gọi cho %q", title)
			return ai.ListingDoc{}
		}
	}
	c, l := e.do("POST", "/api/v1/listings", seller, map[string]any{"title": "Bàn học gỗ sồi", "description": "Còn mới", "price": 500000, "condition": "Tốt", "category": "nha", "confirmed": true})
	if c != 201 {
		t.Fatalf("đăng tin: %d %v", c, l)
	}
	id := l["id"].(string)
	if d := want("Bàn học gỗ sồi"); d.ListingID != id || d.Category != "nha" {
		t.Fatalf("doc = %+v", d)
	}
	// Chỉ sửa giá thì không cần sinh lại embedding.
	e.do("PATCH", "/api/v1/listings/"+id, seller, map[string]any{"price": 450000})
	select {
	case d := <-rec.docs:
		t.Fatalf("đổi giá không được gọi lại AI Service: %+v", d)
	case <-time.After(150 * time.Millisecond):
	}
	// Sửa tiêu đề thì sinh lại.
	e.do("PATCH", "/api/v1/listings/"+id, seller, map[string]any{"title": "Bàn học gỗ sồi 1m2"})
	want("Bàn học gỗ sồi 1m2")
}

func TestAdminAIQualityComparesSuggestionWithListingAndSale(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	admin := e.login(e.cfg.AdminEmail, e.cfg.AdminPassword)
	_, r := e.do("POST", "/api/v1/ai/jobs", seller, map[string]any{"image_keys": []string{"uploads/" + e.userID("seller@masm.vn") + "/k1.jpg"}, "hint": "Xe đạp"})
	jobID := r["job_id"].(string)
	for i := 0; i < 200; i++ {
		if _, j := e.do("GET", "/api/v1/ai/jobs/"+jobID, seller, nil); j["status"] == "SUCCEEDED" {
			break
		}
		time.Sleep(10 * time.Millisecond)
	}
	// AI giả lập đề xuất tối ưu 1.450.000, nhanh 1.300.000, tin cậy 82; người bán đăng 1.400.000.
	_, l := e.do("POST", "/api/v1/listings", seller, map[string]any{"title": "Xe đạp thử chất lượng", "description": "Tốt", "price": 1400000, "condition": "Tốt", "category": "xe", "confirmed": true, "ai_generated": true, "job_id": jobID})
	id := l["id"].(string)
	_, q := e.do("GET", "/api/v1/admin/ai-quality", admin, nil)
	if q["ai_listings"].(float64) != 1 || q["sold"].(float64) != 0 || q["accuracy"].(map[string]any)["n"].(float64) != 0 {
		t.Fatalf("trước khi bán: %v", q)
	}
	if a := q["adoption"].(map[string]any); a["n"].(float64) != 1 || a["mape"].(float64) < 0.034 || a["mape"].(float64) > 0.035 || q["adoption_within_5"].(float64) != 1 {
		t.Fatalf("mức chấp nhận: %v", q)
	}
	e.do("POST", "/api/v1/cart/items", buyer, map[string]any{"listing_id": id})
	if c, r := e.doKey("POST", "/api/v1/cart/checkout", buyer, "q-1", rcv); c != 201 && c != 200 {
		t.Fatalf("checkout: %d %v", c, r)
	}
	_, q = e.do("GET", "/api/v1/admin/ai-quality", admin, nil)
	acc := q["accuracy"].(map[string]any)
	if q["sold"].(float64) != 1 || acc["n"].(float64) != 1 || acc["bias"].(float64) <= 0 || acc["within_10"].(float64) != 1 {
		t.Fatalf("sau khi bán (AI 1.450.000 so với bán 1.400.000, AI cao hơn nên bias dương): %v", q)
	}
	if cal := q["calibration"].([]any); cal[2].(map[string]any)["stats"].(map[string]any)["n"].(float64) != 1 {
		t.Fatalf("tin cậy 82 phải rơi vào nhóm 70 trở lên: %v", cal)
	}
	if c, _ := e.do("GET", "/api/v1/admin/ai-quality", seller, nil); c != 403 {
		t.Fatalf("người bán xem chất lượng AI: %d", c)
	}
}

func TestAdminAIQualityCSVExport(t *testing.T) {
	e := newEnv(t)
	admin := e.login(e.cfg.AdminEmail, e.cfg.AdminPassword)
	req := httptest.NewRequest("GET", "/api/v1/admin/ai-quality?format=csv", nil)
	req.Header.Set("Authorization", "Bearer "+admin)
	w := httptest.NewRecorder()
	e.h.ServeHTTP(w, req)
	if w.Code != 200 || !strings.HasPrefix(w.Body.String(), "id,category,condition,ai_quick,ai_optimal,ai_confidence,listing_price,actual_price") {
		t.Fatalf("csv: %d %q", w.Code, w.Body.String())
	}
}
