package push

import (
	"context"
	"errors"
	"time"

	"masm/backend/internal/breaker"
)

// GuardedSender bọc Sender bằng ngắt mạch (G9): Expo Push Service lỗi liên tiếp thì bỏ qua việc đẩy ngay trong 60 giây.
// Thông báo vẫn nằm trong ứng dụng; chỉ thông báo đẩy bị bỏ (không có hàng đợi thử lại).
type GuardedSender struct {
	S Sender
	B *breaker.Breaker
}

func NewGuardedSender(s Sender) GuardedSender {
	return GuardedSender{S: s, B: breaker.New("expo-push", 5, 60*time.Second)}
}

func (g GuardedSender) Send(ctx context.Context, msgs []Message) (invalid []string, err error) {
	err = g.B.Do(func() error {
		var e error
		invalid, e = g.S.Send(ctx, msgs)
		return e
	}, func(e error) bool { return !errors.Is(e, context.Canceled) })
	return invalid, err
}
