package httpapi

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"time"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"

	"masm/backend/internal/store"
)

// Quyền của chủ thể dữ liệu (C28; docs/PRIVACY-POLICY.md mục 8, docs/LEGAL-REVIEW.md mục 4).
// Rút lại đồng ý với Điều khoản và Chính sách nghĩa là không dùng dịch vụ nữa, nên được thực hiện bằng xóa tài khoản (DELETE /me);
// rút lại riêng thông báo đẩy làm bằng DELETE /me/devices.

// exportMe trả toàn bộ dữ liệu cá nhân của người dùng dưới dạng một tệp JSON (quyền được nhận bản sao).
func (s *Server) exportMe(c *gin.Context) {
	u := cur(c)
	listings := s.repo.ListListings(store.ListFilter{SellerID: u.ID, Status: "all", Sort: "newest"})
	orders := s.repo.OrdersOfUser(u.ID)
	var written []store.Review // đánh giá do người dùng viết (ở vai người mua)
	for _, o := range orders {
		if o.BuyerID == u.ID {
			if r, err := s.repo.ReviewOfOrder(o.ID); err == nil {
				written = append(written, r)
			}
		}
	}
	received, _ := s.repo.ReviewsOf(u.ID, false)
	notes, _ := s.repo.NotificationsOf(u.ID, 1000)
	type msgOut struct {
		ConversationID string    `json:"conversation_id"`
		ListingTitle   string    `json:"listing_title"`
		Body           string    `json:"body"`
		CreatedAt      time.Time `json:"created_at"`
	}
	var sent []msgOut
	for _, cv := range s.repo.ConversationsOf(u.ID) {
		for _, m := range s.repo.Messages(cv.ID, 1000) {
			if m.SenderID == u.ID {
				sent = append(sent, msgOut{cv.ID, cv.ListingTitle, m.Body, m.CreatedAt})
			}
		}
	}
	used, limit := s.repo.AIQuotaStatus(u.ID, store.DayVN(time.Now()), s.quotaDefault())
	devices := s.repo.DevicesOf(u.ID)
	for i := range devices { // token thiết bị là bí mật gửi push: chỉ nêu có hay không
		devices[i].Token = ""
	}
	s.audit(c, "user.export", u.ID)
	c.Header("Content-Disposition", fmt.Sprintf(`attachment; filename="masm-du-lieu-%s.json"`, u.ID))
	c.JSON(200, gin.H{
		"exported_at": time.Now().UTC(),
		"note":        "Bản sao dữ liệu cá nhân của bạn trên MASM. Mật khẩu chỉ lưu dạng băm nên không có trong tệp này.",
		"profile": gin.H{
			"id": u.ID, "name": u.Name, "email": u.Email, "role": u.Role, "status": u.Status, "created_at": u.CreatedAt,
			"phone": u.Phone, "address": u.Address, "bio": u.Bio, "avatar_key": u.AvatarKey,
			"terms_version": u.TermsVersion, "terms_accepted_at": u.TermsAcceptedAt, "age_confirmed_at": u.AgeConfirmedAt,
		},
		"listings":         listings,
		"orders":           orders,
		"reviews_written":  written,
		"reviews_received": received,
		"favorites":        s.repo.Favorites(u.ID),
		"drafts":           s.repo.DraftsOf(u.ID),
		"messages_sent":    sent,
		"notifications":    notes,
		"devices":          devices,
		"ai_usage_today":   gin.H{"used": used, "limit": limit},
	})
}

// deleteMe xóa tài khoản bằng cách ẩn danh. Cần nhập lại mật khẩu; từ chối khi còn đơn đang xử lý.
func (s *Server) deleteMe(c *gin.Context) {
	u := cur(c)
	var r struct {
		Password string `json:"password"`
	}
	if c.ShouldBindJSON(&r) != nil || r.Password == "" {
		fail(c, 422, "password_required", "Nhập mật khẩu để xác nhận xóa tài khoản.")
		return
	}
	if u.Role == store.RoleAdmin {
		fail(c, 403, "admin_cannot_delete", "Tài khoản Admin không tự xóa được.")
		return
	}
	if bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(r.Password)) != nil {
		fail(c, 401, "bad_credentials", "Mật khẩu chưa đúng.")
		return
	}
	// Khóa ảnh cần xóa khỏi kho: lấy trước khi ẩn danh (sau đó khóa ảnh của tin bị xóa khỏi CSDL).
	keys := []string{}
	if u.AvatarKey != "" {
		keys = append(keys, u.AvatarKey)
	}
	for _, l := range s.repo.ListListings(store.ListFilter{SellerID: u.ID, Status: "all", Sort: "newest"}) {
		keys = append(keys, l.ImageKeys...)
	}
	if err := s.repo.AnonymizeUser(u.ID); err != nil {
		if errors.Is(err, store.ErrConflict) {
			fail(c, 409, "open_orders", "Bạn còn đơn đang xử lý (đã thanh toán hoặc đang giao). Hoàn tất các đơn đó rồi xóa tài khoản.")
			return
		}
		fail(c, 500, "internal", "Không xóa được tài khoản. Bạn thử lại sau.")
		return
	}
	s.audit(c, "user.deleted", u.ID) // chỉ ghi mã người dùng, không ghi thông tin cá nhân
	s.invalidateListings(c.Request.Context())
	if s.objects != nil && len(keys) > 0 {
		go func() {
			ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
			defer cancel()
			for _, k := range keys {
				for _, key := range []string{k, store.ThumbKey(k)} {
					if err := s.objects.Delete(ctx, key); err != nil {
						slog.Warn("xóa ảnh của tài khoản đã xóa thất bại", "key", key, "err", err)
					}
				}
			}
		}()
	}
	c.Status(204)
}
