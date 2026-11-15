package imageproc

import (
	"bytes"
	"encoding/base64"
	"encoding/binary"
	"errors"
	"hash/crc32"
	"image"
	"image/color"
	"image/jpeg"
	"image/png"
	"testing"
)

func solid(w, h int, c color.Color) *image.RGBA {
	img := image.NewRGBA(image.Rect(0, 0, w, h))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			img.Set(x, y, c)
		}
	}
	return img
}

func jpegBytes(t *testing.T, img image.Image) []byte {
	t.Helper()
	var b bytes.Buffer
	if err := jpeg.Encode(&b, img, nil); err != nil {
		t.Fatal(err)
	}
	return b.Bytes()
}

func pngBytes(t *testing.T, img image.Image) []byte {
	t.Helper()
	var b bytes.Buffer
	if err := png.Encode(&b, img); err != nil {
		t.Fatal(err)
	}
	return b.Bytes()
}

// withEXIF chèn một đoạn APP1 Exif (có Orientation và một chuỗi giả làm tọa độ GPS) ngay sau SOI.
func withEXIF(jpg []byte, orientation int, secret string) []byte {
	var tiff bytes.Buffer
	tiff.WriteString("MM")
	binary.Write(&tiff, binary.BigEndian, uint16(42))
	binary.Write(&tiff, binary.BigEndian, uint32(8))
	binary.Write(&tiff, binary.BigEndian, uint16(1)) // 1 mục IFD
	binary.Write(&tiff, binary.BigEndian, uint16(0x0112))
	binary.Write(&tiff, binary.BigEndian, uint16(3))
	binary.Write(&tiff, binary.BigEndian, uint32(1))
	binary.Write(&tiff, binary.BigEndian, uint16(orientation))
	binary.Write(&tiff, binary.BigEndian, uint16(0))
	binary.Write(&tiff, binary.BigEndian, uint32(0))
	tiff.WriteString(secret)
	seg := append([]byte("Exif\x00\x00"), tiff.Bytes()...)
	var out bytes.Buffer
	out.Write(jpg[:2])
	out.Write([]byte{0xFF, 0xE1})
	binary.Write(&out, binary.BigEndian, uint16(len(seg)+2))
	out.Write(seg)
	out.Write(jpg[2:])
	return out.Bytes()
}

func TestSniffByContent(t *testing.T) {
	if Sniff(jpegBytes(t, solid(4, 4, color.White))) != "image/jpeg" || Sniff(pngBytes(t, solid(4, 4, color.White))) != "image/png" {
		t.Fatal("không nhận ra jpeg hoặc png")
	}
	for name, b := range map[string][]byte{"html": []byte("<html><script>alert(1)</script></html>"), "gif": []byte("GIF89a......"), "rỗng": nil, "pdf": []byte("%PDF-1.4")} {
		if Sniff(b) != "" {
			t.Errorf("%s không phải ảnh được nhận", name)
		}
	}
}

func TestProcessJPEGValidAndThumb(t *testing.T) {
	r, err := Process(jpegBytes(t, solid(1200, 800, color.RGBA{200, 30, 30, 255})), "image/jpeg")
	if err != nil {
		t.Fatal(err)
	}
	if r.ContentType != "image/jpeg" || r.Width != 1200 || r.Height != 800 || !r.Rewritten {
		t.Fatalf("%+v", r)
	}
	if r.ThumbWidth != ThumbSide || r.ThumbHeight != 320 { // giữ tỉ lệ 3:2
		t.Fatalf("thumb %dx%d", r.ThumbWidth, r.ThumbHeight)
	}
	if Sniff(r.Thumb) != "image/jpeg" || len(r.Thumb) >= len(r.Data) {
		t.Fatalf("thumb phải là JPEG và nhỏ hơn ảnh gốc: %d >= %d", len(r.Thumb), len(r.Data))
	}
	cfg, _, _ := image.DecodeConfig(bytes.NewReader(r.Thumb))
	if cfg.Width != r.ThumbWidth {
		t.Fatalf("thumb khai %d, thật %d", r.ThumbWidth, cfg.Width)
	}
}

func TestSmallImageThumbIsNotUpscaled(t *testing.T) {
	r, err := Process(pngBytes(t, solid(100, 50, color.White)), "image/png")
	if err != nil || r.ThumbWidth != 100 || r.ThumbHeight != 50 {
		t.Fatalf("%+v %v", r, err)
	}
}

func TestProcessPNGKeepsTypeAndAlphaThumbIsFlattened(t *testing.T) {
	img := image.NewNRGBA(image.Rect(0, 0, 20, 20)) // trong suốt hoàn toàn
	r, err := Process(pngBytes(t, img), "image/png")
	if err != nil || r.ContentType != "image/png" || Sniff(r.Data) != "image/png" {
		t.Fatalf("%+v %v", r, err)
	}
	th, _ := jpeg.Decode(bytes.NewReader(r.Thumb))
	if cr, cg, cb, _ := th.At(5, 5).RGBA(); cr>>8 < 240 || cg>>8 < 240 || cb>>8 < 240 {
		t.Fatalf("nền trong suốt phải thành trắng ở thumb, thấy %d %d %d", cr>>8, cg>>8, cb>>8)
	}
}

