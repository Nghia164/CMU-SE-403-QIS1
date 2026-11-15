package httpapi

import (
	"github.com/gin-gonic/gin"

	"masm/backend/internal/push"
)

type deviceReq struct {
	Token    string `json:"token"`
	Platform string `json:"platform"`
}

// registerDevice lưu token thông báo đẩy của thiết bị hiện tại (F6). Gọi lại nhiều lần vẫn an toàn.
func (s *Server) registerDevice(c *gin.Context) {
	var in deviceReq
	if c.ShouldBindJSON(&in) != nil || !push.ValidToken(in.Token) || (in.Platform != "android" && in.Platform != "ios") {
		fail(c, 422, "invalid_device", "Thông tin thiết bị không hợp lệ.")
		return
	}
	s.repo.SaveDevice(cur(c).ID, in.Token, in.Platform)
	c.Status(204)
}

// unregisterDevice bỏ token khi đăng xuất, để thiết bị không nhận thông báo của tài khoản cũ.
func (s *Server) unregisterDevice(c *gin.Context) {
	var in deviceReq
	if c.ShouldBindJSON(&in) != nil || in.Token == "" {
		fail(c, 422, "invalid_device", "Thông tin thiết bị không hợp lệ.")
		return
	}
	s.repo.RemoveDevice(cur(c).ID, in.Token)
	c.Status(204)
}
