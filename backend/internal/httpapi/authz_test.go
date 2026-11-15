package httpapi

import (
	"net/http"
	"regexp"
	"sort"
	"strings"
	"testing"
	"time"

	"masm/backend/internal/store"
)

// Kiểm thử phân quyền tự động (QA-SE2, QA-SE3, C19, H5).
//
// Phần 1 (ma trận): MỌI route của Router phải có một dòng trong bảng `routeAccess` bên dưới. Thêm endpoint mà quên khai báo
// thì test thất bại, nên không có endpoint nào lọt khỏi kiểm tra. Với mỗi route kiểm tra: chưa đăng nhập bị 401; sai vai trò bị 403.
// Phần 2 (quyền sở hữu): người dùng khác (cùng vai trò) không đọc hay sửa được tài nguyên của người khác.

type access string

const (
	pub    access = "public"   // không cần đăng nhập
	anyone access = "auth"     // mọi người dùng đã đăng nhập
	seller access = "seller"   // người bán hoặc admin
	admin  access = "admin"    // chỉ admin
)

// routeAccess là mức truy cập mong đợi của từng route. Khi sửa server.go phải sửa bảng này.
var routeAccess = map[string]access{
	"POST /api/v1/auth/register":        pub,
	"POST /api/v1/auth/login":           pub,
	"POST /api/v1/auth/refresh":         pub,
	"POST /api/v1/auth/logout":          pub,
	"POST /api/v1/auth/forgot-password": pub,
	"POST /api/v1/auth/reset-password":  pub,
	"GET /api/v1/categories":            pub,
	"GET /api/v1/legal/versions":        pub,
	"GET /api/v1/users/:id/profile":     pub,
	"GET /api/v1/listings":              pub,
	"GET /api/v1/listings/:id":          pub,
	"GET /api/v1/listings/:id/similar":  pub,

	"GET /api/v1/me":                          anyone,
	"PATCH /api/v1/me":                        anyone,
	"GET /api/v1/me/export":                   anyone,
	"DELETE /api/v1/me":                       anyone,
	"POST /api/v1/uploads/presign":            anyone,
	"POST /api/v1/uploads/complete":           anyone,
	"POST /api/v1/me/terms-consent":           anyone,
	"POST /api/v1/auth/change-password":       anyone,
	"GET /api/v1/notifications":               anyone,
	"GET /api/v1/notifications/stream":        anyone,
	"POST /api/v1/notifications/read-all":     anyone,
	"POST /api/v1/notifications/:id/read":     anyone,
	"PUT /api/v1/me/devices":                  anyone,
	"DELETE /api/v1/me/devices":               anyone,
	"POST /api/v1/reports":                    anyone,
	"GET /api/v1/cart":                        anyone,
	"POST /api/v1/cart/items":                 anyone,
	"DELETE /api/v1/cart/items/:listing_id":   anyone,
	"POST /api/v1/cart/checkout":              anyone,
	"GET /api/v1/orders":                      anyone,
	"GET /api/v1/orders/:id":                  anyone,
	"POST /api/v1/orders/:id/confirm-received": anyone,
	"POST /api/v1/orders/:id/review":          anyone,
	"GET /api/v1/orders/:id/review":           anyone,
	"POST /api/v1/conversations":              anyone,
	"GET /api/v1/conversations":               anyone,
	"GET /api/v1/conversations/:id/messages":  anyone,
	"POST /api/v1/conversations/:id/messages": anyone,
	"GET /api/v1/favorites":                   anyone,
	"PUT /api/v1/favorites/:listing_id":       anyone,
	"DELETE /api/v1/favorites/:listing_id":    anyone,

	"POST /api/v1/listings":                  seller,
	"GET /api/v1/me/listings":                seller,
	"GET /api/v1/drafts":                     seller,
	"POST /api/v1/drafts":                    seller,
	"GET /api/v1/drafts/:id":                 seller,
	"PUT /api/v1/drafts/:id":                 seller,
	"DELETE /api/v1/drafts/:id":              seller,
	"PATCH /api/v1/listings/:id":             seller,
	"POST /api/v1/listings/:id/hide":         seller,
	"POST /api/v1/listings/:id/unhide":       seller,
	"DELETE /api/v1/listings/:id":            seller,
	"GET /api/v1/listings/:id/history":       seller,
	"GET /api/v1/listings/:id/suggestions":   seller,
	"POST /api/v1/ai/jobs":                   seller,
	"POST /api/v1/ai/regenerate":             seller,
	"GET /api/v1/ai/jobs/:id":                seller,
	"GET /api/v1/me/ai-quota":                seller,
	"POST /api/v1/orders/:id/ship":           seller,

	"GET /api/v1/admin/stats":                admin,
	"GET /api/v1/admin/users":                admin,
	"POST /api/v1/admin/users/:id/lock":      admin,
	"POST /api/v1/admin/users/:id/unlock":    admin,
	"POST /api/v1/admin/categories":           admin,
	"GET /api/v1/admin/reviews":              admin,
	"PUT /api/v1/admin/categories/:value":    admin,
	"DELETE /api/v1/admin/categories/:value": admin,
	"GET /api/v1/admin/listings":             admin,
	"POST /api/v1/admin/listings/:id/takedown": admin,
	"POST /api/v1/admin/listings/:id/restore": admin,
	"GET /api/v1/admin/reports":              admin,
	"POST /api/v1/admin/reports/:id/resolve": admin,
	"GET /api/v1/admin/orders":               admin,
	"POST /api/v1/admin/reviews/:id/hide":    admin,
	"POST /api/v1/admin/reviews/:id/unhide":  admin,
	"GET /api/v1/admin/audit-logs":           admin,
	"GET /api/v1/admin/ai-stats":             admin,
	"GET /api/v1/admin/ai-quality":           admin,
	"GET /api/v1/admin/listings/:id/ai":      admin,
	"GET /api/v1/admin/ai-quota":             admin,
	"PUT /api/v1/admin/ai-quota":             admin,
	"DELETE /api/v1/admin/ai-quota/:user_id": admin,
}

