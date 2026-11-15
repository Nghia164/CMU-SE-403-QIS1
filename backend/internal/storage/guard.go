package storage

import (
	"context"
	"errors"
	"time"

	"masm/backend/internal/breaker"
)

// Guard bọc Objects bằng ngắt mạch (G9): R2 lỗi liên tiếp thì các lần đọc, ghi sau trả lỗi ngay trong 30 giây.
// Không có object và object quá lớn là câu trả lời bình thường của R2, không tính là lỗi.
type Guard struct {
	O Objects
	B *breaker.Breaker
}

func NewGuard(o Objects) *Guard { return &Guard{O: o, B: breaker.New("r2", 5, 30*time.Second)} }

func isOutage(err error) bool {
	return !(errors.Is(err, ErrNotFound) || errors.Is(err, ErrTooLarge) || errors.Is(err, context.Canceled))
}

func (g *Guard) Get(ctx context.Context, key string, maxBytes int64) (b []byte, err error) {
	err = g.B.Do(func() error { var e error; b, e = g.O.Get(ctx, key, maxBytes); return e }, isOutage)
	return
}

func (g *Guard) Put(ctx context.Context, key, contentType string, data []byte) error {
	return g.B.Do(func() error { return g.O.Put(ctx, key, contentType, data) }, isOutage)
}

func (g *Guard) Delete(ctx context.Context, key string) error {
	return g.B.Do(func() error { return g.O.Delete(ctx, key) }, isOutage)
}

func (g *Guard) Exists(ctx context.Context, key string) (ok bool, err error) {
	err = g.B.Do(func() error { var e error; ok, e = g.O.Exists(ctx, key); return e }, isOutage)
	return
}
