package httpapi

// Kiểm thử chấp nhận theo use case (H1): mỗi t.Run là một luồng trong docs/USE-CASE-SPECIFICATION.md,
// tên có dạng UCxx/<luồng>. Kết quả và bảng đối chiếu ở docs/ACCEPTANCE-RESULTS.md.
// UC.05 đến UC.08 (pipeline AI) được kiểm ở Ai-service/tests; ở đây chỉ kiểm phần Backend của chúng.

import (
	"fmt"
	"strings"
	"testing"
	"time"

	"masm/backend/internal/store"
)

func code(t *testing.T, want, got int, what string, body map[string]any) {
	t.Helper()
	if got != want {
		t.Fatalf("%s: muốn %d, được %d (%v)", what, want, got, body)
	}
}

func errCode(r map[string]any) string {
	if m, ok := r["error"].(map[string]any); ok {
		s, _ := m["code"].(string)
		return s
	}
	return ""
}

func (e *env) newListing(token, title string) string {
	_, l := e.do("POST", "/api/v1/listings", token, map[string]any{"title": title, "description": "Mô tả đủ dài", "price": 500000, "condition": "Tốt", "category": "xe", "confirmed": true})
	id, _ := l["id"].(string)
	if id == "" {
		e.t.Fatalf("không đăng được tin: %v", l)
	}
	return id
}

// registerSeller tạo một người bán khác để kiểm tra quyền sở hữu (IDOR) thay vì chỉ kiểm tra vai trò.
func (e *env) registerSeller(name, email string) string {
	e.do("POST", "/api/v1/auth/register", "", map[string]any{"age_confirmed": true, "name": name, "email": email, "password": "12345678", "role": "seller", "terms_version": store.CurrentTermsVersion})
	return e.login(email, "12345678")
}

func (e *env) buy(buyer, listingID, key string) map[string]any {
	if c, r := e.do("POST", "/api/v1/cart/items", buyer, map[string]any{"listing_id": listingID}); c != 200 {
		e.t.Fatalf("thêm giỏ: %d %v", c, r)
	}
	c, r := e.doKey("POST", "/api/v1/cart/checkout", buyer, key, map[string]any{"receiver_name": "Người nhận", "phone": "0912345678", "address": "1 Đường A"})
	if c != 201 {
		e.t.Fatalf("thanh toán: %d %v", c, r)
	}
	return r["orders"].([]any)[0].(map[string]any)
}

func TestUC01_Register(t *testing.T) {
	e := newEnv(t)
	reg := func(m map[string]any) (int, map[string]any) {
		b := map[string]any{"name": "Bạn Mới", "email": "uc01@x.vn", "password": "Matkhau@123", "terms_version": store.CurrentTermsVersion, "age_confirmed": true}
		for k, v := range m {
			b[k] = v
		}
		return e.do("POST", "/api/v1/auth/register", "", b)
	}
	t.Run("main", func(t *testing.T) {
		c, r := reg(nil)
		code(t, 201, c, "đăng ký", r)
		if r["token"] == nil || r["refresh_token"] == nil {
			t.Fatal("thiếu token")
		}
	})
	t.Run("alt1_email_exists", func(t *testing.T) {
		c, r := reg(nil)
		code(t, 409, c, "email trùng", r)
		if errCode(r) != "email_taken" {
			t.Fatal(errCode(r))
		}
		c, _ = reg(map[string]any{"email": "UC01@X.VN"})
		code(t, 409, c, "email trùng khác hoa thường", nil)
	})
	t.Run("alt2_invalid_data", func(t *testing.T) {
		for name, m := range map[string]map[string]any{
			"mật khẩu ngắn": {"email": "a1@x.vn", "password": "123"},
			"email sai":     {"email": "khong-phai-email"},
			"tên rỗng":      {"email": "a2@x.vn", "name": " "},
		} {
			if c, r := reg(m); c != 422 {
				t.Fatalf("%s: %d %v", name, c, r)
			}
		}
	})
	t.Run("alt3_terms_not_accepted", func(t *testing.T) {
		c, r := reg(map[string]any{"email": "a3@x.vn", "terms_version": ""})
		code(t, 422, c, "chưa đồng ý điều khoản", r)
		if errCode(r) != "terms_required" {
			t.Fatal(errCode(r))
		}
		c, r = reg(map[string]any{"email": "a4@x.vn", "age_confirmed": false})
		code(t, 422, c, "chưa xác nhận tuổi", r)
	})
	t.Run("exc2_choose_admin_role", func(t *testing.T) {
		c, r := reg(map[string]any{"email": "a5@x.vn", "role": "admin"})
		code(t, 201, c, "đăng ký role admin", r)
		if r["user"].(map[string]any)["role"] == "admin" {
			t.Fatal("không được tự tạo Admin")
		}
		tok := r["token"].(string)
		if c, _ := e.do("GET", "/api/v1/admin/users", tok, nil); c != 403 {
			t.Fatalf("tài khoản vừa tạo vào được admin: %d", c)
		}
	})
}

