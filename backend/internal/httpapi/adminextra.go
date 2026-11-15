package httpapi

import (
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"

	"masm/backend/internal/store"
)

// adminAuditLogs: nhật ký quản trị chỉ-ghi-thêm (không có API sửa hoặc xóa). Mới nhất trước.
func (s *Server) adminAuditLogs(c *gin.Context) {
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "100"))
	if limit < 1 || limit > 500 {
		limit = 100
	}
	out := s.repo.Audits(limit)
	if out == nil {
		out = []store.AuditLog{}
	}
	c.JSON(200, gin.H{"items": out})
}

// adminAIStats: thống kê chất lượng AI (tỉ lệ thành công, độ tin cậy trung bình).
func (s *Server) adminAIStats(c *gin.Context) { c.JSON(200, s.repo.AIStats()) }

// adminListingAI: bản AI gợi ý và bản người bán đã đăng của một tin, để Admin đối chiếu.
func (s *Server) adminListingAI(c *gin.Context) {
	l, err := s.repo.Listing(c.Param("id"))
	if err != nil {
		fail(c, 404, "not_found", "Không tìm thấy tin đăng.")
		return
	}
	var jobs []store.AIJob
	for _, a := range s.repo.AuditsByTarget(l.ID + ": ") {
		if a.Action != "listing.ai_job" {
			continue
		}
		if j, err := s.repo.Job(strings.TrimPrefix(a.Target, l.ID+": ")); err == nil && j.Result != nil {
			jobs = append(jobs, j)
		}
	}
	if jobs == nil {
		jobs = []store.AIJob{}
	}
	c.JSON(200, gin.H{"published": l, "ai_jobs": jobs})
}
