package ai

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"

	"masm/backend/internal/store"
)

func TestHTTPClientIndexListingSendsDocAndToken(t *testing.T) {
	var got ListingDoc
	var auth, path string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		auth, path = r.Header.Get("Authorization"), r.URL.Path
		_ = json.NewDecoder(r.Body).Decode(&got)
		w.Write([]byte(`{"listing_id":"l1","dim":768,"model":"fake"}`))
	}))
	defer srv.Close()
	c := NewHTTPClient(srv.URL, "tok")
	d := ListingDoc{ListingID: "l1", Title: "Xe đạp", Description: "tốt", Category: "xe", Condition: "Tốt", Hashtags: []string{"#xedap"}}
	if err := c.IndexListing(context.Background(), d); err != nil {
		t.Fatal(err)
	}
	if auth != "Bearer tok" || path != "/v1/embeddings/listing" || got.ListingID != "l1" || got.Title != "Xe đạp" || len(got.Hashtags) != 1 {
		t.Fatalf("auth=%q path=%q got=%+v", auth, path, got)
	}
}

func TestHTTPClientIndexListingRetriesTransientOnly(t *testing.T) {
	var n int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if atomic.AddInt32(&n, 1) < 3 {
			w.WriteHeader(503)
			return
		}
		w.Write([]byte(`{}`))
	}))
	defer srv.Close()
	c := NewHTTPClient(srv.URL, "")
	c.Backoff = time.Millisecond
	if err := c.IndexListing(context.Background(), ListingDoc{ListingID: "a"}); err != nil || n != 3 {
		t.Fatalf("err=%v n=%d", err, n)
	}

	var m int32
	bad := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { atomic.AddInt32(&m, 1); w.WriteHeader(404) }))
	defer bad.Close()
	c = NewHTTPClient(bad.URL, "")
	c.Backoff = time.Millisecond
	if err := c.IndexListing(context.Background(), ListingDoc{ListingID: "a"}); err == nil || m != 1 {
		t.Fatalf("lỗi 404 không được thử lại: err=%v m=%d", err, m)
	}
}

type recClient struct {
	Stub
	docs chan ListingDoc
	err  error
}

func (r *recClient) IndexListing(_ context.Context, d ListingDoc) error {
	r.docs <- d
	return r.err
}

func TestRunnerIndexListingRunsInBackground(t *testing.T) {
	rc := &recClient{docs: make(chan ListingDoc, 1)}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	r := NewRunner(ctx, store.NewMemory(), rc, NewMemQueue(), time.Millisecond, 1)
	done := r.IndexListing(store.Listing{ID: "l1", Title: "Xe đạp", Category: "xe", Condition: "Tốt", Hashtags: []string{"#a"}})
	select {
	case <-done:
	case <-time.After(2 * time.Second):
		t.Fatal("không chạy")
	}
	d := <-rc.docs
	if d.ListingID != "l1" || d.Title != "Xe đạp" || d.Category != "xe" || d.Condition != "Tốt" || len(d.Hashtags) != 1 {
		t.Fatalf("doc = %+v", d)
	}
}

func TestRunnerIndexListingSwallowsErrorsAndStubIsNoop(t *testing.T) {
	rc := &recClient{docs: make(chan ListingDoc, 1), err: errors.New("AI Service lỗi")}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	done := NewRunner(ctx, store.NewMemory(), rc, NewMemQueue(), time.Millisecond, 1).IndexListing(store.Listing{ID: "l1", Title: "x"})
	select {
	case <-done: // lỗi chỉ ghi log, không panic, không chặn
	case <-time.After(2 * time.Second):
		t.Fatal("bị chặn")
	}
	select {
	case <-NewRunner(ctx, store.NewMemory(), Stub{}, NewMemQueue(), time.Millisecond, 1).IndexListing(store.Listing{ID: "l2", Title: "y"}):
	case <-time.After(time.Second):
		t.Fatal("Stub phải trả ngay")
	}
}
