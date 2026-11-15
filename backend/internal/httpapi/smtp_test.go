package httpapi

import (
	"net"
	"strings"
	"testing"
	"time"
)

func TestBuildMessageBlocksHeaderInjection(t *testing.T) {
	msg := string(buildMessage("MASM <no-reply@masm.vn>", "a@b.vn\r\nBcc: evil@x.vn", "Đặt lại mật khẩu", "nội dung"))
	if strings.Contains(msg, "\r\nBcc:") {
		t.Fatalf("bị chèn header:\n%s", msg)
	}
	if !strings.Contains(msg, "Subject: =?utf-8?q?") || !strings.HasSuffix(msg, "nội dung\r\n") {
		t.Fatalf("thư sai định dạng:\n%s", msg)
	}
}

func TestSMTPSendTimesOutOnHungServer(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	go func() { // chấp nhận kết nối nhưng không bao giờ chào lại
		for {
			c, err := ln.Accept()
			if err != nil {
				return
			}
			defer c.Close()
		}
	}()
	m := SMTPMailer{Addr: ln.Addr().String(), From: "a@b.vn", Timeout: 600 * time.Millisecond}
	start := time.Now()
	if err := m.Send("x@y.vn", "s", "b"); err == nil {
		t.Fatal("máy chủ treo phải trả lỗi")
	}
	if d := time.Since(start); d > 3*time.Second {
		t.Fatalf("gửi thư không có hạn chót: mất %v", d)
	}
}
