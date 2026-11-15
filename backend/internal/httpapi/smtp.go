package httpapi

import (
	"crypto/tls"
	"fmt"
	"mime"
	"net"
	"net/mail"
	"net/smtp"
	"strings"
	"time"
)

// SMTPMailer gửi email qua SMTP (STARTTLS tự bật nếu máy chủ hỗ trợ, do net/smtp xử lý).
type SMTPMailer struct {
	Addr, User, Pass, From string // Addr dạng host:port
	Timeout                time.Duration // tổng thời gian cho một lần gửi (mặc định 15 giây); máy chủ treo không được giữ request mãi
}

func (m SMTPMailer) Send(to, subject, body string) error {
	var auth smtp.Auth
	if m.User != "" {
		auth = smtp.PlainAuth("", m.User, m.Pass, strings.Split(m.Addr, ":")[0])
	}
	// Lệnh MAIL FROM chỉ nhận địa chỉ trần; tên hiển thị chỉ nằm trong header From.
	envelope := m.From
	if a, err := mail.ParseAddress(m.From); err == nil {
		envelope = a.Address
	}
	return m.send(auth, envelope, to, buildMessage(m.From, to, subject, body))
}

// send làm lại các bước của smtp.SendMail nhưng có hạn chót cho cả kết nối (G9): net/smtp không có timeout.
func (m SMTPMailer) send(auth smtp.Auth, from, to string, msg []byte) error {
	limit := m.Timeout
	if limit <= 0 {
		limit = 15 * time.Second
	}
	host, _, err := net.SplitHostPort(m.Addr)
	if err != nil {
		return err
	}
	conn, err := net.DialTimeout("tcp", m.Addr, limit/3)
	if err != nil {
		return err
	}
	_ = conn.SetDeadline(time.Now().Add(limit))
	c, err := smtp.NewClient(conn, host)
	if err != nil {
		conn.Close()
		return err
	}
	defer c.Close()
	if ok, _ := c.Extension("STARTTLS"); ok {
		if err := c.StartTLS(&tls.Config{ServerName: host}); err != nil {
			return err
		}
	}
	if auth != nil {
		if err := c.Auth(auth); err != nil {
			return err
		}
	}
	if err := c.Mail(from); err != nil {
		return err
	}
	if err := c.Rcpt(to); err != nil {
		return err
	}
	w, err := c.Data()
	if err != nil {
		return err
	}
	if _, err := w.Write(msg); err != nil {
		return err
	}
	if err := w.Close(); err != nil {
		return err
	}
	return c.Quit()
}

// buildMessage dựng thư UTF-8; chặn xuống dòng trong header để không bị chèn header.
func buildMessage(from, to, subject, body string) []byte {
	clean := func(s string) string { return strings.NewReplacer("\r", "", "\n", "").Replace(s) }
	return []byte(fmt.Sprintf("From: %s\r\nTo: %s\r\nSubject: %s\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n%s\r\n",
		clean(from), clean(to), mime.QEncoding.Encode("utf-8", clean(subject)), body))
}
