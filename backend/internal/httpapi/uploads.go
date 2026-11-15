package httpapi

import (
	"context"
	"errors"
	"fmt"
	"log"
	"strings"
	"time"

	"github.com/gin-gonic/gin"

	"masm/backend/internal/imageproc"
	"masm/backend/internal/storage"
	"masm/backend/internal/store"
)

const (
	maxImageBytes = 5 << 20
	presignTTL    = 10 * time.Minute
)

var imageExt = map[string]string{"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}

// uploadPrefix là thư mục riêng của từng người dùng; key ảnh phải nằm trong đó.
func uploadPrefix(userID string) string { return "uploads/" + userID + "/" }

type presignReq struct {
	ContentType string `json:"content_type"`
	Size        int64  `json:"size"`
}

// presignUpload cấp URL PUT để client tải ảnh thẳng lên R2, rồi gửi `key` vào /ai/jobs.
func (s *Server) presignUpload(c *gin.Context) {
	var r presignReq
	if c.ShouldBindJSON(&r) != nil {
		fail(c, 400, "bad_request", "Dữ liệu không hợp lệ.")
		return
	}
	ext, ok := imageExt[r.ContentType]
	if !ok {
		fail(c, 422, "invalid_type", "Chỉ nhận ảnh JPG, PNG hoặc WebP.")
		return
	}
	if r.Size <= 0 || r.Size > maxImageBytes {
		fail(c, 422, "invalid_size", "Mỗi ảnh tối đa 5 MB.")
		return
	}
	key := fmt.Sprintf("%s%s.%s", uploadPrefix(cur(c).ID), store.NewID("img_"), ext)
	url, err := s.storage.PresignPut(c.Request.Context(), key, r.ContentType, r.Size, presignTTL)
	if err != nil {
		fail(c, 503, "storage_unavailable", "Chưa thể tải ảnh lên lúc này. Bạn thử lại sau.")
		return
	}
	c.JSON(200, gin.H{
		"key": key, "upload_url": url, "method": "PUT",
		"headers":    gin.H{"Content-Type": r.ContentType},
		"expires_in": int(presignTTL.Seconds()),
	})
}

// ownsKeys kiểm tra mọi key ảnh thuộc về người dùng, tránh dùng ảnh của người khác.
func ownsKeys(userID string, keys []string) bool {
	p := uploadPrefix(userID)
	for _, k := range keys {
		if !strings.HasPrefix(k, p) || strings.Contains(k, "..") {
			return false
		}
	}
	return true
}

/* ---------- Hoàn tất tải lên: kiểm tra, làm sạch, tạo ảnh thu nhỏ (C23) ---------- */

var extType = map[string]string{"jpg": "image/jpeg", "png": "image/png", "webp": "image/webp"}

// thumbKey là khóa ảnh thu nhỏ của một ảnh: uploads/<uid>/<id>.jpg -> uploads/<uid>/<id>.thumb.jpg.
func thumbKey(key string) string {
	if i := strings.LastIndex(key, "."); i >= 0 {
		return key[:i] + ".thumb.jpg"
	}
	return key + ".thumb.jpg"
}

type completeReq struct {
	Key string `json:"key"`
}

// completeUpload được gọi sau khi client PUT ảnh lên R2. Backend đọc lại ảnh, quét mã độc (nếu cấu hình), xác định loại
// theo nội dung thật, giới hạn điểm ảnh, bỏ metadata (gồm vị trí GPS), ghi đè bản sạch và tạo ảnh thu nhỏ. Ảnh không hợp lệ bị xóa.
// Gọi lại với ảnh đã xử lý trả kết quả cũ mà không mã hóa lại (tránh giảm chất lượng).
func (s *Server) completeUpload(c *gin.Context) {
	if s.objects == nil {
		fail(c, 503, "storage_unavailable", "Chưa thể xử lý ảnh lúc này. Bạn thử lại sau.")
		return
	}
	u := cur(c)
	var r completeReq
	if c.ShouldBindJSON(&r) != nil || r.Key == "" {
		fail(c, 400, "bad_request", "Dữ liệu không hợp lệ.")
		return
	}
	if !ownsKeys(u.ID, []string{r.Key}) {
		fail(c, 403, "invalid_image_key", "Ảnh không thuộc về tài khoản của bạn.")
		return
	}
	ext := ""
	if i := strings.LastIndex(r.Key, "."); i >= 0 {
		ext = strings.ToLower(r.Key[i+1:])
	}
	declared, ok := extType[ext]
	if !ok {
		fail(c, 422, "invalid_type", "Chỉ nhận ảnh JPG, PNG hoặc WebP.")
		return
	}
	if !s.upLim.Allow("up:" + u.ID) {
		fail(c, 429, "rate_limited", "Bạn xử lý ảnh quá nhanh. Vui lòng đợi một chút.")
		return
	}
	ctx, cancel := context.WithTimeout(c.Request.Context(), 30*time.Second)
	defer cancel()
	tk := thumbKey(r.Key)

	// Đã xử lý rồi (có ảnh thu nhỏ): trả kết quả cũ.
	if done, err := s.objects.Exists(ctx, tk); err == nil && done {
		if data, err := s.objects.Get(ctx, r.Key, maxImageBytes); err == nil {
			if w, h, err := imageproc.Dimensions(data); err == nil {
				c.JSON(200, gin.H{"key": r.Key, "thumb_key": tk, "content_type": imageproc.Sniff(data), "width": w, "height": h, "size": len(data), "already_processed": true})
				return
			}
		}
	}

	data, err := s.objects.Get(ctx, r.Key, maxImageBytes)
	switch {
	case errors.Is(err, storage.ErrNotFound):
		fail(c, 404, "upload_missing", "Chưa thấy ảnh đã tải lên. Bạn tải ảnh lên rồi thử lại.")
		return
	case errors.Is(err, storage.ErrTooLarge):
		_ = s.objects.Delete(ctx, r.Key)
		fail(c, 422, "invalid_size", "Mỗi ảnh tối đa 5 MB.")
		return
	case err != nil:
		fail(c, 503, "storage_unavailable", "Chưa thể xử lý ảnh lúc này. Bạn thử lại sau.")
		return
	}

	sr, err := s.scanner.Scan(ctx, data)
	if err != nil { // đóng khi có lỗi: không cho qua tệp chưa quét được
		log.Printf("quét ảnh %s lỗi: %v", r.Key, err)
		fail(c, 503, "scan_unavailable", "Chưa kiểm tra được tệp lúc này. Bạn thử lại sau.")
		return
	}
	if sr.Infected {
		log.Printf("security: ảnh %s của user %s bị ClamAV báo %q", r.Key, u.ID, sr.Signature)
		_ = s.objects.Delete(ctx, r.Key)
		fail(c, 422, "malware_detected", "Tệp bị phát hiện chứa mã độc nên đã bị xóa.")
		return
	}

	res, err := imageproc.Process(data, declared)
	if err != nil {
		_ = s.objects.Delete(ctx, r.Key) // không để tệp chưa hợp lệ nằm lại trong kho
		code, msg := "invalid_image", "Không đọc được ảnh. Bạn chọn ảnh JPG, PNG hoặc WebP khác."
		switch {
		case errors.Is(err, imageproc.ErrMismatch):
			code, msg = "type_mismatch", "Loại tệp thật không khớp phần mở rộng. Bạn chọn lại ảnh."
		case errors.Is(err, imageproc.ErrTooLarge):
			code, msg = "image_too_large", "Ảnh có kích thước quá lớn (tối đa 12.000 điểm ảnh mỗi cạnh và 40 megapixel)."
		}
		fail(c, 422, code, msg)
		return
	}
	if res.Rewritten {
		if err := s.objects.Put(ctx, r.Key, res.ContentType, res.Data); err != nil {
			fail(c, 503, "storage_unavailable", "Chưa thể xử lý ảnh lúc này. Bạn thử lại sau.")
			return
		}
	}
	if err := s.objects.Put(ctx, tk, "image/jpeg", res.Thumb); err != nil {
		fail(c, 503, "storage_unavailable", "Chưa thể xử lý ảnh lúc này. Bạn thử lại sau.")
		return
	}
	c.JSON(200, gin.H{
		"key": r.Key, "thumb_key": tk, "content_type": res.ContentType, "width": res.Width, "height": res.Height,
		"size": len(res.Data), "thumb_size": len(res.Thumb), "thumb_width": res.ThumbWidth, "thumb_height": res.ThumbHeight,
	})
}

// requireVerifiedUploads bảo đảm mọi ảnh đã qua /uploads/complete (có ảnh thu nhỏ) trước khi dùng cho AI hoặc đăng tin,
// nhờ đó ảnh gửi sang Gemini đã được bỏ vị trí GPS. Không kiểm tra khi chưa cấu hình kho object.
func (s *Server) requireVerifiedUploads(c *gin.Context, keys []string) bool {
	if s.objects == nil {
		return true
	}
	for _, k := range keys {
		if ok, err := s.objects.Exists(c.Request.Context(), thumbKey(k)); err != nil || !ok {
			fail(c, 422, "upload_not_verified", "Ảnh chưa được xác nhận tải lên xong. Bạn tải lại ảnh rồi thử lại.")
			return false
		}
	}
	return true
}
