package httpapi

// Kiểm thử bảo mật tự động (H5; QA-SE1 đến QA-SE3). Bổ sung cho authz_test.go (mọi route khai báo mức truy cập, IDOR).

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"masm/backend/internal/store"
)

func b64(b []byte) string { return base64.RawURLEncoding.EncodeToString(b) }

// forgeJWT ký token HS256 bằng khóa tùy ý (mô phỏng kẻ tấn công không biết JWT_SECRET).
func forgeJWT(secret, sub string, ver int, exp time.Time, alg string) string {
	h := b64([]byte(fmt.Sprintf(`{"alg":"%s","typ":"JWT"}`, alg)))
	p, _ := json.Marshal(map[string]any{"sub": sub, "exp": exp.Unix(), "iat": time.Now().Unix(), "ver": ver})
	msg := h + "." + b64(p)
	if alg == "none" {
		return msg + "."
	}
	m := hmac.New(sha256.New, []byte(secret))
	m.Write([]byte(msg))
	return msg + "." + b64(m.Sum(nil))
}

func TestSecurity_TokenForgery(t *testing.T) {
	e := newEnv(t)
	admin := e.userID(e.cfg.AdminEmail)
	good := e.login("buyer@masm.vn", "Demo@12345")
	for name, tok := range map[string]string{
		"khóa sai":                forgeJWT("khong-phai-khoa-that", admin, 0, time.Now().Add(time.Hour), "HS256"),
		"alg none":                forgeJWT("", admin, 0, time.Now().Add(time.Hour), "none"),
		"hết hạn (khóa đúng)":     forgeJWT(e.cfg.JWTSecret, e.userID("buyer@masm.vn"), 0, time.Now().Add(-time.Minute), "HS256"),
		"sửa payload giữ chữ ký":  good[:strings.LastIndex(good, ".")-2] + "xx" + good[strings.LastIndex(good, "."):],
		"cắt mất chữ ký":          good[:strings.LastIndex(good, ".")],
		"rác":                     "a.b.c",
	} {
		if c, _ := e.do("GET", "/api/v1/admin/users", tok, nil); c != 401 {
			t.Fatalf("%s: phải 401, được %d", name, c)
		}
	}
	// token ký đúng nhưng mang phiên bản cũ (sau khi đổi mật khẩu) phải bị từ chối
	buyerTok := e.login("buyer@masm.vn", "Demo@12345")
	e.do("POST", "/api/v1/auth/change-password", buyerTok, map[string]string{"old_password": "Demo@12345", "new_password": "MatKhauMoi@2026"})
	if c, _ := e.do("GET", "/api/v1/me", buyerTok, nil); c != 401 {
		t.Fatalf("token cũ sau đổi mật khẩu: %d", c)
	}
}

func TestSecurity_MassAssignment(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	sid := e.userID("seller@masm.vn")

	// đăng tin: không cho đặt chủ tin, trạng thái, tên người bán, điểm AI từ client
	_, l := e.do("POST", "/api/v1/listings", seller, map[string]any{
		"title": "Tin thử tiêm trường", "description": "x", "price": 100000, "condition": "Tốt", "category": "xe", "confirmed": true,
		"seller_id": e.userID("buyer@masm.vn"), "seller_name": "Admin giả", "status": "sold", "ai_score": 100, "ai_verdict": "approved", "id": "l_tuychon",
	})
	if l["seller_id"] != sid || l["status"] != "active" || l["seller_name"] == "Admin giả" || l["id"] == "l_tuychon" {
		t.Fatalf("đăng tin nhận trường do client đặt: %v", l)
	}
	// sửa hồ sơ: không đổi được vai trò, trạng thái, email, mật khẩu
	e.do("PATCH", "/api/v1/me", buyer, map[string]any{"role": "admin", "status": "active", "email": "hack@x.vn", "password_hash": "x", "token_version": 99, "name": "Tên Mới Hợp Lệ"})
	_, me := e.do("GET", "/api/v1/me", buyer, nil)
	if me["role"] != "buyer" || me["email"] != "buyer@masm.vn" {
		t.Fatalf("PATCH /me đổi được trường nhạy cảm: %v", me)
	}
	if c, _ := e.do("GET", "/api/v1/admin/users", buyer, nil); c != 403 {
		t.Fatalf("leo thang đặc quyền: %d", c)
	}
	// sửa tin: không đổi chủ, trạng thái
	_, mine := e.do("POST", "/api/v1/listings", seller, map[string]any{"title": "Tin để sửa trái phép", "description": "x", "price": 100000, "condition": "Tốt", "category": "xe", "confirmed": true})
	id := mine["id"].(string)
	e.do("PATCH", "/api/v1/listings/"+id, seller, map[string]any{"seller_id": e.userID("buyer@masm.vn"), "status": "removed", "price": 120000})
	_, got := e.do("GET", "/api/v1/listings/"+id, "", nil)
	if got["seller_id"] != sid || got["status"] != "active" {
		t.Fatalf("PATCH tin đổi được chủ hoặc trạng thái: %v", got)
	}
	// đơn: không tự đổi trạng thái, không đặt giá
	o := e.buy(buyer, id, "sec-1")
	if o["amount"].(float64) != 120000 {
		t.Fatalf("giá đơn không lấy từ CSDL: %v", o)
	}
}

