package httpapi

import (
	"testing"

	"masm/backend/internal/store"
)

func TestListingImages(t *testing.T) {
	e := newEnv(t)
	store.MediaBaseURL = "https://img.example.vn/"
	t.Cleanup(func() { store.MediaBaseURL = "" })
	seller := e.login("seller@masm.vn", "Demo@12345")
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	own := "uploads/" + e.userID("seller@masm.vn") + "/img_a.jpg"
	body := func(keys any) map[string]any {
		return map[string]any{"title": "Xe đạp thể thao", "description": "Còn tốt", "price": 1000000, "condition": "Tốt", "category": "xe", "confirmed": true, "image_keys": keys}
	}

	c, l := e.do("POST", "/api/v1/listings", seller, body([]string{own}))
	if c != 201 {
		t.Fatalf("đăng kèm ảnh: %d %v", c, l)
	}
	imgs := l["images"].([]any)
	if len(imgs) != 1 || imgs[0].(map[string]any)["url"] != "https://img.example.vn/"+own ||
		imgs[0].(map[string]any)["thumb_url"] != "https://img.example.vn/uploads/"+e.userID("seller@masm.vn")+"/img_a.thumb.jpg" {
		t.Fatalf("URL ảnh sai: %v", l["images"])
	}
	// đọc lại công khai vẫn có ảnh
	if c, got := e.do("GET", "/api/v1/listings/"+l["id"].(string), "", nil); c != 200 || len(got["images"].([]any)) != 1 {
		t.Fatalf("chi tiết thiếu ảnh: %d %v", c, got)
	}
	// ảnh của người khác, quá 5 ảnh, trùng ảnh
	if c, r := e.do("POST", "/api/v1/listings", seller, body([]string{"uploads/" + e.userID("buyer@masm.vn") + "/img_x.jpg"})); c != 403 {
		t.Fatalf("ảnh của người khác: %d %v", c, r)
	}
	six := []string{}
	for _, n := range []string{"1", "2", "3", "4", "5", "6"} {
		six = append(six, "uploads/"+e.userID("seller@masm.vn")+"/img_"+n+".jpg")
	}
	if c, _ := e.do("POST", "/api/v1/listings", seller, body(six)); c != 422 {
		t.Fatalf("6 ảnh: %d", c)
	}
	if c, _ := e.do("POST", "/api/v1/listings", seller, body([]string{own, own})); c != 422 {
		t.Fatalf("ảnh trùng: %d", c)
	}
	// không gửi ảnh vẫn đăng được, images là mảng rỗng
	if c, r := e.do("POST", "/api/v1/listings", seller, body(nil)); c != 201 || len(r["images"].([]any)) != 0 {
		t.Fatalf("không ảnh: %d %v", c, r)
	}
	// sửa ảnh: chủ tin được, người khác thì không
	two := []string{own, "uploads/" + e.userID("seller@masm.vn") + "/img_b.jpg"}
	if c, r := e.do("PATCH", "/api/v1/listings/"+l["id"].(string), seller, map[string]any{"image_keys": two}); c != 200 || len(r["images"].([]any)) != 2 {
		t.Fatalf("sửa ảnh: %d %v", c, r)
	}
	if c, _ := e.do("PATCH", "/api/v1/listings/"+l["id"].(string), buyer, map[string]any{"image_keys": []string{}}); c != 403 && c != 404 {
		t.Fatalf("người khác sửa ảnh: %d", c)
	}
}
