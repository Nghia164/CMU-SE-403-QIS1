package httpapi

import (
	"fmt"
	"strings"
	"unicode/utf8"

	"github.com/gin-gonic/gin"

	"masm/backend/internal/store"
)

// ownListing lấy tin thuộc về người đang đăng nhập; trả false (đã trả lỗi) nếu không phải.
func (s *Server) ownListing(c *gin.Context) (store.Listing, bool) {
	l, err := s.repo.Listing(c.Param("id"))
	if err != nil || l.SellerID != cur(c).ID {
		fail(c, 404, "not_found", "Không tìm thấy tin đăng.")
		return l, false
	}
	return l, true
}

// myListings: danh sách tin của người bán ở mọi trạng thái (US-3.1).
func (s *Server) myListings(c *gin.Context) {
	st := c.DefaultQuery("status", "all")
	c.JSON(200, gin.H{"items": s.repo.ListListings(store.ListFilter{SellerID: cur(c).ID, Status: st, Sort: "newest"})})
}

type updateListingReq struct {
	Title       *string   `json:"title"`
	Description *string   `json:"description"`
	Price       *int64    `json:"price"`
	Condition   *string   `json:"condition"`
	Location    *string   `json:"location"`
	Hashtags    *[]string `json:"hashtags"`
	ImageKeys   *[]string `json:"image_keys"`
}

// updateMyListing sửa tin đang đăng hoặc đang ẩn. Tin đã bán hoặc đã bị Admin gỡ thì không sửa (US-3.2).
func (s *Server) updateMyListing(c *gin.Context) {
	l, ok := s.ownListing(c)
	if !ok {
		return
	}
	if l.Status != "active" && l.Status != "hidden" {
		fail(c, 409, "listing_locked", "Tin ở trạng thái này không thể sửa.")
		return
	}
	var r updateListingReq
	if c.ShouldBindJSON(&r) != nil {
		fail(c, 400, "bad_request", "Dữ liệu không hợp lệ.")
		return
	}
	var changed []string
	if r.Title != nil {
		t := strings.TrimSpace(*r.Title)
		if n := utf8.RuneCountInString(t); n < 5 || n > 120 {
			fail(c, 422, "invalid_title", "Tiêu đề cần từ 5 đến 120 ký tự.")
			return
		}
		l.Title = t
		changed = append(changed, "title")
	}
	if r.Description != nil {
		d := strings.TrimSpace(*r.Description)
		if utf8.RuneCountInString(d) > 2000 {
			fail(c, 422, "invalid_description", "Mô tả tối đa 2000 ký tự.")
			return
		}
		l.Description = d
		changed = append(changed, "description")
	}
	if r.Price != nil {
		if *r.Price <= 0 || *r.Price > 1_000_000_000 {
			fail(c, 422, "invalid_price", "Giá cần lớn hơn 0 và nhỏ hơn 1.000.000.000 ₫.")
			return
		}
		if *r.Price != l.Price {
			changed = append(changed, fmt.Sprintf("price %d->%d", l.Price, *r.Price))
		}
		l.Price = *r.Price
	}
	if r.Condition != nil {
		if !conditions[*r.Condition] {
			fail(c, 422, "invalid_condition", "Tình trạng không hợp lệ.")
			return
		}
		l.Condition = *r.Condition
		changed = append(changed, "condition")
	}
	if r.Location != nil {
		l.Location = strings.TrimSpace(*r.Location)
		changed = append(changed, "location")
	}
	if r.Hashtags != nil {
		h := *r.Hashtags
		if len(h) > 10 {
			h = h[:10]
		}
		l.Hashtags = h
		changed = append(changed, "hashtags")
	}
	if r.ImageKeys != nil {
		if !s.checkListingImages(c, *r.ImageKeys) {
			return
		}
		l.ImageKeys = *r.ImageKeys
		changed = append(changed, "images")
	}
	if len(changed) == 0 {
		c.JSON(200, l)
		return
	}
	if err := s.repo.UpdateListing(l); err != nil {
		fail(c, 500, "internal", "Không lưu được thay đổi.")
		return
	}
	s.audit(c, "listing.edited", l.ID+": "+strings.Join(changed, ", "))
	s.invalidateListings(c.Request.Context())
	if r.Title != nil || r.Description != nil || r.Condition != nil || r.Hashtags != nil {
		s.runner.IndexListing(l) // nội dung đổi thì sinh lại embedding (B10)
	}
	c.JSON(200, l)
}

// setMyListingHidden ẩn (active -> hidden) hoặc hiện lại (hidden -> active).
func (s *Server) setMyListingHidden(hide bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		l, ok := s.ownListing(c)
		if !ok {
			return
		}
		from, to, act := "hidden", "active", "listing.unhidden"
		if hide {
			from, to, act = "active", "hidden", "listing.hidden"
		}
		if l.Status != from {
			fail(c, 409, "invalid_state", "Trạng thái tin không cho phép thao tác này.")
			return
		}
		l.Status = to
		_ = s.repo.UpdateListing(l)
		s.audit(c, act, l.ID)
		s.invalidateListings(c.Request.Context())
		c.JSON(200, l)
	}
}

// withdrawMyListing: người bán gỡ tin. Tin đã bán thì chặn vì đơn đã tạo (US-3.2).
func (s *Server) withdrawMyListing(c *gin.Context) {
	l, ok := s.ownListing(c)
	if !ok {
		return
	}
	if l.Status == "sold" {
		fail(c, 409, "listing_sold", "Tin đã bán, không thể gỡ.")
		return
	}
	if l.Status != "active" && l.Status != "hidden" {
		fail(c, 409, "invalid_state", "Trạng thái tin không cho phép thao tác này.")
		return
	}
	l.Status = "removed"
	_ = s.repo.UpdateListing(l)
	s.audit(c, "listing.withdrawn", l.ID)
	s.invalidateListings(c.Request.Context())
	c.JSON(200, l)
}

// listingHistory: lịch sử sửa, ẩn, gỡ của một tin do chính người bán sở hữu.
func (s *Server) listingHistory(c *gin.Context) {
	l, ok := s.ownListing(c)
	if !ok {
		return
	}
	type row struct {
		Action string `json:"action"`
		Detail string `json:"detail"`
		At     any    `json:"at"`
	}
	out := []row{}
	for _, a := range s.repo.AuditsByTarget(l.ID) {
		out = append(out, row{a.Action, strings.TrimPrefix(strings.TrimPrefix(a.Target, l.ID), ": "), a.CreatedAt})
	}
	c.JSON(200, gin.H{"items": out})
}

// listingSuggestions: các gợi ý AI đã dùng cho tin này, kèm nội dung tin hiện tại để so sánh bản AI với bản đã đăng (US-2.8).
func (s *Server) listingSuggestions(c *gin.Context) {
	l, ok := s.ownListing(c)
	if !ok {
		return
	}
	type row struct {
		JobID     string        `json:"job_id"`
		CreatedAt any           `json:"created_at"`
		Result    *store.AIResult `json:"result"`
	}
	out := []row{}
	for _, a := range s.repo.AuditsByTarget(l.ID + ": ") {
		if a.Action != "listing.ai_job" {
			continue
		}
		jobID := strings.TrimPrefix(a.Target, l.ID+": ")
		if j, err := s.repo.Job(jobID); err == nil && j.SellerID == l.SellerID && j.Result != nil {
			out = append(out, row{jobID, j.CreatedAt, j.Result})
		}
	}
	c.JSON(200, gin.H{"items": out, "published": l})
}