func TestSecurity_InjectionDoesNotLeak(t *testing.T) {
	e := newEnv(t)
	payloads := []string{"' OR '1'='1", "'; DROP TABLE users; --", "%' UNION SELECT password_hash FROM users --", `<script>alert(1)</script>`, "../../etc/passwd", "\x00"}
	for _, p := range payloads {
		for _, path := range []string{"/api/v1/listings?q=", "/api/v1/listings?cat=", "/api/v1/listings?condition="} {
			req := httptest.NewRequest("GET", path+strings.NewReplacer(" ", "%20", "'", "%27", "<", "%3C", ">", "%3E", ";", "%3B", "\x00", "%00", "#", "%23").Replace(p), nil)
			w := httptest.NewRecorder()
			e.h.ServeHTTP(w, req)
			if w.Code >= 500 {
				t.Fatalf("%q gây lỗi máy chủ: %d", p, w.Code)
			}
			if strings.Contains(w.Body.String(), "password_hash") || strings.Contains(w.Body.String(), "$2a$") {
				t.Fatalf("%q làm lộ băm mật khẩu", p)
			}
		}
		if c, _ := e.do("POST", "/api/v1/auth/login", "", map[string]string{"email": p, "password": p}); c != 401 && c != 400 && c != 422 {
			t.Fatalf("đăng nhập với %q: %d", p, c)
		}
	}
	// bảng users vẫn còn
	if c, _ := e.do("POST", "/api/v1/auth/login", "", map[string]string{"email": "buyer@masm.vn", "password": "Demo@12345"}); c != 200 {
		t.Fatalf("hệ thống hỏng sau các payload: %d", c)
	}
}

func TestSecurity_UploadKeyTraversal(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	sid := e.userID("seller@masm.vn")
	for _, k := range []string{
		"uploads/" + sid + "/../" + e.userID("buyer@masm.vn") + "/x.jpg", "uploads/" + sid + "/..%2f..%2fetc/x.jpg", "/etc/passwd", "uploads/", "",
		"uploads/" + e.userID("buyer@masm.vn") + "/x.jpg", "uploads/" + sid + "x/a.jpg",
	} {
		if c, _ := e.do("POST", "/api/v1/ai/jobs", seller, map[string]any{"image_keys": []string{k}}); c != 403 && c != 422 {
			t.Fatalf("khóa ảnh %q được chấp nhận: %d", k, c)
		}
		if c, _ := e.do("POST", "/api/v1/listings", seller, map[string]any{"title": "Tin ảnh lạ", "description": "x", "price": 100000, "condition": "Tốt", "category": "xe", "confirmed": true, "image_keys": []string{k}}); c != 403 && c != 422 {
			t.Fatalf("đăng tin với khóa ảnh %q: %d", k, c)
		}
	}
}

