package httpapi

import (
	"crypto/rand"
	"encoding/hex"
	"regexp"

	"github.com/gin-gonic/gin"
)

const ctxRequestID = "request_id"

var safeID = regexp.MustCompile(`^[A-Za-z0-9._-]{8,64}$`)

// requestID gán mã yêu cầu (nhận X-Request-Id hợp lệ từ Nginx/Cloudflare, nếu không thì tự sinh),
// trả lại qua header và đưa vào mọi lỗi để truy vết (US-7.3, US-7.4).
func requestID() gin.HandlerFunc {
	return func(c *gin.Context) {
		id := c.GetHeader("X-Request-Id")
		if !safeID.MatchString(id) {
			b := make([]byte, 8)
			_, _ = rand.Read(b)
			id = hex.EncodeToString(b)
		}
		c.Set(ctxRequestID, id)
		c.Header("X-Request-Id", id)
		c.Next()
	}
}
