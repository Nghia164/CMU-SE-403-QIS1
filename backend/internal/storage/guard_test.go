package storage

import (
	"context"
	"errors"
	"testing"

	"masm/backend/internal/breaker"
)

type flaky struct {
	Objects
	err   error
	calls int
}

func (f *flaky) Get(context.Context, string, int64) ([]byte, error) { f.calls++; return nil, f.err }

func TestGuardIgnoresNotFoundButOpensOnOutage(t *testing.T) {
	nf := &flaky{err: ErrNotFound}
	g := NewGuard(nf)
	for i := 0; i < 20; i++ {
		_, _ = g.Get(context.Background(), "k", 10)
	}
	if nf.calls != 20 {
		t.Fatalf("ErrNotFound không được mở mạch: %d/20", nf.calls)
	}
	down := &flaky{err: errors.New("connection refused")}
	g = NewGuard(down)
	for i := 0; i < 5; i++ {
		_, _ = g.Get(context.Background(), "k", 10)
	}
	if _, err := g.Get(context.Background(), "k", 10); !errors.Is(err, breaker.ErrOpen) || down.calls != 5 {
		t.Fatalf("phải ErrOpen sau 5 lỗi (err=%v calls=%d)", err, down.calls)
	}
}