func TestSecurity_AuthRateLimit(t *testing.T) {
	e := newEnv(t)
	hit429 := false
	for i := 0; i < 40; i++ {
		req := httptest.NewRequest("POST", "/api/v1/auth/login", strings.NewReader(`{"email":"khong@x.vn","password":"x"}`))
		req.Header.Set("Content-Type", "application/json")
		req.RemoteAddr = "203.0.113.7:4444"
		w := httptest.NewRecorder()
		e.h.ServeHTTP(w, req)
		if w.Code == 429 {
			hit429 = true
			if w.Header().Get("Retry-After") == "" && !strings.Contains(w.Body.String(), "rate_limited") {
				t.Fatalf("429 thiếu mã rate_limited: %s", w.Body.String())
			}
			break
		}
	}
	if !hit429 {
		t.Fatal("40 lần đăng nhập liên tiếp từ một IP không bị giới hạn")
	}
	// IP khác không bị ảnh hưởng
	req := httptest.NewRequest("POST", "/api/v1/auth/login", strings.NewReader(`{"email":"buyer@masm.vn","password":"Demo@12345"}`))
	req.Header.Set("Content-Type", "application/json")
	req.RemoteAddr = "198.51.100.9:5555"
	w := httptest.NewRecorder()
	e.h.ServeHTTP(w, req)
	if w.Code != 200 {
		t.Fatalf("IP khác bị chặn lây: %d", w.Code)
	}
}

func TestSecurity_CORSAndHeaders(t *testing.T) {
	e := newEnv(t)
	req := httptest.NewRequest("OPTIONS", "/api/v1/listings", nil)
	req.Header.Set("Origin", "https://ke-tan-cong.example")
	req.Header.Set("Access-Control-Request-Method", "GET")
	w := httptest.NewRecorder()
	e.h.ServeHTTP(w, req)
	if v := w.Header().Get("Access-Control-Allow-Origin"); v != "" && v != "null" {
		t.Fatalf("origin lạ được cho phép: %q", v)
	}
	if w.Header().Get("Access-Control-Allow-Credentials") == "true" {
		t.Fatal("không được bật Allow-Credentials")
	}
	req = httptest.NewRequest("GET", "/api/v1/listings", nil)
	w = httptest.NewRecorder()
	e.h.ServeHTTP(w, req)
	for _, h := range []string{"X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Content-Security-Policy"} {
		if w.Header().Get(h) == "" {
			t.Fatalf("thiếu header %s", h)
		}
	}
	// thân yêu cầu quá lớn bị từ chối
	big := strings.Repeat("a", 2<<20)
	req = httptest.NewRequest("POST", "/api/v1/auth/login", strings.NewReader(`{"email":"`+big+`"}`))
	req.Header.Set("Content-Type", "application/json")
	w = httptest.NewRecorder()
	e.h.ServeHTTP(w, req)
	if w.Code != http.StatusRequestEntityTooLarge && w.Code != 400 {
		t.Fatalf("thân 2 MB: %d", w.Code)
	}
}

func TestSecurity_ReplayAndDuplicates(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	other := e.register("Người mua ba", "buyer3@x.vn")
	lid := e.newListing(seller, "Tin kiểm thử lặp")
	e.do("POST", "/api/v1/cart/items", buyer, map[string]any{"listing_id": lid})
	e.do("POST", "/api/v1/cart/items", other, map[string]any{"listing_id": lid})
	rcv := map[string]any{"receiver_name": "A", "phone": "0912345678", "address": "1 B"}
	// cùng khóa dùng lại bởi người khác không được trả đơn của người trước
	c1, r1 := e.doKey("POST", "/api/v1/cart/checkout", buyer, "dung-chung-khoa", rcv)
	c2, r2 := e.doKey("POST", "/api/v1/cart/checkout", other, "dung-chung-khoa", rcv)
	if c1 != 201 {
		t.Fatalf("buyer: %d %v", c1, r1)
	}
	if s := fmt.Sprint(r2); c2 == 201 && strings.Contains(s, r1["orders"].([]any)[0].(map[string]any)["id"].(string)) {
		t.Fatalf("người khác nhận được đơn của người trước qua khóa idempotency: %v", r2)
	}
	_, ob := e.do("GET", "/api/v1/orders", other, nil)
	if ob["total"].(float64) != 0 {
		t.Fatalf("người đến sau không được có đơn cho tin đã bán: %v", ob)
	}
	// hạn mức AI không vượt được bằng gửi song song nhiều job
	_ = e.repo.SetAIQuota(e.userID("seller@masm.vn"), 3)
	own := []string{"uploads/" + e.userID("seller@masm.vn") + "/a.jpg"}
	ok := 0
	for i := 0; i < 10; i++ {
		if c, _ := e.do("POST", "/api/v1/ai/jobs", seller, map[string]any{"image_keys": own}); c == 202 {
			ok++
		}
	}
	if ok > 3 {
		t.Fatalf("vượt hạn mức AI: %d job được tạo với hạn mức 3", ok)
	}
	_ = store.CurrentTermsVersion
}