var paramRe = regexp.MustCompile(`:[a-z_]+`)

func (e *env) raw(method, path, token string) int {
	req, _ := http.NewRequest(method, path, strings.NewReader("{}"))
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	w := &statusRecorder{header: http.Header{}}
	e.h.ServeHTTP(w, req)
	return w.code
}

type statusRecorder struct {
	header http.Header
	code   int
}

func (w *statusRecorder) Header() http.Header         { return w.header }
func (w *statusRecorder) Write(b []byte) (int, error) { if w.code == 0 { w.code = 200 }; return len(b), nil }
func (w *statusRecorder) WriteHeader(c int)           { if w.code == 0 { w.code = c } }
func (w *statusRecorder) Flush()                      {}

func (e *env) newUser(name, email, role string) string {
	e.do("POST", "/api/v1/auth/register", "", map[string]any{"age_confirmed": true, "name": name, "email": email, "password": "12345678", "role": role, "terms_version": store.CurrentTermsVersion})
	return e.login(email, "12345678")
}

func TestEveryRouteHasAnAuthorizationExpectation(t *testing.T) {
	e := newEnv(t)
	var missing, stale []string
	seen := map[string]bool{}
	for _, r := range e.srv.Router().Routes() {
		if !strings.HasPrefix(r.Path, "/api/v1/") {
			continue // /healthz và /metrics là hạ tầng
		}
		k := r.Method + " " + r.Path
		seen[k] = true
		if _, ok := routeAccess[k]; !ok {
			missing = append(missing, k)
		}
	}
	for k := range routeAccess {
		if !seen[k] {
			stale = append(stale, k)
		}
	}
	sort.Strings(missing)
	sort.Strings(stale)
	if len(missing) > 0 {
		t.Fatalf("route chưa khai báo mức truy cập trong routeAccess (QA-SE2):\n  %s", strings.Join(missing, "\n  "))
	}
	if len(stale) > 0 {
		t.Fatalf("routeAccess còn dòng cho route không tồn tại:\n  %s", strings.Join(stale, "\n  "))
	}
}

