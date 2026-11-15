package httpapi

import (
	"strconv"
	"time"

	"github.com/gin-gonic/gin"

	"masm/backend/internal/store"
)

// Hạn mức gợi ý AI (US-2.10): mặc định AI_DAILY_LIMIT (10) lượt mỗi người bán mỗi ngày, làm mới 00:00 giờ Việt Nam.

func (s *Server) quotaDefault() int {
	if s.cfg.AIDailyLimit > 0 {
		return s.cfg.AIDailyLimit
	}
	return 10
}

func (s *Server) myAIQuota(c *gin.Context) {
	now := time.Now()
	used, lim := s.repo.AIQuotaStatus(cur(c).ID, store.DayVN(now), s.quotaDefault())
	rem := lim - used
	if rem < 0 {
		rem = 0
	}
	c.JSON(200, gin.H{"used": used, "limit": lim, "remaining": rem, "resets_at": store.NextResetVN(now)})
}

func (s *Server) adminAIQuota(c *gin.Context) {
	def, rows := s.repo.AIQuotaTable(store.DayVN(time.Now()), s.quotaDefault())
	if rows == nil {
		rows = []store.AIQuotaRow{}
	}
	total := 0
	for _, r := range rows {
		total += r.Used
	}
	c.JSON(200, gin.H{"default_limit": def, "used_today": total, "items": rows})
}

// adminSetAIQuota: đặt hạn mức mặc định (không có user_id) hoặc hạn mức riêng cho một người bán.
func (s *Server) adminSetAIQuota(c *gin.Context) {
	var r struct {
		UserID string `json:"user_id"`
		Limit  *int   `json:"limit"`
	}
	if c.ShouldBindJSON(&r) != nil || r.Limit == nil {
		fail(c, 400, "bad_request", "Dữ liệu không hợp lệ.")
		return
	}
	if *r.Limit < 0 || *r.Limit > 10000 {
		fail(c, 422, "invalid_limit", "Hạn mức là số nguyên từ 0 đến 10.000.")
		return
	}
	scope := store.QuotaDefaultScope
	if r.UserID != "" {
		if _, err := s.repo.UserByID(r.UserID); err != nil {
			fail(c, 404, "not_found", "Không tìm thấy người dùng.")
			return
		}
		scope = r.UserID
	}
	if err := s.repo.SetAIQuota(scope, *r.Limit); err != nil {
		fail(c, 500, "internal", "Không lưu được hạn mức.")
		return
	}
	s.audit(c, "ai_quota.set", scope+"="+strconv.Itoa(*r.Limit))
	s.adminAIQuota(c)
}

// adminClearAIQuota: bỏ hạn mức riêng, người bán quay về hạn mức mặc định.
func (s *Server) adminClearAIQuota(c *gin.Context) {
	s.repo.ClearAIQuota(c.Param("user_id"))
	s.audit(c, "ai_quota.clear", c.Param("user_id"))
	s.adminAIQuota(c)
}
