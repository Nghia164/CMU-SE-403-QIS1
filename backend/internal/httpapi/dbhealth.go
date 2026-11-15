package httpapi

import (
	"context"
	"log/slog"
	"time"

	"github.com/gin-gonic/gin"
)

// Khi CSDL không kết nối được, các hàm đọc của kho (danh sách tin, giỏ, đơn, thông báo...) chỉ ghi log và trả danh sách rỗng,
// nên người dùng thấy "không có gì" kèm mã 200, và kết quả rỗng còn bị cache 30 giây (H4, 2026-11-15). Bộ giám sát này ping CSDL
// định kỳ; khi hỏng, mọi API trả 503 `db_unavailable` ngay (không chờ timeout, không cache) cho tới khi CSDL trở lại.
var (
	dbCheckEvery = 2 * time.Second
	dbCheckLimit = time.Second
)

// StartDBMonitor chạy nền tới khi ctx kết thúc. Hai lần ping hỏng liên tiếp mới coi là hỏng (tránh chập chờn một lần).
func (s *Server) StartDBMonitor(ctx context.Context) {
	p := s.repo
	go func() {
		fails := 0
		t := time.NewTicker(dbCheckEvery)
		defer t.Stop()
		for {
			c, cancel := context.WithTimeout(ctx, dbCheckLimit)
			err := p.Ping(c)
			cancel()
			switch {
			case err == nil:
				if s.dbDown.Swap(false) {
					slog.Info("CSDL đã trở lại")
				}
				fails = 0
			default:
				if fails++; fails >= 2 && !s.dbDown.Swap(true) {
					slog.Error("CSDL không kết nối được, API trả 503", "err", err)
				}
			}
			select {
			case <-ctx.Done():
				return
			case <-t.C:
			}
		}
	}()
}

// requireDB trả 503 ngay khi bộ giám sát báo CSDL hỏng.
func (s *Server) requireDB() gin.HandlerFunc {
	return func(c *gin.Context) {
		if s.dbDown.Load() {
			c.Header("Retry-After", "5")
			fail(c, 503, "db_unavailable", "Hệ thống đang bảo trì kết nối dữ liệu. Bạn vui lòng thử lại sau ít phút.")
			return
		}
		c.Next()
	}
}
