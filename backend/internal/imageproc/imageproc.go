// Package imageproc kiểm tra và làm sạch ảnh người dùng tải lên (C23, QA-P3, QA-SE3):
//   - xác định loại theo NỘI DUNG (magic bytes), không tin phần mở rộng hay Content-Type client khai báo;
//   - từ chối ảnh có số điểm ảnh quá lớn trước khi giải mã (chống "decompression bomb");
//   - giải mã rồi mã hóa lại JPEG và PNG nên toàn bộ metadata (EXIF, gồm vị trí GPS) bị bỏ, đồng thời áp dụng hướng xoay EXIF;
//   - tạo ảnh thu nhỏ JPEG để trang tải nhanh trên 4G.
// WebP chỉ được kiểm tra (giải mã thử) và giữ nguyên byte, vì thư viện chuẩn không có bộ mã hóa WebP; metadata của WebP không bị bỏ.
package imageproc

import (
	"bytes"
	"errors"
	"fmt"
	"image"
	"image/color"
	"image/draw"
	"image/jpeg"
	"image/png"

	xdraw "golang.org/x/image/draw"
	"golang.org/x/image/webp"
)

const (
	MaxPixels   = 40_000_000 // 40 megapixel
	MaxSide     = 12_000
	ThumbSide   = 480
	jpegQuality = 85
	thumbQual   = 80
)

var (
	ErrUnsupported = errors.New("chỉ nhận ảnh JPEG, PNG hoặc WebP")
	ErrMismatch    = errors.New("loại tệp thật khác loại đã khai báo")
	ErrTooLarge    = errors.New("ảnh có kích thước điểm ảnh quá lớn")
	ErrCorrupt     = errors.New("không đọc được ảnh (tệp hỏng hoặc không hợp lệ)")
)

type Result struct {
	ContentType string // loại thật theo nội dung
	Data        []byte // ảnh đã làm sạch (WebP: byte gốc)
	Width       int
	Height      int
	Thumb       []byte // JPEG
	ThumbWidth  int
	ThumbHeight int
	Rewritten   bool // false nghĩa là Data giống hệt đầu vào (WebP)
}

// Sniff trả loại ảnh theo magic bytes, hoặc chuỗi rỗng.
func Sniff(b []byte) string {
	switch {
	case len(b) >= 3 && b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF:
		return "image/jpeg"
	case len(b) >= 8 && string(b[:8]) == "\x89PNG\r\n\x1a\n":
		return "image/png"
	case len(b) >= 12 && string(b[:4]) == "RIFF" && string(b[8:12]) == "WEBP":
		return "image/webp"
	}
	return ""
}

// Process kiểm tra và làm sạch ảnh. `declared` là loại client khai báo (rỗng = không kiểm tra khớp).
func Process(data []byte, declared string) (*Result, error) {
	ct := Sniff(data)
	if ct == "" {
		return nil, ErrUnsupported
	}
	if declared != "" && declared != ct {
		return nil, fmt.Errorf("%w (khai báo %s, thật là %s)", ErrMismatch, declared, ct)
	}
	cfg, err := decodeConfig(ct, data)
	if err != nil {
		return nil, ErrCorrupt
	}
	if cfg.Width <= 0 || cfg.Height <= 0 || cfg.Width > MaxSide || cfg.Height > MaxSide || cfg.Width*cfg.Height > MaxPixels {
		return nil, ErrTooLarge
	}
	img, err := decode(ct, data)
	if err != nil {
		return nil, ErrCorrupt
	}
	if ct == "image/jpeg" {
		img = orient(img, jpegOrientation(data))
	}
	b := img.Bounds()
	res := &Result{ContentType: ct, Width: b.Dx(), Height: b.Dy()}

	switch ct {
	case "image/jpeg":
		var buf bytes.Buffer
		if err := jpeg.Encode(&buf, flatten(img), &jpeg.Options{Quality: jpegQuality}); err != nil {
			return nil, ErrCorrupt
		}
		res.Data, res.Rewritten = buf.Bytes(), true
	case "image/png":
		var buf bytes.Buffer
		enc := png.Encoder{CompressionLevel: png.DefaultCompression}
		if err := enc.Encode(&buf, img); err != nil {
			return nil, ErrCorrupt
		}
		res.Data, res.Rewritten = buf.Bytes(), true
	default: // webp
		res.Data = data
	}

	thumb, tw, th, err := makeThumb(img)
	if err != nil {
		return nil, ErrCorrupt
	}
	res.Thumb, res.ThumbWidth, res.ThumbHeight = thumb, tw, th
	return res, nil
}

// Dimensions đọc kích thước mà không giải mã toàn bộ ảnh.
func Dimensions(data []byte) (w, h int, err error) {
	ct := Sniff(data)
	if ct == "" {
		return 0, 0, ErrUnsupported
	}
	cfg, err := decodeConfig(ct, data)
	if err != nil {
		return 0, 0, ErrCorrupt
	}
	return cfg.Width, cfg.Height, nil
}

