package httpapi

import (
	"strings"
	"unicode/utf8"

	"github.com/gin-gonic/gin"

	"masm/backend/internal/store"
)

type profileReq struct {
	Name      *string `json:"name"`
	Phone     *string `json:"phone"`
	Address   *string `json:"address"`
	Bio       *string `json:"bio"`
	AvatarKey *string `json:"avatar_key"`
}

// updateMe sửa hồ sơ của chính mình (US-8.1). Email và vai trò không đổi ở đây.
func (s *Server) updateMe(c *gin.Context) {
	var r profileReq
	if c.ShouldBindJSON(&r) != nil {
		fail(c, 400, "bad_request", "Dữ liệu không hợp lệ.")
		return
	}
	u, err := s.repo.UserByID(cur(c).ID)
	if err != nil {
		fail(c, 404, "not_found", "Không tìm thấy tài khoản.")
		return
	}
	if r.Name != nil {
		n := strings.TrimSpace(*r.Name)
		if l := utf8.RuneCountInString(n); l < 2 || l > 60 {
			fail(c, 422, "invalid_name", "Tên cần từ 2 đến 60 ký tự.")
			return
		}
		u.Name = n
	}
	if r.Phone != nil {
		p := strings.ReplaceAll(strings.TrimSpace(*r.Phone), " ", "")
		if p != "" && !phoneRe.MatchString(p) {
			fail(c, 422, "invalid_phone", "Số điện thoại không hợp lệ.")
			return
		}
		u.Phone = p
	}
	if r.Address != nil {
		a := strings.TrimSpace(*r.Address)
		if utf8.RuneCountInString(a) > 200 {
			fail(c, 422, "invalid_address", "Địa chỉ tối đa 200 ký tự.")
			return
		}
		u.Address = a
	}
	if r.Bio != nil {
		b := strings.TrimSpace(*r.Bio)
		if utf8.RuneCountInString(b) > 300 {
			fail(c, 422, "invalid_bio", "Giới thiệu tối đa 300 ký tự.")
			return
		}
		u.Bio = b
	}
	if r.AvatarKey != nil {
		if *r.AvatarKey != "" && !ownsKeys(u.ID, []string{*r.AvatarKey}) {
			fail(c, 403, "invalid_image_key", "Ảnh không thuộc về tài khoản của bạn.")
			return
		}
		u.AvatarKey = *r.AvatarKey
	}
	if err := s.repo.UpdateUser(u); err != nil {
		fail(c, 500, "internal", "Không lưu được hồ sơ.")
		return
	}
	c.JSON(200, u)
}

// publicProfile: hồ sơ công khai của người bán. Không có email, số điện thoại, địa chỉ (US-8.2).
func (s *Server) publicProfile(c *gin.Context) {
	u, err := s.repo.UserByID(c.Param("id"))
	if err != nil || u.Status == "locked" || u.Role == store.RoleAdmin {
		fail(c, 404, "not_found", "Không tìm thấy người dùng.")
		return
	}
	items := s.repo.ListListings(store.ListFilter{SellerID: u.ID, Status: "active", Sort: "newest"})
	if items == nil {
		items = []store.Listing{}
	}
	reviews, sum := s.repo.ReviewsOf(u.ID, false)
	if reviews == nil {
		reviews = []store.Review{}
	}
	c.JSON(200, gin.H{
		"id": u.ID, "name": u.Name, "bio": u.Bio, "avatar_key": u.AvatarKey,
		"joined_at": u.CreatedAt, "listings": items, "rating": sum, "reviews": reviews,
	})
}