func TestAuthorizationMatrix(t *testing.T) {
	e := newEnv(t)
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	sellerTok := e.login("seller@masm.vn", "Demo@12345")

	for _, r := range e.srv.Router().Routes() {
		if !strings.HasPrefix(r.Path, "/api/v1/") {
			continue
		}
		acc, ok := routeAccess[r.Method+" "+r.Path]
		if !ok {
			continue // đã báo ở test trên
		}
		path := paramRe.ReplaceAllString(r.Path, "x")
		name := r.Method + " " + r.Path
		t.Run(name, func(t *testing.T) {
			if acc != pub {
				if c := e.raw(r.Method, path, ""); c != 401 {
					t.Errorf("chưa đăng nhập: %d, muốn 401", c)
				}
				if c := e.raw(r.Method, path, "token-sai"); c != 401 {
					t.Errorf("token sai: %d, muốn 401", c)
				}
			} else if c := e.raw(r.Method, path, ""); c == 403 || (c == 401 && !strings.Contains(r.Path, "/auth/")) {
				// route công khai không đòi token; riêng /auth/* có thể trả 401 vì sai thông tin đăng nhập hoặc refresh token
				t.Errorf("route công khai trả %d", c)
			}
			switch acc {
			case seller:
				if c := e.raw(r.Method, path, buyer); c != 403 {
					t.Errorf("người mua vào route người bán: %d, muốn 403", c)
				}
			case admin:
				for who, tok := range map[string]string{"người mua": buyer, "người bán": sellerTok} {
					if c := e.raw(r.Method, path, tok); c != 403 {
						t.Errorf("%s vào route admin: %d, muốn 403", who, c)
					}
				}
			}
		})
	}
}

// ---------------------------------------------------------------- quyền sở hữu

