package store

import (
	"encoding/json"
	"strings"
)

// MediaBaseURL là địa chỉ công khai phục vụ ảnh (tên miền CDN gắn với bucket R2, ví dụ https://img.example.vn).
// Đặt ở cmd/api từ MEDIA_BASE_URL; rỗng thì API không trả URL ảnh và giao diện dùng biểu tượng theo danh mục.
var MediaBaseURL string

// ThumbKey là khóa ảnh thu nhỏ: uploads/<uid>/<id>.jpg -> uploads/<uid>/<id>.thumb.jpg (khớp /uploads/complete).
func ThumbKey(key string) string {
	if i := strings.LastIndexByte(key, '.'); i > 0 {
		return key[:i] + ".thumb.jpg"
	}
	return key + ".thumb.jpg"
}

// ListingImage là một ảnh của tin: URL ảnh đầy đủ và ảnh thu nhỏ.
type ListingImage struct {
	URL      string `json:"url"`
	ThumbURL string `json:"thumb_url"`
}

// MarshalJSON thêm `images` (URL dựng từ khóa ảnh) cho mọi nơi trả Listing ra ngoài.
func (l Listing) MarshalJSON() ([]byte, error) {
	type plain Listing
	keys := l.ImageKeys
	if keys == nil {
		keys = []string{}
	}
	l.ImageKeys = keys
	imgs := make([]ListingImage, 0, len(keys))
	if base := strings.TrimRight(MediaBaseURL, "/"); base != "" {
		for _, k := range keys {
			imgs = append(imgs, ListingImage{URL: base + "/" + k, ThumbURL: base + "/" + ThumbKey(k)})
		}
	}
	return json.Marshal(struct {
		plain
		Images []ListingImage `json:"images"`
	}{plain(l), imgs})
}
