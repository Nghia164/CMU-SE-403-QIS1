package httpapi

import (
	"errors"
	"net/textproto"
	"time"

	"masm/backend/internal/breaker"
)

// GuardedMailer bọc một Mailer bằng ngắt mạch (G9): SMTP treo hoặc sập thì 5 lần lỗi liên tiếp sẽ làm các lần gửi sau
// thất bại ngay trong 60 giây thay vì mỗi lần chờ hết 15 giây. Phản hồi từ chối của máy chủ (mã 5xx, ví dụ địa chỉ
// không tồn tại) là lỗi của dữ liệu chứ không phải máy chủ hỏng, nên không tính.
type GuardedMailer struct {
	M Mailer
	B *breaker.Breaker
}

func NewGuardedMailer(m Mailer) GuardedMailer {
	return GuardedMailer{M: m, B: breaker.New("smtp", 5, 60*time.Second)}
}

func (g GuardedMailer) Send(to, subject, body string) error {
	return g.B.Do(func() error { return g.M.Send(to, subject, body) }, func(err error) bool {
		var pe *textproto.Error
		return !(errors.As(err, &pe) && pe.Code >= 500)
	})
}