func TestOwnershipOtherUsersCannotTouchMyResources(t *testing.T) {
	e := newEnv(t)
	sellerA := e.login("seller@masm.vn", "Demo@12345")
	buyerA := e.login("buyer@masm.vn", "Demo@12345")
	otherSeller := e.newUser("Người bán lạ", "intruder-seller@masm.vn", "seller")
	otherBuyer := e.newUser("Người mua lạ", "intruder-buyer@masm.vn", "buyer")
	sid := e.userID("seller@masm.vn")

	// Tài nguyên của A: tin, bản nháp, job AI, đơn đã giao, hội thoại, thông báo, đánh giá.
	_, l := e.do("POST", "/api/v1/listings", sellerA, map[string]any{"title": "Tin của người bán A", "description": "x", "price": 700000, "condition": "Tốt", "category": "xe", "confirmed": true})
	listing := l["id"].(string)
	_, d := e.do("POST", "/api/v1/drafts", sellerA, map[string]any{"form": map[string]any{"title": "nháp"}})
	draft := d["id"].(string)
	_, j := e.do("POST", "/api/v1/ai/jobs", sellerA, map[string]any{"image_keys": []string{"uploads/" + sid + "/k.jpg"}})
	job := j["job_id"].(string)

	e.do("POST", "/api/v1/cart/items", buyerA, map[string]any{"listing_id": listing})
	if c, r := e.doKey("POST", "/api/v1/cart/checkout", buyerA, "own-1", rcv); c != 201 && c != 200 {
		t.Fatalf("checkout: %d %v", c, r)
	}
	_, os := e.do("GET", "/api/v1/orders", buyerA, nil)
	order := os["items"].([]any)[0].(map[string]any)["id"].(string)
	e.do("POST", "/api/v1/orders/"+order+"/ship", sellerA, nil)
	e.do("POST", "/api/v1/orders/"+order+"/confirm-received", buyerA, nil)
	e.do("POST", "/api/v1/orders/"+order+"/review", buyerA, map[string]any{"rating": 5})

	_, cv := e.do("POST", "/api/v1/conversations", buyerA, map[string]any{"listing_id": e.firstListing("")})
	conv := cv["id"].(string)
	e.do("POST", "/api/v1/conversations/"+conv+"/messages", buyerA, map[string]any{"body": "Xin chào"})
	_, ns := e.do("GET", "/api/v1/notifications", sellerA, nil)
	notif := ns["items"].([]any)[0].(map[string]any)["id"].(string)

	type probe struct {
		method, path string
		body         any
	}
	cases := []struct {
		who   string
		tok   string
		p     probe
		wants []int
	}{
		// Tin của người bán A
		{"người bán lạ sửa tin", otherSeller, probe{"PATCH", "/api/v1/listings/" + listing, map[string]any{"price": 1}}, []int{404}},
		{"người bán lạ ẩn tin", otherSeller, probe{"POST", "/api/v1/listings/" + listing + "/hide", nil}, []int{404}},
		{"người bán lạ gỡ tin", otherSeller, probe{"DELETE", "/api/v1/listings/" + listing, nil}, []int{404}},
		{"người bán lạ xem lịch sử tin", otherSeller, probe{"GET", "/api/v1/listings/" + listing + "/history", nil}, []int{404}},
		{"người bán lạ xem gợi ý AI của tin", otherSeller, probe{"GET", "/api/v1/listings/" + listing + "/suggestions", nil}, []int{404}},
		// Bản nháp và job AI
		{"người bán lạ đọc nháp", otherSeller, probe{"GET", "/api/v1/drafts/" + draft, nil}, []int{404}},
		{"người bán lạ ghi đè nháp", otherSeller, probe{"PUT", "/api/v1/drafts/" + draft, map[string]any{"form": map[string]any{}}}, []int{404}},
		{"người bán lạ đọc job AI", otherSeller, probe{"GET", "/api/v1/ai/jobs/" + job, nil}, []int{404}},
		// Đơn hàng
		{"người mua lạ xem đơn", otherBuyer, probe{"GET", "/api/v1/orders/" + order, nil}, []int{404}},
		{"người bán lạ xem đơn", otherSeller, probe{"GET", "/api/v1/orders/" + order, nil}, []int{404}},
		{"người bán lạ giao đơn", otherSeller, probe{"POST", "/api/v1/orders/" + order + "/ship", nil}, []int{404}},
		{"người mua lạ xác nhận nhận hàng", otherBuyer, probe{"POST", "/api/v1/orders/" + order + "/confirm-received", nil}, []int{404}},
		{"người mua lạ đánh giá đơn", otherBuyer, probe{"POST", "/api/v1/orders/" + order + "/review", map[string]any{"rating": 1}}, []int{404}},
		{"người mua lạ đọc đánh giá của đơn", otherBuyer, probe{"GET", "/api/v1/orders/" + order + "/review", nil}, []int{404}},
		// Hội thoại và thông báo
		{"người lạ đọc hội thoại", otherBuyer, probe{"GET", "/api/v1/conversations/" + conv + "/messages", nil}, []int{403}},
		{"người lạ gửi tin vào hội thoại", otherBuyer, probe{"POST", "/api/v1/conversations/" + conv + "/messages", map[string]any{"body": "chen ngang"}}, []int{403}},
		{"người lạ đánh dấu đã đọc thông báo", otherBuyer, probe{"POST", "/api/v1/notifications/" + notif + "/read", nil}, []int{404}},
		// Chính chủ vẫn dùng được (đảm bảo test không đúng chỉ vì route hỏng)
		{"chủ tin xem lịch sử tin", sellerA, probe{"GET", "/api/v1/listings/" + listing + "/history", nil}, []int{200}},
		{"chủ nháp đọc nháp", sellerA, probe{"GET", "/api/v1/drafts/" + draft, nil}, []int{200}},
		{"người mua của đơn xem đơn", buyerA, probe{"GET", "/api/v1/orders/" + order, nil}, []int{200}},
		{"người bán của đơn xem đơn", sellerA, probe{"GET", "/api/v1/orders/" + order, nil}, []int{200}},
		{"người mua trong hội thoại đọc", buyerA, probe{"GET", "/api/v1/conversations/" + conv + "/messages", nil}, []int{200}},
	}
	for _, tc := range cases {
		c, r := e.do(tc.p.method, tc.p.path, tc.tok, tc.p.body)
		ok := false
		for _, w := range tc.wants {
			ok = ok || c == w
		}
		if !ok {
			t.Errorf("%s: %s %s trả %d (%v), muốn %v", tc.who, tc.p.method, tc.p.path, c, r["error"], tc.wants)
		}
	}

	// Dữ liệu của A không bị thay đổi bởi các lần thử trên.
	_, after := e.do("GET", "/api/v1/listings/"+listing, "", nil)
	if after["status"] != "sold" || after["price"].(float64) != 700000 {
		t.Fatalf("tin của A bị đổi: %v", after)
	}
	// Danh sách chỉ chứa của chính mình.
	for _, lst := range []string{"/api/v1/orders", "/api/v1/conversations", "/api/v1/favorites", "/api/v1/notifications"} {
		_, r := e.do("GET", lst, otherBuyer, nil)
		if items, _ := r["items"].([]any); len(items) != 0 {
			t.Errorf("người lạ thấy dữ liệu của người khác ở %s: %v", lst, items)
		}
	}
	_, ml := e.do("GET", "/api/v1/me/listings", otherSeller, nil)
	if items, _ := ml["items"].([]any); len(items) != 0 {
		t.Errorf("người bán lạ thấy tin của người khác ở /me/listings: %v", items)
	}
}

