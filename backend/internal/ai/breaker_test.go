package ai

import (
	"context"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"
)

func TestHTTPClientFailsFastWhenAIServiceDown(t *testing.T) {
	var hits atomic.Int32
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		hits.Add(1)
		w.WriteHeader(http.StatusInternalServerError)
	}))
	defer ts.Close()
	c := NewHTTPClient(ts.URL, "tok")
	c.Retries, c.Backoff = 1, time.Millisecond
	for i := 0; i < 5; i++ {
		_, _ = c.Suggest(context.Background(), Input{})
	}
	before := hits.Load()
	if _, err := c.Suggest(context.Background(), Input{}); err != errCircuitOpen {
		t.Fatalf("mạch mở phải trả errCircuitOpen, nhận %v", err)
	}
	if hits.Load() != before {
		t.Fatal("mạch mở thì không được gọi AI Service")
	}
}
