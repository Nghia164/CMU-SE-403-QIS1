package httpapi

import (
	"errors"
	"net/textproto"
	"testing"

	"masm/backend/internal/breaker"
)

type failMailer struct {
	err   error
	calls int
}

func (f *failMailer) Send(_, _, _ string) error { f.calls++; return f.err }

func TestGuardedMailerOpensOnOutageButNotOnRejectedRecipient(t *testing.T) {
	rej := &failMailer{err: &textproto.Error{Code: 550, Msg: "no such user"}}
	g := NewGuardedMailer(rej)
	for i := 0; i < 20; i++ {
		_ = g.Send("a@b.c", "s", "b")
	}
	if rej.calls != 20 {
		t.Fatalf("lỗi từ chối người nhận không được mở mạch: gọi %d/20", rej.calls)
	}

	down := &failMailer{err: errors.New("dial tcp: i/o timeout")}
	g = NewGuardedMailer(down)
	for i := 0; i < 5; i++ {
		_ = g.Send("a@b.c", "s", "b")
	}
	if err := g.Send("a@b.c", "s", "b"); !errors.Is(err, breaker.ErrOpen) {
		t.Fatalf("sau 5 lỗi mạng phải ErrOpen, nhận %v", err)
	}
	if down.calls != 5 {
		t.Fatalf("mạch mở thì không gọi SMTP nữa, nhưng đã gọi %d lần", down.calls)
	}
}
