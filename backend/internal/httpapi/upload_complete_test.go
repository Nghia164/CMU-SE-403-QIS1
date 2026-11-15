package httpapi

import (
	"bytes"
	"context"
	"encoding/binary"
	"errors"
	"hash/crc32"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"testing"

	"masm/backend/internal/scan"
	"masm/backend/internal/storage"
)

func testJPEG(t *testing.T, w, h int, extra string) []byte {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			img.Set(x, y, color.RGBA{uint8(x), uint8(y), 120, 255})
		}
	}
	var b bytes.Buffer
	if err := jpeg.Encode(&b, img, nil); err != nil {
		t.Fatal(err)
	}
	out := b.Bytes()
	if extra == "" {
		return out
	}
	seg := append([]byte("Exif\x00\x00"), []byte(extra)...) // không phải TIFF hợp lệ, nhưng vẫn là đoạn APP1 Exif chứa chuỗi cần bỏ
	var o bytes.Buffer
	o.Write(out[:2])
	o.Write([]byte{0xFF, 0xE1})
	binary.Write(&o, binary.BigEndian, uint16(len(seg)+2))
	o.Write(seg)
	o.Write(out[2:])
	return o.Bytes()
}

func bombPNG(t *testing.T) []byte {
	var buf bytes.Buffer
	if err := png.Encode(&buf, image.NewRGBA(image.Rect(0, 0, 1, 1))); err != nil {
		t.Fatal(err)
	}
	b := buf.Bytes()
	binary.BigEndian.PutUint32(b[16:20], 50000)
	binary.BigEndian.PutUint32(b[20:24], 50000)
	binary.BigEndian.PutUint32(b[29:33], crc32.ChecksumIEEE(b[12:29]))
	return b
}

type fakeScanner struct {
	infected bool
	err      error
}

func (f fakeScanner) Scan(context.Context, []byte) (scan.Result, error) {
	return scan.Result{Infected: f.infected, Signature: "Eicar-Test-Signature"}, f.err
}

func uploadsEnv(t *testing.T) (*env, *storage.MemObjects) {
	e := newEnv(t)
	objs := storage.NewMemObjects()
	e.srv.SetObjects(objs)
	return e, objs
}

func (e *env) complete(tok, key string) (int, map[string]any) {
	return e.do("POST", "/api/v1/uploads/complete", tok, map[string]string{"key": key})
}

func TestCompleteUploadSanitizesAndCreatesThumbnail(t *testing.T) {
	e, objs := uploadsEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	key := "uploads/" + e.userID("seller@masm.vn") + "/a1.jpg"
	secret := "GPSLatitude=10.7769N;GPSLongitude=106.7009E"
	objs.Put(context.Background(), key, "image/jpeg", testJPEG(t, 1000, 700, secret))

	c, r := e.complete(seller, key)
	if c != 200 || r["thumb_key"] != "uploads/"+e.userID("seller@masm.vn")+"/a1.thumb.jpg" || r["width"].(float64) != 1000 || r["thumb_width"].(float64) != 480 {
		t.Fatalf("complete: %d %v", c, r)
	}
	clean, _ := objs.Get(context.Background(), key, 1<<30)
	if bytes.Contains(clean, []byte("GPS")) || bytes.Contains(clean, []byte("Exif")) {
		t.Fatal("ảnh đã làm sạch vẫn còn metadata và tọa độ")
	}
	thumb, err := objs.Get(context.Background(), r["thumb_key"].(string), 1<<30)
	if err != nil || objs.ContentType(r["thumb_key"].(string)) != "image/jpeg" || len(thumb) == 0 || len(thumb) >= len(clean) {
		t.Fatalf("thumb: %v %d %d", err, len(thumb), len(clean))
	}

	// Gọi lại: trả kết quả cũ, không mã hóa lại.
	before, _ := objs.Get(context.Background(), key, 1<<30)
	c, r2 := e.complete(seller, key)
	after, _ := objs.Get(context.Background(), key, 1<<30)
	if c != 200 || r2["already_processed"] != true || !bytes.Equal(before, after) {
		t.Fatalf("gọi lại: %d %v (bytes đổi: %v)", c, r2, !bytes.Equal(before, after))
	}
}

