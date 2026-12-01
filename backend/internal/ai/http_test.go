package ai

import (
	"context"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"

	"masm/backend/internal/store"
)

func TestHTTPClientSendsTokenAndJobID(t *testing.T) {
	var auth, job string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		auth, job = r.Header.Get("Authorization"), r.Header.Get("X-Job-Id")
		w.Write([]byte(`{"titles":["a"],"price_quick":1,"price_optimal":2,"confidence":80,"product":{"name":"x","wear":"Tốt"},"warnings":["few_samples"],"post_time":"tối"}`))
	}))
	defer srv.Close()
	c := NewHTTPClient(srv.URL, "tok")
	res, err := c.Suggest(context.Background(), Input{ImageKeys: []string{"k"}, JobID: "job1"})
	if err != nil {
		t.Fatal(err)
	}
	if auth != "Bearer tok" || job != "job1" {
		t.Fatalf("header sai: %q %q", auth, job)
	}
	if res.Product == nil || res.Product.Name != "x" || len(res.Warnings) != 1 || res.PostTime != "tối" {
		t.Fatalf("không đọc được trường mở rộng: %+v", res)
	}
}

func TestHTTPClientRetriesTransientErrors(t *testing.T) {
	var n int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if atomic.AddInt32(&n, 1) < 3 {
			w.WriteHeader(502)
			return
		}
		w.Write([]byte(`{"titles":["a"]}`))
	}))
	defer srv.Close()
	c := NewHTTPClient(srv.URL, "")
	c.Backoff = time.Millisecond
	if _, err := c.Suggest(context.Background(), Input{ImageKeys: []string{"k"}}); err != nil {
		t.Fatalf("phải thành công ở lần thứ 3: %v", err)
	}
	if n != 3 {
		t.Fatalf("số lần gọi = %d", n)
	}
}

func TestHTTPClientDoesNotRetryClientErrors(t *testing.T) {
	var n int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		atomic.AddInt32(&n, 1)
		w.WriteHeader(422)
	}))
	defer srv.Close()
	c := NewHTTPClient(srv.URL, "")
	c.Backoff = time.Millisecond
	if _, err := c.Suggest(context.Background(), Input{ImageKeys: []string{"k"}}); err == nil {
		t.Fatal("phải lỗi")
	}
	if n != 1 {
		t.Fatalf("lỗi 422 không được thử lại, số lần gọi = %d", n)
	}
}

func TestHTTPClientGivesUpAfterRetries(t *testing.T) {
	var n int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		atomic.AddInt32(&n, 1)
		w.WriteHeader(503)
	}))
	defer srv.Close()
	c := NewHTTPClient(srv.URL, "")
	c.Backoff = time.Millisecond
	if _, err := c.Suggest(context.Background(), Input{ImageKeys: []string{"k"}}); err == nil || n != 3 {
		t.Fatalf("err=%v n=%d", err, n)
	}
}

func TestSuggestWithProgressPollsJob(t *testing.T) {
	var polls int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			w.WriteHeader(202)
			w.Write([]byte(`{"id":"j1","status":"QUEUED"}`))
			return
		}
		if atomic.AddInt32(&polls, 1) < 2 {
			w.Write([]byte(`{"id":"j1","status":"RUNNING","progress":25,"steps":[{"label":"Nhận diện sản phẩm","status":"running"}]}`))
			return
		}
		w.Write([]byte(`{"id":"j1","status":"SUCCEEDED","progress":100,"steps":[{"label":"Nhận diện sản phẩm","status":"done"}],"result":{"titles":["a"],"price_optimal":2}}`))
	}))
	defer srv.Close()
	c := NewHTTPClient(srv.URL, "tok")
	c.PollInterval = time.Millisecond
	seen := 0
	res, err := c.SuggestWithProgress(context.Background(), Input{ImageKeys: []string{"k"}}, func(_ []store.AIStep, _ int) { seen++ })
	if err != nil || res.Optimal != 2 || seen != 2 {
		t.Fatalf("res=%+v err=%v seen=%d", res, err, seen)
	}
}

func TestSuggestWithProgressReportsFailure(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			w.WriteHeader(202)
			w.Write([]byte(`{"id":"j1","status":"QUEUED"}`))
			return
		}
		w.Write([]byte(`{"id":"j1","status":"FAILED","steps":[{"label":"x","status":"error"}],"error":{"code":"llm_failed"}}`))
	}))
	defer srv.Close()
	c := NewHTTPClient(srv.URL, "")
	c.PollInterval = time.Millisecond
	if _, err := c.SuggestWithProgress(context.Background(), Input{ImageKeys: []string{"k"}}, nil); err == nil {
		t.Fatal("phải lỗi khi job FAILED")
	}
}

// R12: 504 nghĩa là AI Service đã quá hạn chót; thử lại chỉ chờ thêm và đốt hạn mức, nên không thử lại.
func TestHTTPClientDoesNotRetryGatewayTimeout(t *testing.T) {
	var n int32
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		atomic.AddInt32(&n, 1)
		w.WriteHeader(504)
	}))
	defer srv.Close()
	c := NewHTTPClient(srv.URL, "")
	c.Backoff = time.Millisecond
	if _, err := c.Suggest(context.Background(), Input{ImageKeys: []string{"k"}}); err == nil {
		t.Fatal("phải lỗi")
	}
	if n != 1 {
		t.Fatalf("lỗi 504 không được thử lại, số lần gọi = %d", n)
	}
}

func TestRetryableStatus(t *testing.T) {
	for s, want := range map[int]bool{200: false, 400: false, 422: false, 429: true, 500: true, 502: true, 503: true, 504: false} {
		if retryableStatus(s) != want {
			t.Fatalf("retryableStatus(%d) = %v, muốn %v", s, !want, want)
		}
	}
}