func TestUC02_03_LoginLogout(t *testing.T) {
	e := newEnv(t)
	login := func(email, pw string) (int, map[string]any) {
		return e.do("POST", "/api/v1/auth/login", "", map[string]string{"email": email, "password": pw})
	}
	t.Run("alt1_wrong_credentials_generic_message", func(t *testing.T) {
		c1, r1 := login("buyer@masm.vn", "sai-mat-khau")
		c2, r2 := login("khong-ton-tai@masm.vn", "bat-ky-gi")
		code(t, 401, c1, "sai mật khẩu", r1)
		code(t, 401, c2, "email không tồn tại", r2)
		if r1["error"].(map[string]any)["message"] != r2["error"].(map[string]any)["message"] {
			t.Fatal("thông điệp lỗi phải giống nhau để không lộ email có tồn tại")
		}
	})
	t.Run("alt2_lockout_after_5_failures", func(t *testing.T) {
		for i := 0; i < 5; i++ {
			login("seller@masm.vn", "sai")
		}
		c, r := login("seller@masm.vn", "Demo@12345") // đúng mật khẩu nhưng đang bị khóa
		code(t, 423, c, "đang khóa tạm", r)
		// người dùng khác không bị ảnh hưởng
		if c, _ := login("buyer@masm.vn", "Demo@12345"); c != 200 {
			t.Fatalf("người khác bị ảnh hưởng: %d", c)
		}
	})
	t.Run("alt3_refresh_when_access_expired", func(t *testing.T) {
		_, r := login("buyer@masm.vn", "Demo@12345")
		c, r2 := e.do("POST", "/api/v1/auth/refresh", "", map[string]string{"refresh_token": r["refresh_token"].(string)})
		code(t, 200, c, "làm mới phiên", r2)
		if r2["token"] == nil {
			t.Fatal("thiếu token mới")
		}
		if c, _ := e.do("GET", "/api/v1/me", "token.hong.hoan-toan", nil); c != 401 {
			t.Fatalf("token hỏng: %d", c)
		}
		if c, _ := e.do("GET", "/api/v1/me", "", nil); c != 401 {
			t.Fatalf("không token: %d", c)
		}
	})
	t.Run("exc2_blank_fields", func(t *testing.T) {
		if c, _ := login("", ""); c < 400 || c >= 500 {
			t.Fatalf("bỏ trống: %d", c)
		}
	})
	t.Run("exc3_locked_by_admin", func(t *testing.T) {
		admin := e.login(e.cfg.AdminEmail, e.cfg.AdminPassword)
		id := e.userID("buyer@masm.vn")
		e.do("POST", "/api/v1/admin/users/"+id+"/lock", admin, map[string]string{"reason": "Vi phạm nhiều lần"})
		c, r := login("buyer@masm.vn", "Demo@12345")
		code(t, 403, c, "tài khoản bị khóa", r)
		if errCode(r) != "account_locked" {
			t.Fatal(errCode(r))
		}
	})
	t.Run("UC03_logout_revokes_refresh", func(t *testing.T) {
		_, r := login("admin@masm.vn", "Admin@12345")
		if r["refresh_token"] == nil {
			_, r = login(e.cfg.AdminEmail, e.cfg.AdminPassword)
		}
		rt := r["refresh_token"].(string)
		if c, _ := e.do("POST", "/api/v1/auth/logout", r["token"].(string), map[string]string{"refresh_token": rt}); c >= 300 {
			t.Fatalf("logout: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/auth/refresh", "", map[string]string{"refresh_token": rt}); c != 401 {
			t.Fatalf("refresh sau logout phải 401, được %d", c)
		}
		// đăng xuất lặp lại không lỗi
		if c, _ := e.do("POST", "/api/v1/auth/logout", "", map[string]string{"refresh_token": rt}); c >= 500 {
			t.Fatalf("logout lặp: %d", c)
		}
	})
}

func TestUC04_UploadAndAIJob(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	sid := e.userID("seller@masm.vn")
	own := []string{"uploads/" + sid + "/a.jpg"}
	t.Run("main_job_async_with_progress", func(t *testing.T) {
		c, r := e.do("POST", "/api/v1/ai/jobs", seller, map[string]any{"image_keys": own})
		code(t, 202, c, "tạo job", r)
		id := r["job_id"].(string)
		var j map[string]any
		for i := 0; i < 300; i++ {
			_, j = e.do("GET", "/api/v1/ai/jobs/"+id, seller, nil)
			if j["status"] == "SUCCEEDED" {
				break
			}
			time.Sleep(10 * time.Millisecond)
		}
		if j["status"] != "SUCCEEDED" || len(j["steps"].([]any)) == 0 {
			t.Fatalf("job chưa xong hoặc thiếu tiến độ theo bước: %v", j)
		}
	})
	t.Run("alt1_leave_and_return_job_still_readable", func(t *testing.T) {
		_, r := e.do("POST", "/api/v1/ai/jobs", seller, map[string]any{"image_keys": own})
		time.Sleep(50 * time.Millisecond)
		if c, _ := e.do("GET", "/api/v1/ai/jobs/"+r["job_id"].(string), seller, nil); c != 200 {
			t.Fatalf("đọc lại job: %d", c)
		}
	})
	t.Run("alt2_manual_publish_without_ai", func(t *testing.T) {
		e.newListing(seller, "Đăng thủ công không AI")
	})
	t.Run("exc1_invalid_images", func(t *testing.T) {
		if c, _ := e.do("POST", "/api/v1/uploads/presign", seller, map[string]any{"content_type": "application/pdf", "size": 1000}); c != 422 {
			t.Fatalf("sai loại: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/uploads/presign", seller, map[string]any{"content_type": "image/png", "size": 6 << 20}); c != 422 {
			t.Fatalf("quá 5 MB: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/ai/jobs", seller, map[string]any{"image_keys": []string{}}); c != 422 {
			t.Fatalf("không ảnh: %d", c)
		}
		six := []string{}
		for i := 0; i < 6; i++ {
			six = append(six, fmt.Sprintf("uploads/%s/%d.jpg", sid, i))
		}
		if c, _ := e.do("POST", "/api/v1/ai/jobs", seller, map[string]any{"image_keys": six}); c != 422 {
			t.Fatalf("6 ảnh: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/ai/jobs", seller, map[string]any{"image_keys": []string{"uploads/nguoi-khac/x.jpg"}}); c != 403 {
			t.Fatalf("ảnh người khác: %d", c)
		}
	})
	t.Run("exc4_daily_quota_exhausted_then_manual_ok", func(t *testing.T) {
		_, q := e.do("GET", "/api/v1/me/ai-quota", seller, nil)
		_ = e.repo.SetAIQuota(sid, int(q["used"].(float64))+1) // còn đúng một lượt
		if c, _ := e.do("POST", "/api/v1/ai/jobs", seller, map[string]any{"image_keys": own}); c != 202 {
			t.Fatalf("lượt cuối: %d", c)
		}
		c, r := e.do("POST", "/api/v1/ai/jobs", seller, map[string]any{"image_keys": own})
		code(t, 429, c, "hết lượt", r)
		if errCode(r) != "ai_quota_exceeded" || r["resets_at"] == nil {
			t.Fatalf("thiếu mã lỗi hoặc thời điểm làm mới: %v", r)
		}
		e.newListing(seller, "Vẫn đăng thủ công được khi hết lượt AI")
		if c, _ := e.do("GET", "/api/v1/me/ai-quota", seller, nil); c != 200 {
			t.Fatalf("xem lượt còn lại: %d", c)
		}
	})
	t.Run("buyer_cannot_use_ai", func(t *testing.T) {
		if c, _ := e.do("POST", "/api/v1/ai/jobs", buyer, map[string]any{"image_keys": own}); c != 403 {
			t.Fatalf("người mua tạo job: %d", c)
		}
	})
}

func TestUC09_10_ReviewAndPublish(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	other := e.registerSeller("Người bán khác", "other-seller@x.vn")
	base := func() map[string]any {
		return map[string]any{"title": "Xe đạp thể thao", "description": "Còn tốt", "price": 1000000, "condition": "Tốt", "category": "xe", "confirmed": true}
	}
	t.Run("UC09_save_draft_restore_and_ownership", func(t *testing.T) {
		c, d := e.do("POST", "/api/v1/drafts", seller, map[string]any{"image_keys": []string{}, "form": map[string]any{"title": "Nháp"}})
		code(t, 201, c, "lưu nháp", d)
		id := d["id"].(string)
		if c, got := e.do("GET", "/api/v1/drafts/"+id, seller, nil); c != 200 || got["id"] != id {
			t.Fatalf("khôi phục nháp: %d %v", c, got)
		}
		if c, _ := e.do("GET", "/api/v1/drafts/"+id, e.login("buyer@masm.vn", "Demo@12345"), nil); c == 200 {
			t.Fatal("người khác đọc được nháp")
		}
		if c, _ := e.do("GET", "/api/v1/drafts/"+id, other, nil); c != 404 {
			t.Fatalf("người bán khác đọc nháp: %d", c)
		}
	})
	t.Run("UC09_regenerate_content_only", func(t *testing.T) {
		c, r := e.do("POST", "/api/v1/ai/regenerate", seller, map[string]any{"product": map[string]any{"name": "Xe đạp Asama", "category": "xe"}, "price_optimal": 1400000, "variant": 1})
		code(t, 200, c, "tạo lại nội dung", r)
		if r["titles"] == nil || r["descriptions"] == nil {
			t.Fatalf("thiếu nội dung: %v", r)
		}
	})
	t.Run("UC10_main_confirm_required", func(t *testing.T) {
		b := base()
		b["confirmed"] = false
		if c, r := e.do("POST", "/api/v1/listings", seller, b); c != 422 || errCode(r) != "confirm_required" {
			t.Fatalf("thiếu xác nhận: %d %v", c, r)
		}
		c, r := e.do("POST", "/api/v1/listings", seller, base())
		code(t, 201, c, "đăng", r)
		if r["status"] != "active" {
			t.Fatal("tin phải hiển thị ngay, không chờ Admin duyệt")
		}
		if _, ls := e.do("GET", "/api/v1/listings?q=xe+dap+the+thao", "", nil); len(ls["items"].([]any)) == 0 {
			t.Fatal("tin mới không xuất hiện trong tìm kiếm")
		}
	})
	t.Run("UC10_exc1_missing_required", func(t *testing.T) {
		for name, mut := range map[string]func(map[string]any){
			"thiếu giá":     func(b map[string]any) { delete(b, "price") },
			"giá âm":        func(b map[string]any) { b["price"] = -5 },
			"giá quá lớn":   func(b map[string]any) { b["price"] = int64(2_000_000_000) },
			"thiếu tiêu đề": func(b map[string]any) { b["title"] = "" },
			"tiêu đề ngắn":  func(b map[string]any) { b["title"] = "abc" },
			"sai danh mục":  func(b map[string]any) { b["category"] = "khong-co" },
			"sai tình trạng": func(b map[string]any) { b["condition"] = "Rất rách" },
			"mô tả quá dài": func(b map[string]any) { b["description"] = strings.Repeat("a", 2001) },
		} {
			b := base()
			mut(b)
			if c, r := e.do("POST", "/api/v1/listings", seller, b); c != 422 {
				t.Fatalf("%s: %d %v", name, c, r)
			}
		}
	})
	t.Run("UC10_ai_cannot_publish_by_itself", func(t *testing.T) {
		// không có đường nào đăng tin mà thiếu confirmed=true, kể cả khi ai_generated=true
		b := base()
		b["ai_generated"] = true
		delete(b, "confirmed")
		if c, _ := e.do("POST", "/api/v1/listings", seller, b); c != 422 {
			t.Fatalf("ai_generated không được thay xác nhận: %d", c)
		}
	})
}

func TestUC11_12_13_SellerManagement(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	other := e.registerSeller("Người bán khác", "other2@x.vn")
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	lid := e.newListing(seller, "Tin để quản lý")
	t.Run("UC11_main_edit_with_history", func(t *testing.T) {
		c, r := e.do("PATCH", "/api/v1/listings/"+lid, seller, map[string]any{"price": 450000, "title": "Tin đã sửa tiêu đề"})
		code(t, 200, c, "sửa tin", r)
		c, h := e.do("GET", "/api/v1/listings/"+lid+"/history", seller, nil)
		code(t, 200, c, "lịch sử sửa", h)
		if len(h["items"].([]any)) == 0 {
			t.Fatal("thiếu lịch sử sửa")
		}
	})
	t.Run("UC11_alt1_hide_unhide_withdraw", func(t *testing.T) {
		if c, _ := e.do("POST", "/api/v1/listings/"+lid+"/hide", seller, nil); c != 200 {
			t.Fatalf("ẩn: %d", c)
		}
		if c, _ := e.do("GET", "/api/v1/listings/"+lid, "", nil); c == 200 {
			// tin ẩn không hiển thị công khai trong tìm kiếm
			_, ls := e.do("GET", "/api/v1/listings?q=quan+ly", "", nil)
			for _, it := range ls["items"].([]any) {
				if it.(map[string]any)["id"] == lid {
					t.Fatal("tin ẩn vẫn nằm trong tìm kiếm")
				}
			}
		}
		if c, _ := e.do("POST", "/api/v1/listings/"+lid+"/unhide", seller, nil); c != 200 {
			t.Fatalf("hiện lại: %d", c)
		}
	})
	t.Run("UC11_exc2_not_owner", func(t *testing.T) {
		for _, req := range [][2]string{{"PATCH", "/api/v1/listings/" + lid}, {"POST", "/api/v1/listings/" + lid + "/hide"}, {"DELETE", "/api/v1/listings/" + lid}} {
			if c, _ := e.do(req[0], req[1], other, map[string]any{"price": 1}); c != 403 && c != 404 {
				t.Fatalf("%s %s bởi người khác: %d", req[0], req[1], c)
			}
		}
		if c, _ := e.do("PATCH", "/api/v1/listings/"+lid, buyer, map[string]any{"price": 1}); c != 403 {
			t.Fatalf("người mua sửa tin: %d", c)
		}
	})
	t.Run("UC12_suggestion_history", func(t *testing.T) {
		c, r := e.do("GET", "/api/v1/listings/"+lid+"/suggestions", seller, nil)
		code(t, 200, c, "chưa có lịch sử vẫn trả 200", r)
		if items, _ := r["items"].([]any); len(items) != 0 {
			t.Fatalf("chưa dùng AI mà có lịch sử: %v", r)
		}
		if c, _ := e.do("GET", "/api/v1/listings/"+lid+"/suggestions", other, nil); c != 403 && c != 404 {
			t.Fatalf("xem lịch sử tin người khác: %d", c)
		}
	})
	t.Run("UC13_order_status_transitions", func(t *testing.T) {
		sold := e.newListing(seller, "Tin sẽ bán")
		o := e.buy(buyer, sold, "uc13-1")
		oid := o["id"].(string)
		// tin đã bán: không sửa, không gỡ (UC.11 ngoại lệ 1)
		if c, _ := e.do("PATCH", "/api/v1/listings/"+sold, seller, map[string]any{"price": 1}); c != 409 {
			t.Fatalf("sửa tin đã bán: %d", c)
		}
		if c, _ := e.do("DELETE", "/api/v1/listings/"+sold, seller, nil); c != 409 {
			t.Fatalf("gỡ tin đã bán: %d", c)
		}
		// sai thứ tự
		if c, _ := e.do("POST", "/api/v1/orders/"+oid+"/confirm-received", buyer, nil); c != 409 {
			t.Fatalf("nhận hàng khi chưa giao: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/orders/"+oid+"/ship", buyer, nil); c != 403 && c != 404 {
			t.Fatalf("người mua bấm giao: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/orders/"+oid+"/ship", other, nil); c != 403 && c != 404 {
			t.Fatalf("người bán khác bấm giao: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/orders/"+oid+"/ship", seller, nil); c != 200 {
			t.Fatalf("giao: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/orders/"+oid+"/ship", seller, nil); c != 409 {
			t.Fatalf("giao lần hai: %d", c)
		}
		// xem đơn của người khác
		if c, _ := e.do("GET", "/api/v1/orders/"+oid, other, nil); c != 404 {
			t.Fatalf("xem đơn người khác: %d", c)
		}
		_, ls := e.do("GET", "/api/v1/orders", seller, nil)
		if ls["total"].(float64) < 1 {
			t.Fatal("người bán không thấy đơn bán")
		}
	})
}

func TestUC14_15_Browse(t *testing.T) {
	e := newEnv(t)
	t.Run("UC14_main_filters_and_pagination", func(t *testing.T) {
		c, r := e.do("GET", "/api/v1/listings?q=xe+dap&sort=price_asc&price_min=100000&price_max=100000000&condition=T%E1%BB%91t&page=1", "", nil)
		code(t, 200, c, "tìm kiếm có lọc", r)
		if r["total"] == nil || r["page_size"] == nil && r["pageSize"] == nil {
			t.Fatalf("thiếu phân trang: %v", r)
		}
	})
	t.Run("UC14_alt1_no_results", func(t *testing.T) {
		c, r := e.do("GET", "/api/v1/listings?q=zzzkhongco", "", nil)
		code(t, 200, c, "không kết quả", r)
		if len(r["items"].([]any)) != 0 {
			t.Fatal("phải rỗng")
		}
	})
	t.Run("UC14_exc1_bad_params_do_not_crash", func(t *testing.T) {
		for _, q := range []string{"?page=-1", "?page=abc", "?price_min=abc", "?sort=hack';drop", "?q=" + strings.Repeat("a", 5000)} {
			if c, _ := e.do("GET", "/api/v1/listings"+q, "", nil); c >= 500 {
				t.Fatalf("%s: %d", q[:min(len(q), 20)], c)
			}
		}
	})
	t.Run("UC15_main_detail_and_similar", func(t *testing.T) {
		id := e.firstListing("")
		if c, r := e.do("GET", "/api/v1/listings/"+id, "", nil); c != 200 || r["title"] == nil {
			t.Fatalf("chi tiết: %d %v", c, r)
		}
		if c, _ := e.do("GET", "/api/v1/listings/"+id+"/similar", "", nil); c != 200 {
			t.Fatalf("tương tự: %d", c)
		}
	})
	t.Run("UC15_exc1_missing_or_removed", func(t *testing.T) {
		if c, _ := e.do("GET", "/api/v1/listings/khong-co", "", nil); c != 404 {
			t.Fatalf("tin không tồn tại: %d", c)
		}
	})
}

func TestUC16_17_18_CartPayOrder(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	l1, l2 := e.newListing(seller, "Tin giỏ số một"), e.newListing(seller, "Tin giỏ số hai")
	t.Run("UC16_add_remove_and_unavailable_marked", func(t *testing.T) {
		e.do("POST", "/api/v1/cart/items", buyer, map[string]any{"listing_id": l1})
		e.do("POST", "/api/v1/cart/items", buyer, map[string]any{"listing_id": l2})
		_, g := e.do("GET", "/api/v1/cart", buyer, nil)
		if len(g["items"].([]any)) != 2 {
			t.Fatalf("giỏ: %v", g)
		}
		if c, _ := e.do("DELETE", "/api/v1/cart/items/"+l2, buyer, nil); c != 200 && c != 204 {
			t.Fatalf("xóa khỏi giỏ: %d", c)
		}
		// tin trong giỏ bị người khác mua trước: giỏ đánh dấu không còn hàng
		other := e.register("Người mua hai", "buyer2@x.vn")
		e.buy(other, l1, "uc16-other")
		_, g = e.do("GET", "/api/v1/cart", buyer, nil)
		it := g["items"].([]any)[0].(map[string]any)
		if it["available"] != false {
			t.Fatalf("tin đã bán phải bị đánh dấu không còn: %v", it)
		}
		if g["available_count"].(float64) != 0 {
			t.Fatalf("available_count: %v", g)
		}
	})
	t.Run("UC17_skipped_items_reported", func(t *testing.T) {
		c, r := e.doKey("POST", "/api/v1/cart/checkout", buyer, "uc17-skip", map[string]any{"receiver_name": "A", "phone": "0912345678", "address": "1 B"})
		// giỏ chỉ còn tin đã bán: không có gì để thanh toán
		if c == 201 && len(r["orders"].([]any)) != 0 {
			t.Fatalf("không được tạo đơn cho tin đã bán: %v", r)
		}
	})
	t.Run("UC18_review_rules", func(t *testing.T) {
		l3 := e.newListing(seller, "Tin để đánh giá")
		o := e.buy(buyer, l3, "uc18-1")
		oid := o["id"].(string)
		if c, _ := e.do("POST", "/api/v1/orders/"+oid+"/review", buyer, map[string]any{"rating": 5, "comment": "Tốt"}); c != 409 && c != 422 {
			t.Fatalf("đánh giá khi chưa nhận hàng: %d", c)
		}
		e.do("POST", "/api/v1/orders/"+oid+"/ship", seller, nil)
		e.do("POST", "/api/v1/orders/"+oid+"/confirm-received", buyer, nil)
		if c, r := e.do("POST", "/api/v1/orders/"+oid+"/review", buyer, map[string]any{"rating": 6}); c != 422 {
			t.Fatalf("điểm 6: %d %v", c, r)
		}
		if c, r := e.do("POST", "/api/v1/orders/"+oid+"/review", buyer, map[string]any{"rating": 5, "comment": "Giao nhanh"}); c != 201 && c != 200 {
			t.Fatalf("đánh giá: %d %v", c, r)
		}
		if c, _ := e.do("POST", "/api/v1/orders/"+oid+"/review", buyer, map[string]any{"rating": 1}); c != 409 {
			t.Fatalf("đánh giá lần hai: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/orders/"+oid+"/review", seller, map[string]any{"rating": 5}); c == 201 || c == 200 {
			t.Fatalf("người bán tự đánh giá: %d", c)
		}
	})
}

func TestUC19_22_Moderation(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	admin := e.login(e.cfg.AdminEmail, e.cfg.AdminPassword)
	lid := e.newListing(seller, "Tin có thể bị báo cáo")
	t.Run("UC19_exc2_reason_required_and_target_checked", func(t *testing.T) {
		if c, _ := e.do("POST", "/api/v1/reports", buyer, map[string]any{"target_type": "listing", "target_id": lid, "reason": ""}); c != 422 {
			t.Fatalf("thiếu lý do: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/reports", buyer, map[string]any{"target_type": "listing", "target_id": "khong-co", "reason": "Tin giả mạo"}); c != 404 && c != 422 {
			t.Fatalf("tin không tồn tại: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/reports", buyer, map[string]any{"target_type": "bat-ky", "target_id": lid, "reason": "Tin giả mạo"}); c != 422 {
			t.Fatalf("loại đối tượng sai: %d", c)
		}
	})
	t.Run("UC21_takedown_restore_rules", func(t *testing.T) {
		if c, _ := e.do("POST", "/api/v1/admin/listings/"+lid+"/takedown", buyer, map[string]any{"reason": "Vi phạm quy định"}); c != 403 {
			t.Fatalf("không phải Admin: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/admin/listings/"+lid+"/takedown", admin, map[string]any{"reason": "ab"}); c != 422 {
			t.Fatalf("lý do quá ngắn: %d", c)
		}
		if c, r := e.do("POST", "/api/v1/admin/listings/"+lid+"/takedown", admin, map[string]any{"reason": "Mô tả sai sự thật"}); c != 200 {
			t.Fatalf("gỡ: %d %v", c, r)
		}
		if c, _ := e.do("POST", "/api/v1/admin/listings/"+lid+"/takedown", admin, map[string]any{"reason": "Mô tả sai sự thật"}); c != 409 {
			t.Fatalf("gỡ tin đã gỡ: %d", c)
		}
		if c, _ := e.do("GET", "/api/v1/listings/"+lid, "", nil); c != 404 {
			t.Fatalf("tin đã gỡ vẫn công khai: %d", c)
		}
		// người bán nhận thông báo kèm lý do, và không tự sửa được tin đã bị gỡ
		_, n := e.do("GET", "/api/v1/notifications", seller, nil)
		if !strings.Contains(fmt.Sprint(n["items"]), "Mô tả sai sự thật") {
			t.Fatalf("thông báo gỡ thiếu lý do: %v", n["items"])
		}
		if c, _ := e.do("PATCH", "/api/v1/listings/"+lid, seller, map[string]any{"price": 1}); c != 409 {
			t.Fatalf("sửa tin bị gỡ: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/admin/listings/"+lid+"/restore", admin, nil); c != 200 {
			t.Fatalf("khôi phục: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/admin/listings/"+lid+"/restore", admin, nil); c != 409 && c != 404 {
			t.Fatalf("khôi phục tin đang hiển thị: %d", c)
		}
	})
	t.Run("UC22_resolve_actions_and_double_resolve", func(t *testing.T) {
		_, rep := e.do("POST", "/api/v1/reports", buyer, map[string]any{"target_type": "listing", "target_id": lid, "reason": "Nghi ngờ hàng giả"})
		rid := rep["id"].(string)
		if c, _ := e.do("POST", "/api/v1/admin/reports/"+rid+"/resolve", buyer, map[string]string{"action": "ignore"}); c != 403 {
			t.Fatalf("người dùng xử lý báo cáo: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/admin/reports/"+rid+"/resolve", admin, map[string]string{"action": "bay-bien"}); c != 422 {
			t.Fatalf("hành động lạ: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/admin/reports/"+rid+"/resolve", admin, map[string]string{"action": "ignore", "note": "Không vi phạm"}); c != 200 {
			t.Fatalf("bỏ qua: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/admin/reports/"+rid+"/resolve", admin, map[string]string{"action": "ignore"}); c != 409 && c != 404 {
			t.Fatalf("xử lý hai lần: %d", c)
		}
		if c, r := e.do("GET", "/api/v1/admin/reports?status=done", admin, nil); c != 200 || r["items"] == nil {
			t.Fatalf("lọc báo cáo: %d %v", c, r)
		}
	})
}

func TestUC20_23_AdminAccountsAndMonitoring(t *testing.T) {
	e := newEnv(t)
	admin := e.login(e.cfg.AdminEmail, e.cfg.AdminPassword)
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	bid := e.userID("buyer@masm.vn")
	aid := e.userID(e.cfg.AdminEmail)
	t.Run("UC20_lock_rules", func(t *testing.T) {
		if c, _ := e.do("GET", "/api/v1/admin/users", buyer, nil); c != 403 {
			t.Fatalf("không phải Admin: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/admin/users/"+bid+"/lock", admin, map[string]string{"reason": ""}); c != 422 {
			t.Fatalf("khóa không lý do: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/admin/users/"+aid+"/lock", admin, map[string]string{"reason": "Khóa chính mình"}); c != 422 {
			t.Fatalf("khóa Admin: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/admin/users/"+bid+"/lock", admin, map[string]string{"reason": "Spam liên tục"}); c != 200 {
			t.Fatalf("khóa: %d", c)
		}
		if c, _ := e.do("GET", "/api/v1/me", buyer, nil); c != 403 {
			t.Fatalf("token của tài khoản bị khóa: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/admin/users/"+bid+"/unlock", admin, nil); c != 200 {
			t.Fatalf("mở khóa: %d", c)
		}
		if c, _ := e.do("GET", "/api/v1/me", buyer, nil); c != 200 {
			t.Fatalf("dùng lại sau khi mở khóa: %d", c)
		}
	})
	t.Run("UC23_stats_audit_and_access", func(t *testing.T) {
		for _, p := range []string{"/api/v1/admin/stats", "/api/v1/admin/audit-logs", "/api/v1/admin/ai-stats", "/api/v1/admin/ai-quality"} {
			if c, _ := e.do("GET", p, admin, nil); c != 200 {
				t.Fatalf("%s: %d", p, c)
			}
			if c, _ := e.do("GET", p, buyer, nil); c != 403 {
				t.Fatalf("%s bởi người mua: %d", p, c)
			}
			if c, _ := e.do("GET", p, "", nil); c != 401 {
				t.Fatalf("%s khi chưa đăng nhập: %d", p, c)
			}
		}
		_, logs := e.do("GET", "/api/v1/admin/audit-logs", admin, nil)
		if !strings.Contains(fmt.Sprint(logs["items"]), "user.lock") && !strings.Contains(fmt.Sprint(logs["items"]), "lock") {
			t.Fatalf("nhật ký thiếu hành động khóa: %v", logs["items"])
		}
	})
}

func TestUC24_30_ProfileSocialQuotaNotices(t *testing.T) {
	e := newEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	admin := e.login(e.cfg.AdminEmail, e.cfg.AdminPassword)
	sid := e.userID("seller@masm.vn")
	t.Run("UC24_profile_validation_and_privacy", func(t *testing.T) {
		if c, _ := e.do("PATCH", "/api/v1/me", seller, map[string]any{"phone": "abc"}); c != 422 {
			t.Fatalf("SĐT sai: %d", c)
		}
		if c, _ := e.do("PATCH", "/api/v1/me", seller, map[string]any{"name": "A"}); c != 422 {
			t.Fatalf("tên quá ngắn: %d", c)
		}
		if c, r := e.do("PATCH", "/api/v1/me", seller, map[string]any{"phone": "0912345678", "address": "1 Đường A", "bio": "Bán đồ cũ"}); c != 200 {
			t.Fatalf("sửa hồ sơ: %d %v", c, r)
		}
		_, p := e.do("GET", "/api/v1/users/"+sid+"/profile", "", nil)
		if s := fmt.Sprint(p); strings.Contains(s, "0912345678") || strings.Contains(s, "1 Đường A") || strings.Contains(s, "seller@masm.vn") {
			t.Fatalf("hồ sơ công khai lộ dữ liệu riêng: %v", p)
		}
	})
	t.Run("UC26_messaging_rules", func(t *testing.T) {
		lid := e.newListing(seller, "Tin để nhắn tin")
		if c, _ := e.do("POST", "/api/v1/conversations", seller, map[string]any{"listing_id": lid}); c == 201 || c == 200 {
			t.Fatalf("người bán nhắn cho chính tin của mình: %d", c)
		}
		c, cv := e.do("POST", "/api/v1/conversations", buyer, map[string]any{"listing_id": lid})
		if c != 201 && c != 200 {
			t.Fatalf("mở hội thoại: %d %v", c, cv)
		}
		cid := cv["id"].(string)
		if c, _ := e.do("POST", "/api/v1/conversations/"+cid+"/messages", buyer, map[string]any{"body": ""}); c != 422 {
			t.Fatalf("tin rỗng: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/conversations/"+cid+"/messages", buyer, map[string]any{"body": strings.Repeat("a", 1001)}); c != 422 {
			t.Fatalf("tin quá dài: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/conversations/"+cid+"/messages", buyer, map[string]any{"body": "Còn hàng không bạn?"}); c != 201 && c != 200 {
			t.Fatalf("gửi tin: %d", c)
		}
		stranger := e.register("Người lạ", "stranger@x.vn")
		if c, _ := e.do("GET", "/api/v1/conversations/"+cid+"/messages", stranger, nil); c != 403 && c != 404 {
			t.Fatalf("người lạ đọc tin nhắn: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/conversations/"+cid+"/messages", stranger, map[string]any{"body": "chen vào"}); c != 403 && c != 404 {
			t.Fatalf("người lạ gửi tin: %d", c)
		}
		// người bán thấy tin nhắn và số chưa đọc
		_, ls := e.do("GET", "/api/v1/conversations", seller, nil)
		if len(ls["items"].([]any)) == 0 {
			t.Fatal("người bán không thấy hội thoại")
		}
	})
	t.Run("UC27_favorites", func(t *testing.T) {
		lid := e.firstListing("")
		if c, _ := e.do("PUT", "/api/v1/favorites/"+lid, buyer, nil); c >= 300 {
			t.Fatalf("thêm yêu thích: %d", c)
		}
		if c, _ := e.do("PUT", "/api/v1/favorites/"+lid, buyer, nil); c >= 300 {
			t.Fatalf("thêm lặp phải idempotent: %d", c)
		}
		if _, f := e.do("GET", "/api/v1/favorites", buyer, nil); len(f["items"].([]any)) != 1 {
			t.Fatalf("danh sách yêu thích: %v", f)
		}
		if c, _ := e.do("PUT", "/api/v1/favorites/khong-co", buyer, nil); c != 404 {
			t.Fatalf("tin không tồn tại: %d", c)
		}
		if c, _ := e.do("DELETE", "/api/v1/favorites/"+lid, buyer, nil); c >= 300 {
			t.Fatalf("bỏ yêu thích: %d", c)
		}
	})
	t.Run("UC28_quota_admin_controls", func(t *testing.T) {
		if c, _ := e.do("PUT", "/api/v1/admin/ai-quota", seller, map[string]any{"scope": "default", "limit": 5}); c != 403 {
			t.Fatalf("không phải Admin: %d", c)
		}
		if c, r := e.do("PUT", "/api/v1/admin/ai-quota", admin, map[string]any{"scope": "default", "limit": -1}); c != 422 {
			t.Fatalf("hạn mức âm: %d %v", c, r)
		}
		if c, r := e.do("PUT", "/api/v1/admin/ai-quota", admin, map[string]any{"scope": sid, "limit": 2}); c != 200 && c != 204 {
			t.Fatalf("đặt hạn mức riêng: %d %v", c, r)
		}
		_, q := e.do("GET", "/api/v1/me/ai-quota", seller, nil)
		if q["limit"].(float64) != 2 {
			t.Fatalf("hạn mức riêng chưa áp dụng: %v", q)
		}
		if c, _ := e.do("DELETE", "/api/v1/admin/ai-quota/"+sid, admin, nil); c >= 300 {
			t.Fatalf("xóa hạn mức riêng: %d", c)
		}
	})
	t.Run("UC30_notifications", func(t *testing.T) {
		lid := e.newListing(seller, "Tin để có thông báo")
		e.buy(buyer, lid, "uc30-1")
		_, n := e.do("GET", "/api/v1/notifications", seller, nil)
		items := n["items"].([]any)
		if len(items) == 0 || n["unread"].(float64) < 1 {
			t.Fatalf("người bán không có thông báo đơn mới: %v", n)
		}
		nid := items[0].(map[string]any)["id"].(string)
		if c, _ := e.do("POST", "/api/v1/notifications/"+nid+"/read", buyer, nil); c != 404 {
			t.Fatalf("đánh dấu đã đọc thông báo của người khác: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/notifications/"+nid+"/read", seller, nil); c >= 300 {
			t.Fatalf("đánh dấu đã đọc: %d", c)
		}
		if c, _ := e.do("POST", "/api/v1/notifications/read-all", seller, nil); c >= 300 {
			t.Fatalf("đọc tất cả: %d", c)
		}
		_, n = e.do("GET", "/api/v1/notifications", seller, nil)
		if n["unread"].(float64) != 0 {
			t.Fatalf("còn chưa đọc: %v", n)
		}
	})
}