func decodeConfig(ct string, data []byte) (image.Config, error) {
	r := bytes.NewReader(data)
	switch ct {
	case "image/jpeg":
		return jpeg.DecodeConfig(r)
	case "image/png":
		return png.DecodeConfig(r)
	default:
		return webp.DecodeConfig(r)
	}
}

func decode(ct string, data []byte) (image.Image, error) {
	r := bytes.NewReader(data)
	switch ct {
	case "image/jpeg":
		return jpeg.Decode(r)
	case "image/png":
		return png.Decode(r)
	default:
		return webp.Decode(r)
	}
}

// flatten đưa ảnh về dạng không alpha (nền trắng) để mã hóa JPEG.
func flatten(img image.Image) image.Image {
	b := img.Bounds()
	dst := image.NewRGBA(image.Rect(0, 0, b.Dx(), b.Dy()))
	draw.Draw(dst, dst.Bounds(), &image.Uniform{C: color.White}, image.Point{}, draw.Src)
	draw.Draw(dst, dst.Bounds(), img, b.Min, draw.Over)
	return dst
}

func makeThumb(img image.Image) (data []byte, w, h int, err error) {
	b := img.Bounds()
	w, h = b.Dx(), b.Dy()
	if w > ThumbSide || h > ThumbSide {
		if w >= h {
			h = h * ThumbSide / w
			w = ThumbSide
		} else {
			w = w * ThumbSide / h
			h = ThumbSide
		}
		if w < 1 {
			w = 1
		}
		if h < 1 {
			h = 1
		}
	}
	dst := image.NewRGBA(image.Rect(0, 0, w, h))
	draw.Draw(dst, dst.Bounds(), &image.Uniform{C: color.White}, image.Point{}, draw.Src)
	xdraw.CatmullRom.Scale(dst, dst.Bounds(), img, b, xdraw.Over, nil)
	var buf bytes.Buffer
	if err := jpeg.Encode(&buf, dst, &jpeg.Options{Quality: thumbQual}); err != nil {
		return nil, 0, 0, err
	}
	return buf.Bytes(), w, h, nil
}

// jpegOrientation đọc thẻ Orientation (0x0112) trong EXIF của JPEG; 1 nếu không có hoặc không đọc được.
func jpegOrientation(b []byte) int {
	i := 2
	for i+4 <= len(b) && b[i] == 0xFF {
		marker := b[i+1]
		if marker == 0xDA || marker == 0xD9 { // bắt đầu dữ liệu ảnh
			break
		}
		n := int(b[i+2])<<8 | int(b[i+3])
		if n < 2 || i+2+n > len(b) {
			break
		}
		seg := b[i+4 : i+2+n]
		if marker == 0xE1 && len(seg) >= 14 && string(seg[:6]) == "Exif\x00\x00" {
			return exifOrientation(seg[6:])
		}
		i += 2 + n
	}
	return 1
}

func exifOrientation(t []byte) int {
	if len(t) < 8 {
		return 1
	}
	var u16 func([]byte) int
	var u32 func([]byte) int
	switch string(t[:2]) {
	case "II":
		u16 = func(p []byte) int { return int(p[0]) | int(p[1])<<8 }
		u32 = func(p []byte) int { return int(p[0]) | int(p[1])<<8 | int(p[2])<<16 | int(p[3])<<24 }
	case "MM":
		u16 = func(p []byte) int { return int(p[0])<<8 | int(p[1]) }
		u32 = func(p []byte) int { return int(p[0])<<24 | int(p[1])<<16 | int(p[2])<<8 | int(p[3]) }
	default:
		return 1
	}
	off := u32(t[4:8])
	if off < 8 || off+2 > len(t) {
		return 1
	}
	n := u16(t[off : off+2])
	for k := 0; k < n; k++ {
		e := off + 2 + k*12
		if e+12 > len(t) {
			break
		}
		if u16(t[e:e+2]) == 0x0112 {
			if v := u16(t[e+8 : e+10]); v >= 1 && v <= 8 {
				return v
			}
			return 1
		}
	}
	return 1
}

// orient áp dụng hướng xoay EXIF (1 đến 8) để ảnh hiển thị đúng sau khi bỏ metadata.
func orient(src image.Image, o int) image.Image {
	if o <= 1 || o > 8 {
		return src
	}
	b := src.Bounds()
	w, h := b.Dx(), b.Dy()
	swap := o >= 5
	dw, dh := w, h
	if swap {
		dw, dh = h, w
	}
	dst := image.NewNRGBA(image.Rect(0, 0, dw, dh))
	for y := 0; y < h; y++ {
		for x := 0; x < w; x++ {
			var nx, ny int
			switch o {
			case 2:
				nx, ny = w-1-x, y
			case 3:
				nx, ny = w-1-x, h-1-y
			case 4:
				nx, ny = x, h-1-y
			case 5:
				nx, ny = y, x
			case 6:
				nx, ny = h-1-y, x
			case 7:
				nx, ny = h-1-y, w-1-x
			case 8:
				nx, ny = y, w-1-x
			}
			dst.Set(nx, ny, src.At(b.Min.X+x, b.Min.Y+y))
		}
	}
	return dst
}