// QA-SE3: giá luôn lấy từ máy chủ; client không thể sửa giá, số tiền hay người mua trong yêu cầu thanh toán.
func TestCheckoutIgnoresClientSuppliedPrice(t *testing.T) {
	e := newEnv(t)
	sellerA := e.login("seller@masm.vn", "Demo@12345")
	buyer := e.newUser("Người mua", "price-tamper@masm.vn", "buyer")
	_, l := e.do("POST", "/api/v1/listings", sellerA, map[string]any{"title": "Tin kiểm tra giá", "description": "x", "price": 800000, "condition": "Tốt", "category": "xe", "confirmed": true})
	id := l["id"].(string)
	e.do("POST", "/api/v1/cart/items", buyer, map[string]any{"listing_id": id, "price": 1, "amount": 1})
	body := map[string]any{"receiver_name": "Trâm", "phone": "0912345678", "address": "Q.3", "price": 1, "amount": 1, "total": 1, "buyer_id": "u_khac", "status": "delivered"}
	c, r := e.doKey("POST", "/api/v1/cart/checkout", buyer, "tamper-1", body)
	if c != 201 && c != 200 {
		t.Fatalf("checkout: %d %v", c, r)
	}
	o := r["orders"].([]any)[0].(map[string]any)
	if o["amount"].(float64) != 800000 || o["status"] != "paid" || o["buyer_id"] == "u_khac" {
		t.Fatalf("đơn bị client chi phối: %v", o)
	}
}

// Người dùng bị khóa không dùng được API dù còn token (QA-SE1/SE2).
func TestLockedAccountTokenIsRejected(t *testing.T) {
	e := newEnv(t)
	adminTok := e.login(e.cfg.AdminEmail, e.cfg.AdminPassword)
	buyer := e.newUser("Sắp bị khóa", "to-lock@masm.vn", "buyer")
	if c, _ := e.do("GET", "/api/v1/me", buyer, nil); c != 200 {
		t.Fatalf("trước khi khóa: %d", c)
	}
	e.do("POST", "/api/v1/admin/users/"+e.userID("to-lock@masm.vn")+"/lock", adminTok, map[string]any{"reason": "Vi phạm điều khoản"})
	deadline := time.Now().Add(time.Second)
	for time.Now().Before(deadline) {
		if c, _ := e.do("GET", "/api/v1/me", buyer, nil); c == 403 || c == 401 {
			return
		}
		time.Sleep(20 * time.Millisecond)
	}
	t.Fatal("tài khoản đã khóa vẫn dùng được token cũ")
}
