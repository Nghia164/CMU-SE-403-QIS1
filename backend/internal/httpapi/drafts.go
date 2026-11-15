package httpapi

import (
	"encoding/json"

	"github.com/gin-gonic/gin"

	"masm/backend/internal/store"
)

const maxDraftJSON = 64 * 1024

type draftReq struct {
	JobID     string          `json:"job_id"`
	ImageKeys []string        `json:"image_keys"`
	AI        json.RawMessage `json:"ai"`
	Form      json.RawMessage `json:"form"`
}

// saveDraft tạo (POST /drafts) hoặc ghi đè (PUT /drafts/:id) bản nháp của wizard.
func (s *Server) saveDraft(c *gin.Context) {
	var r draftReq
	if c.ShouldBindJSON(&r) != nil {
		fail(c, 400, "bad_request", "Dữ liệu không hợp lệ.")
		return
	}
	if len(r.AI) > maxDraftJSON || len(r.Form) > maxDraftJSON || len(r.ImageKeys) > 5 {
		fail(c, 422, "draft_too_large", "Bản nháp quá lớn.")
		return
	}
	u := cur(c)
	if !ownsKeys(u.ID, r.ImageKeys) {
		fail(c, 403, "invalid_image_key", "Ảnh không thuộc về tài khoản của bạn.")
		return
	}
	if r.JobID != "" {
		if j, err := s.repo.Job(r.JobID); err != nil || j.SellerID != u.ID {
			fail(c, 422, "invalid_job", "Mã job không hợp lệ.")
			return
		}
	}
	d, err := s.repo.SaveDraft(store.Draft{ID: c.Param("id"), SellerID: u.ID, JobID: r.JobID, ImageKeys: r.ImageKeys, AI: r.AI, Form: r.Form})
	if err != nil {
		fail(c, 404, "not_found", "Không tìm thấy bản nháp.")
		return
	}
	code := 200
	if c.Request.Method == "POST" {
		code = 201
	}
	c.JSON(code, d)
}

func (s *Server) listDrafts(c *gin.Context) {
	out := s.repo.DraftsOf(cur(c).ID)
	if out == nil {
		out = []store.Draft{}
	}
	c.JSON(200, gin.H{"items": out})
}

func (s *Server) getDraft(c *gin.Context) {
	d, err := s.repo.Draft(cur(c).ID, c.Param("id"))
	if err != nil {
		fail(c, 404, "not_found", "Không tìm thấy bản nháp.")
		return
	}
	c.JSON(200, d)
}

func (s *Server) deleteDraft(c *gin.Context) {
	s.repo.DeleteDraft(cur(c).ID, c.Param("id"))
	c.Status(204)
}