func TestEXIFIsStrippedIncludingGPS(t *testing.T) {
	secret := "GPSLatitude=10.7769N;GPSLongitude=106.7009E"
	in := withEXIF(jpegBytes(t, solid(64, 64, color.White)), 1, secret)
	if !bytes.Contains(in, []byte(secret)) {
		t.Fatal("dữ liệu thử nghiệm phải chứa tọa độ")
	}
	r, err := Process(in, "image/jpeg")
	if err != nil {
		t.Fatal(err)
	}
	if bytes.Contains(r.Data, []byte("GPS")) || bytes.Contains(r.Data, []byte("Exif")) || bytes.Contains(r.Thumb, []byte("Exif")) {
		t.Fatal("metadata (EXIF/GPS) vẫn còn trong ảnh đã làm sạch")
	}
}

func TestEXIFOrientationIsAppliedBeforeStripping(t *testing.T) {
	src := solid(40, 20, color.White)
	// đánh dấu góc trên trái màu đỏ để theo dõi
	for y := 0; y < 4; y++ {
		for x := 0; x < 4; x++ {
			src.Set(x, y, color.RGBA{255, 0, 0, 255})
		}
	}
	for _, c := range []struct{ o, w, h int }{{1, 40, 20}, {3, 40, 20}, {6, 20, 40}, {8, 20, 40}} {
		r, err := Process(withEXIF(jpegBytes(t, src), c.o, "x"), "image/jpeg")
		if err != nil || r.Width != c.w || r.Height != c.h {
			t.Fatalf("orientation %d: %+v %v", c.o, r, err)
		}
	}
	// Orientation 6 (xoay 90 độ theo chiều kim đồng hồ): góc trên trái chuyển sang góc trên phải.
	r, _ := Process(withEXIF(jpegBytes(t, src), 6, "x"), "image/jpeg")
	out, _ := jpeg.Decode(bytes.NewReader(r.Data))
	if cr, cg, _, _ := out.At(r.Width-2, 1).RGBA(); cr>>8 < 200 || cg>>8 > 100 {
		t.Fatalf("góc đỏ phải ở trên phải sau khi xoay: %d %d", cr>>8, cg>>8)
	}
}

func TestDeclaredTypeMustMatchContent(t *testing.T) {
	_, err := Process(pngBytes(t, solid(8, 8, color.White)), "image/jpeg")
	if !errors.Is(err, ErrMismatch) {
		t.Fatalf("err = %v", err)
	}
	if _, err := Process(pngBytes(t, solid(8, 8, color.White)), ""); err != nil { // không khai báo thì không kiểm tra khớp
		t.Fatal(err)
	}
}

func TestRejectsNonImagesAndCorruptFiles(t *testing.T) {
	if _, err := Process([]byte("<html>không phải ảnh</html>"), "image/jpeg"); !errors.Is(err, ErrUnsupported) {
		t.Fatalf("html: %v", err)
	}
	full := jpegBytes(t, solid(300, 300, color.RGBA{10, 200, 10, 255}))
	if _, err := Process(full[:len(full)/3], "image/jpeg"); !errors.Is(err, ErrCorrupt) {
		t.Fatalf("jpeg cụt: %v", err)
	}
	if _, err := Process(append([]byte("\xff\xd8\xff\xe0"), make([]byte, 64)...), "image/jpeg"); !errors.Is(err, ErrCorrupt) {
		t.Fatalf("jpeg giả: %v", err)
	}
}

// pngClaiming tạo PNG hợp lệ về mặt IHDR nhưng khai kích thước khổng lồ.
func pngClaiming(t *testing.T, w, h uint32) []byte {
	b := pngBytes(t, solid(1, 1, color.White))
	binary.BigEndian.PutUint32(b[16:20], w)
	binary.BigEndian.PutUint32(b[20:24], h)
	binary.BigEndian.PutUint32(b[29:33], crc32.ChecksumIEEE(b[12:29]))
	return b
}

func TestDecompressionBombIsRejectedBeforeDecoding(t *testing.T) {
	for _, d := range [][2]uint32{{50000, 50000}, {13000, 10}, {9000, 9000}} {
		if _, err := Process(pngClaiming(t, d[0], d[1]), "image/png"); !errors.Is(err, ErrTooLarge) {
			t.Errorf("%dx%d: %v", d[0], d[1], err)
		}
	}
}

// WebP 1x1 hợp lệ (lossless).
const tinyWebP = "UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA=="

func TestWebPValidatedAndKeptVerbatim(t *testing.T) {
	data, _ := base64.StdEncoding.DecodeString(tinyWebP)
	r, err := Process(data, "image/webp")
	if err != nil {
		t.Fatal(err)
	}
	if r.ContentType != "image/webp" || r.Rewritten || !bytes.Equal(r.Data, data) || Sniff(r.Thumb) != "image/jpeg" {
		t.Fatalf("%+v", r)
	}
	if _, err := Process(data[:20], "image/webp"); !errors.Is(err, ErrCorrupt) {
		t.Fatalf("webp cụt: %v", err)
	}
}

func TestDimensionsWithoutFullDecode(t *testing.T) {
	w, h, err := Dimensions(jpegBytes(t, solid(70, 30, color.White)))
	if err != nil || w != 70 || h != 30 {
		t.Fatalf("%d %d %v", w, h, err)
	}
	if _, _, err := Dimensions([]byte("x")); !errors.Is(err, ErrUnsupported) {
		t.Fatalf("%v", err)
	}
}

func FuzzProcessNeverPanics(f *testing.F) {
	f.Add([]byte("\xff\xd8\xff\xe1\x00\x08Exif\x00\x00"))
	f.Add([]byte("\x89PNG\r\n\x1a\n"))
	f.Add([]byte("RIFF\x00\x00\x00\x00WEBP"))
	f.Fuzz(func(t *testing.T, b []byte) {
		_, _ = Process(b, "")
	})
}