func TestCompleteUploadRejectsAndDeletesInvalidFiles(t *testing.T) {
	e, objs := uploadsEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	pfx := "uploads/" + e.userID("seller@masm.vn") + "/"
	var png1 bytes.Buffer
	png.Encode(&png1, image.NewRGBA(image.Rect(0, 0, 4, 4)))
	cases := []struct {
		name, key, code string
		data            []byte
	}{
		{"PNG đổi đuôi thành jpg", pfx + "fake1.jpg", "type_mismatch", png1.Bytes()},
		{"HTML đội lốt ảnh", pfx + "fake2.jpg", "invalid_image", []byte("<html><script>alert(1)</script></html>")},
		{"ảnh cụt", pfx + "fake3.jpg", "invalid_image", testJPEG(t, 300, 300, "")[:900]},
		{"ảnh khai kích thước khổng lồ", pfx + "fake4.png", "image_too_large", bombPNG(t)},
		{"tệp lớn hơn 5 MB", pfx + "fake5.jpg", "invalid_size", make([]byte, 6<<20)},
	}
	for _, tc := range cases {
		objs.Put(context.Background(), tc.key, "image/jpeg", tc.data)
		c, r := e.complete(seller, tc.key)
		if c != 422 || r["error"].(map[string]any)["code"] != tc.code {
			t.Errorf("%s: %d %v, muốn 422 %s", tc.name, c, r, tc.code)
		}
		if ok, _ := objs.Exists(context.Background(), tc.key); ok {
			t.Errorf("%s: tệp không hợp lệ vẫn nằm trong kho", tc.name)
		}
		if ok, _ := objs.Exists(context.Background(), thumbKey(tc.key)); ok {
			t.Errorf("%s: không được tạo thumb cho tệp không hợp lệ", tc.name)
		}
	}
	if c, r := e.complete(seller, pfx+"khong-co.jpg"); c != 404 || r["error"].(map[string]any)["code"] != "upload_missing" {
		t.Fatalf("chưa tải lên: %d %v", c, r)
	}
	if c, r := e.complete(seller, pfx+"doc.pdf"); c != 422 || r["error"].(map[string]any)["code"] != "invalid_type" {
		t.Fatalf("đuôi lạ: %d %v", c, r)
	}
}

func TestCompleteUploadOwnershipAndAvailability(t *testing.T) {
	e, objs := uploadsEnv(t)
	buyer := e.login("buyer@masm.vn", "Demo@12345")
	sid := e.userID("seller@masm.vn")
	objs.Put(context.Background(), "uploads/"+sid+"/a.jpg", "image/jpeg", testJPEG(t, 50, 50, ""))
	if c, _ := e.complete(buyer, "uploads/"+sid+"/a.jpg"); c != 403 {
		t.Fatalf("xử lý ảnh của người khác: %d", c)
	}
	if c, _ := e.complete(buyer, "uploads/"+sid+"/../"+e.userID("buyer@masm.vn")+"/a.jpg"); c != 403 {
		t.Fatalf("đi vòng bằng ..: %d", c)
	}
	if c, _ := e.complete("", "x"); c != 401 {
		t.Fatalf("chưa đăng nhập: %d", c)
	}
	// Người mua xử lý được ảnh của chính mình (ví dụ ảnh đại diện).
	bid := e.userID("buyer@masm.vn")
	objs.Put(context.Background(), "uploads/"+bid+"/avatar.png", "image/png", func() []byte {
		var b bytes.Buffer
		png.Encode(&b, image.NewRGBA(image.Rect(0, 0, 64, 64)))
		return b.Bytes()
	}())
	if c, r := e.complete(buyer, "uploads/"+bid+"/avatar.png"); c != 200 || r["content_type"] != "image/png" {
		t.Fatalf("ảnh đại diện: %d %v", c, r)
	}
	// Chưa cấu hình kho object (R2): 503 chứ không panic.
	e2 := newEnv(t)
	if c, _ := e2.complete(e2.login("seller@masm.vn", "Demo@12345"), "uploads/x/a.jpg"); c != 503 {
		t.Fatalf("không có kho: %d", c)
	}
}

func TestCompleteUploadMalwareScanning(t *testing.T) {
	e, objs := uploadsEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	key := "uploads/" + e.userID("seller@masm.vn") + "/m.jpg"
	objs.Put(context.Background(), key, "image/jpeg", testJPEG(t, 80, 80, ""))

	e.srv.SetScanner(fakeScanner{err: errors.New("clamd tắt")})
	if c, r := e.complete(seller, key); c != 503 || r["error"].(map[string]any)["code"] != "scan_unavailable" {
		t.Fatalf("scanner hỏng phải đóng (không cho qua): %d %v", c, r)
	}
	if ok, _ := objs.Exists(context.Background(), key); !ok {
		t.Fatal("lỗi quét tạm thời không được xóa tệp của người dùng")
	}
	e.srv.SetScanner(fakeScanner{infected: true})
	if c, r := e.complete(seller, key); c != 422 || r["error"].(map[string]any)["code"] != "malware_detected" {
		t.Fatalf("nhiễm mã độc: %d %v", c, r)
	}
	if ok, _ := objs.Exists(context.Background(), key); ok {
		t.Fatal("tệp nhiễm mã độc phải bị xóa")
	}
}

func TestAIJobRequiresVerifiedUploadsWhenStorageConfigured(t *testing.T) {
	e, objs := uploadsEnv(t)
	seller := e.login("seller@masm.vn", "Demo@12345")
	key := "uploads/" + e.userID("seller@masm.vn") + "/p.jpg"
	objs.Put(context.Background(), key, "image/jpeg", testJPEG(t, 200, 200, "GPSLatitude=10.77"))
	if c, r := e.do("POST", "/api/v1/ai/jobs", seller, map[string]any{"image_keys": []string{key}}); c != 422 || r["error"].(map[string]any)["code"] != "upload_not_verified" {
		t.Fatalf("ảnh chưa xác nhận không được gửi cho AI: %d %v", c, r)
	}
	if c, _ := e.complete(seller, key); c != 200 {
		t.Fatalf("complete: %d", c)
	}
	if c, r := e.do("POST", "/api/v1/ai/jobs", seller, map[string]any{"image_keys": []string{key}}); c != 202 {
		t.Fatalf("sau khi xác nhận: %d %v", c, r)
	}
}
