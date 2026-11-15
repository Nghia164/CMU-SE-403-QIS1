package httpapi

import (
	"testing"

	"masm/backend/internal/store"
)

func TestRegisterRequiresAgeConfirmation(t *testing.T) {
	e := newEnv(t)
	body := map[string]any{"name": "Bạn Mới", "email": "moi@x.vn", "password": "Demo@12345", "terms_version": store.CurrentTermsVersion}
	if c, r := e.do("POST", "/api/v1/auth/register", "", body); c != 422 || r["error"].(map[string]any)["code"] != "age_required" {
		t.Fatalf("thiếu xác nhận tuổi: %d %v", c, r)
	}
	body["age_confirmed"] = true
	if c, r := e.do("POST", "/api/v1/auth/register", "", body); c != 201 {
		t.Fatalf("đăng ký: %d %v", c, r)
	}
	u, _ := e.repo.UserByEmail("moi@x.vn")
	if u.AgeConfirmedAt.IsZero() {
		t.Fatal("phải lưu thời điểm xác nhận tuổi")
	}
}

func TestExportMyData(t *testing.T) {
	e := newEnv(t)
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	if c, _ := e.do("GET", "/api/v1/me/export", "", nil); c != 401 {
		t.Fatalf("chưa đăng nhập: %d", c)
	}
	c, r := e.do("GET", "/api/v1/me/export", buyer, nil)
	if c != 200 {
		t.Fatalf("export: %d %v", c, r)
	}
	p := r["profile"].(map[string]any)
	if p["email"] != "buyer@masm.vn" {
		t.Fatalf("thiếu hồ sơ: %v", p)
	}
	if _, has := p["password_hash"]; has {
		t.Fatal("không được xuất mật khẩu")
	}
	for _, k := range []string{"listings", "orders", "favorites", "notifications", "messages_sent", "reviews_written", "ai_usage_today"} {
		if _, ok := r[k]; !ok {
			t.Fatalf("thiếu mục %s", k)
		}
	}
	// người dùng chỉ xuất được dữ liệu của chính mình: không có tham số chọn người khác
	other := e.login("seller@masm.vn", "Demo@12345")
	if _, r2 := e.do("GET", "/api/v1/me/export", other, nil); r2["profile"].(map[string]any)["email"] != "seller@masm.vn" {
		t.Fatal("export phải theo người đăng nhập")
	}
}

func TestDeleteMyAccount(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	admin := e.login(e.cfg.AdminEmail, e.cfg.AdminPassword)
	sid := e.userID("seller@masm.vn")

	if c, _ := e.do("DELETE", "/api/v1/me", "", map[string]any{"password": "x"}); c != 401 {
		t.Fatalf("chưa đăng nhập: %d", c)
	}
	if c, r := e.do("DELETE", "/api/v1/me", seller, map[string]any{}); c != 422 || r["error"].(map[string]any)["code"] != "password_required" {
		t.Fatalf("thiếu mật khẩu: %d %v", c, r)
	}
	if c, _ := e.do("DELETE", "/api/v1/me", seller, map[string]any{"password": "sai-mat-khau"}); c != 401 {
		t.Fatalf("sai mật khẩu: %d", c)
	}
	if c, r := e.do("DELETE", "/api/v1/me", admin, map[string]any{"password": e.cfg.AdminPassword}); c != 403 || r["error"].(map[string]any)["code"] != "admin_cannot_delete" {
		t.Fatalf("admin không tự xóa: %d %v", c, r)
	}

	// người bán demo có tin đang bán
	c, mine := e.do("GET", "/api/v1/me/listings", seller, nil)
	if c != 200 || len(mine["items"].([]any)) == 0 {
		t.Fatalf("người bán demo phải có tin: %d %v", c, mine)
	}

	if c, _ := e.do("DELETE", "/api/v1/me", seller, map[string]any{"password": "Demo@12345"}); c != 204 {
		t.Fatalf("xóa tài khoản: %d", c)
	}
	// token cũ không còn dùng được, đăng nhập lại thất bại
	if c, _ := e.do("GET", "/api/v1/me", seller, nil); c != 401 {
		t.Fatalf("token sau khi xóa: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/auth/login", "", map[string]any{"email": "seller@masm.vn", "password": "Demo@12345"}); c != 401 {
		t.Fatalf("đăng nhập sau khi xóa: %d", c)
	}
	// hồ sơ công khai chỉ còn tên ẩn danh; tin đang bán không còn hiển thị
	if c, p := e.do("GET", "/api/v1/users/"+sid+"/profile", "", nil); c == 200 {
		if p["name"] != store.DeletedUserName {
			t.Fatalf("hồ sơ công khai lộ tên: %v", p)
		}
	}
	_, list := e.do("GET", "/api/v1/listings?per_page=100", "", nil)
	for _, it := range list["items"].([]any) {
		if it.(map[string]any)["seller_id"] == sid && it.(map[string]any)["status"] == "active" {
			t.Fatalf("tin của tài khoản đã xóa còn hiển thị: %v", it)
		}
	}
	// nhật ký quản trị ghi lại việc xóa (không kèm thông tin cá nhân)
	_, logs := e.do("GET", "/api/v1/admin/audit-logs", admin, nil)
	found := false
	for _, l := range logs["items"].([]any) {
		if l.(map[string]any)["action"] == "user.deleted" {
			found = true
		}
	}
	if !found {
		t.Fatal("thiếu nhật ký user.deleted")
	}
}

func TestDeleteBlockedByOpenOrder(t *testing.T) {
	e := newEnv(t)
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	id := e.firstListing("")
	if c, r := e.do("POST", "/api/v1/cart/items", buyer, map[string]any{"listing_id": id}); c != 200 && c != 201 {
		t.Fatalf("thêm giỏ: %d %v", c, r)
	}
	if c, r := e.doKey("POST", "/api/v1/cart/checkout", buyer, "k-del-1", map[string]any{"receiver_name": "A", "phone": "0900000000", "address": "1 B"}); c != 200 && c != 201 {
		t.Fatalf("thanh toán: %d %v", c, r)
	}
	if c, r := e.do("DELETE", "/api/v1/me", buyer, map[string]any{"password": "Demo@12345"}); c != 409 || r["error"].(map[string]any)["code"] != "open_orders" {
		t.Fatalf("còn đơn đang xử lý phải 409: %d %v", c, r)
	}
}
