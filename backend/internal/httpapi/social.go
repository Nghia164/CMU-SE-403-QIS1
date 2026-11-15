package httpapi

import (
	"strings"
	"unicode/utf8"

	"github.com/gin-gonic/gin"

	"masm/backend/internal/store"
)

/* ---------- Yêu thích (US-8.5) ---------- */

func (s *Server) listFavorites(c *gin.Context) {
	out := s.repo.Favorites(cur(c).ID)
	if out == nil {
		out = []store.Listing{}
	}
	c.JSON(200, gin.H{"items": out})
}

func (s *Server) addFavorite(c *gin.Context) {
	l, err := s.repo.Listing(c.Param("listing_id"))
	if err != nil || l.Status == "removed" || l.Status == "hidden" || l.Status == "draft" {
		fail(c, 404, "not_found", "Không tìm thấy tin đăng.")
		return
	}
	if err := s.repo.AddFavorite(cur(c).ID, l.ID); err != nil {
		fail(c, 500, "internal", "Không lưu được yêu thích.")
		return
	}
	c.Status(204)
}

func (s *Server) removeFavorite(c *gin.Context) {
	s.repo.RemoveFavorite(cur(c).ID, c.Param("listing_id"))
	c.Status(204)
}

/* ---------- Đánh giá người bán (US-8.3) ---------- */

type reviewReq struct {
	Rating  int    `json:"rating"`
	Comment string `json:"comment"`
}

// createReview: người mua đánh giá người bán sau khi đơn hoàn tất, mỗi đơn một lần.
func (s *Server) createReview(c *gin.Context) {
	o, ok := s.ownOrder(c)
	if !ok {
		return
	}
	u := cur(c)
	if o.BuyerID != u.ID {
		fail(c, 403, "forbidden", "Chỉ người mua của đơn mới đánh giá được.")
		return
	}
	if o.Status != "delivered" {
		fail(c, 409, "order_not_completed", "Bạn chỉ đánh giá được sau khi đã nhận hàng.")
		return
	}
	var r reviewReq
	if c.ShouldBindJSON(&r) != nil || r.Rating < 1 || r.Rating > 5 {
		fail(c, 422, "invalid_rating", "Điểm đánh giá cần từ 1 đến 5 sao.")
		return
	}
	r.Comment = strings.TrimSpace(r.Comment)
	if utf8.RuneCountInString(r.Comment) > 500 {
		fail(c, 422, "invalid_comment", "Nhận xét tối đa 500 ký tự.")
		return
	}
	rv, err := s.repo.AddReview(store.Review{OrderID: o.ID, SellerID: o.SellerID, BuyerID: u.ID, BuyerName: u.Name, Rating: r.Rating, Comment: r.Comment})
	if err != nil {
		fail(c, 409, "already_reviewed", "Bạn đã đánh giá đơn này rồi.")
		return
	}
	s.notify(o.SellerID, "review_received", "Bạn nhận được một đánh giá mới", o.ListingTitle, "/profile/"+o.SellerID)
	c.JSON(201, rv)
}

// orderReview: người mua hoặc người bán của đơn xem đánh giá của đơn (404 nếu chưa có).
func (s *Server) orderReview(c *gin.Context) {
	o, ok := s.ownOrder(c)
	if !ok {
		return
	}
	rv, err := s.repo.ReviewOfOrder(o.ID)
	if err != nil || (rv.Hidden && cur(c).Role != store.RoleAdmin) {
		fail(c, 404, "not_found", "Đơn này chưa có đánh giá.")
		return
	}
	c.JSON(200, rv)
}

// adminSetReviewHidden: Admin ẩn hoặc hiện lại đánh giá vi phạm.
func (s *Server) adminSetReviewHidden(hide bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		if err := s.repo.SetReviewHidden(c.Param("id"), hide); err != nil {
			fail(c, 404, "not_found", "Không tìm thấy đánh giá.")
			return
		}
		act := "review.unhidden"
		if hide {
			act = "review.hidden"
		}
		s.audit(c, act, c.Param("id"))
		c.Status(204)
	}
}
