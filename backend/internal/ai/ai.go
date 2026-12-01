// Package ai: Backend KHÔNG chạy AI nặng. Nó tạo job, trả job_id, rồi AI Service xử lý bất đồng bộ.
// AI Service không truy cập CSDL trực tiếp (chỉ qua Database Access Gateway).
package ai

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"time"

	"masm/backend/internal/breaker"
	"masm/backend/internal/store"
)

type Input struct {
	ImageKeys []string `json:"image_keys"`
	Hint      string   `json:"hint"`
	Category  string   `json:"category"`
	Condition string   `json:"condition"`
	JobID     string   `json:"-"` // gửi qua header X-Job-Id để AI Service lưu bằng chứng giá qua Gateway
}

// Client là cổng gọi AI Service. Mọi gợi ý chỉ là đề xuất; người bán duyệt trước khi đăng.
type Client interface {
	Suggest(ctx context.Context, in Input) (*store.AIResult, error)
}

// HTTPClient gọi AI Service (Python) qua HTTP nội bộ, theo docs/AI-CONTRACT.md.
type HTTPClient struct {
	BaseURL string
	Token   string // AI_SERVICE_TOKEN, gửi dạng Bearer
	HTTP    *http.Client
	Retries int           // số lần thử tối đa khi lỗi tạm (mặc định 3, QA-A1)
	Backoff time.Duration // giãn cách lần đầu, nhân đôi mỗi lần
	// PollInterval là chu kỳ hỏi tiến độ job (mặc định 700ms).
	PollInterval time.Duration

	br *breaker.Breaker // ngắt mạch khi AI Service lỗi liên tiếp (nil = tắt)
}

func NewHTTPClient(url, token string) *HTTPClient {
	return &HTTPClient{BaseURL: url, Token: token, HTTP: &http.Client{Timeout: 60 * time.Second}, Retries: 3, Backoff: 500 * time.Millisecond,
		br: breaker.New("ai-service", 5, 30*time.Second)}
}

// retryable: lỗi mạng, 429 và 5xx là lỗi tạm; 4xx khác không thử lại. 504 là ngoại lệ: AI Service trả 504 khi đã quá
// hạn chót của pipeline (hoặc proxy hết thời gian chờ), thử lại chỉ chờ thêm và đốt hạn mức Gemini (R12).
func retryableStatus(s int) bool { return s == 429 || (s >= 500 && s != 504) }

type httpErr struct {
	status    int
	retryable bool
}

// errCircuitOpen: AI Service vừa lỗi liên tiếp nên không gọi nữa trong thời gian chờ. Không thử lại.
var errCircuitOpen = &httpErr{status: 503, retryable: false}

func (e *httpErr) Error() string { return fmt.Sprintf("ai service trả về %d", e.status) }

func (c *HTTPClient) Suggest(ctx context.Context, in Input) (*store.AIResult, error) {
	attempts := c.Retries
	if attempts < 1 {
		attempts = 1
	}
	delay := c.Backoff
	var err error
	for i := 0; i < attempts; i++ {
		var res *store.AIResult
		res, err = c.once(ctx, in)
		if err == nil {
			return res, nil
		}
		var he *httpErr
		if errors.As(err, &he) && !he.retryable {
			return nil, err
		}
		if i == attempts-1 {
			break
		}
		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		case <-time.After(delay):
		}
		delay *= 2
	}
	return nil, err
}

func (c *HTTPClient) once(ctx context.Context, in Input) (*store.AIResult, error) {
	body, _ := json.Marshal(in)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.BaseURL+"/v1/suggest", bytes.NewReader(body))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	if c.Token != "" {
		req.Header.Set("Authorization", "Bearer "+c.Token)
	}
	if in.JobID != "" {
		req.Header.Set("X-Job-Id", in.JobID)
		req.Header.Set("X-Trace-Id", in.JobID)
	}
	resp, err := c.send(req)
	if err != nil {
		if err == errCircuitOpen {
			return nil, err
		}
		return nil, &httpErr{status: 0, retryable: true}
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		s := resp.StatusCode
		return nil, &httpErr{status: s, retryable: retryableStatus(s)}
	}
	var out store.AIResult
	if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
		return nil, err
	}
	return &out, nil
}

// ProgressClient là Client có thể báo tiến độ thật từng bước (AI Service: POST /v1/jobs rồi GET /v1/jobs/{id}).
type ProgressClient interface {
	Client
	SuggestWithProgress(ctx context.Context, in Input, onProgress func(steps []store.AIStep, progress int)) (*store.AIResult, error)
}

type remoteJob struct {
	ID       string          `json:"id"`
	Status   string          `json:"status"`
	Progress int             `json:"progress"`
	Steps    []store.AIStep  `json:"steps"`
	Result   *store.AIResult `json:"result"`
	Error    json.RawMessage `json:"error"`
}

func (c *HTTPClient) do(ctx context.Context, method, path string, payload any, out any) (int, error) {
	var body io.Reader
	if payload != nil {
		b, _ := json.Marshal(payload)
		body = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.BaseURL+path, body)
	if err != nil {
		return 0, err
	}
	req.Header.Set("Content-Type", "application/json")
	if c.Token != "" {
		req.Header.Set("Authorization", "Bearer "+c.Token)
	}
	if in, ok := payload.(*Input); ok && in != nil && in.JobID != "" {
		req.Header.Set("X-Job-Id", in.JobID)
		req.Header.Set("X-Trace-Id", in.JobID)
	}
	resp, err := c.send(req)
	if err != nil {
		if err == errCircuitOpen {
			return 0, err
		}
		return 0, &httpErr{status: 0, retryable: true}
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 300 {
		return resp.StatusCode, &httpErr{status: resp.StatusCode, retryable: retryableStatus(resp.StatusCode)}
	}
	return resp.StatusCode, json.NewDecoder(resp.Body).Decode(out)
}

// SuggestWithProgress tạo job ở AI Service rồi hỏi tiến độ định kỳ cho tới khi xong. Lỗi tạo job được thử lại như Suggest;
// bước lỗi được giữ nguyên trạng thái do AI Service báo để UI đánh dấu đúng chỗ.
func (c *HTTPClient) SuggestWithProgress(ctx context.Context, in Input, onProgress func([]store.AIStep, int)) (*store.AIResult, error) {
	var created remoteJob
	delay := c.Backoff
	attempts := c.Retries
	if attempts < 1 {
		attempts = 1
	}
	var err error
	for i := 0; i < attempts; i++ {
		_, err = c.do(ctx, http.MethodPost, "/v1/jobs", &in, &created)
		var he *httpErr
		if err == nil || (errors.As(err, &he) && !he.retryable) {
			break
		}
		if i < attempts-1 {
			select {
			case <-ctx.Done():
				return nil, ctx.Err()
			case <-time.After(delay):
			}
			delay *= 2
		}
	}
	if err != nil {
		return nil, err
	}
	interval := c.PollInterval
	if interval <= 0 {
		interval = 700 * time.Millisecond
	}
	failures := 0
	for {
		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		case <-time.After(interval):
		}
		var j remoteJob
		if _, err := c.do(ctx, http.MethodGet, "/v1/jobs/"+created.ID, nil, &j); err != nil {
			if failures++; failures >= 5 { // mất kết nối kéo dài thì bỏ cuộc
				return nil, err
			}
			continue
		}
		failures = 0
		if len(j.Steps) > 0 && onProgress != nil {
			onProgress(j.Steps, j.Progress)
		}
		switch j.Status {
		case "SUCCEEDED":
			if j.Result == nil {
				return nil, errors.New("ai service không trả kết quả")
			}
			return j.Result, nil
		case "FAILED":
			return nil, &httpErr{status: 502, retryable: false}
		}
	}
}

// ContentRequest/ContentResult: "Tạo lại" chỉ phần nội dung (UC.09, US-2.5), không chạy lại định giá và không trừ lượt.
type ContentRequest struct {
	Product      store.AIProduct `json:"product"`
	PriceOptimal int64           `json:"price_optimal"`
	Variant      int             `json:"variant"`
}

type ContentResult struct {
	Titles       []string `json:"titles"`
	Descriptions []string `json:"descriptions"`
	Hashtags     []string `json:"hashtags"`
	PostTime     string   `json:"post_time,omitempty"`
}

// Regenerator là Client có thể tạo lại nội dung (AI Service: POST /v1/content/regenerate).
type Regenerator interface {
	Regenerate(ctx context.Context, req ContentRequest) (*ContentResult, error)
}

func (c *HTTPClient) Regenerate(ctx context.Context, req ContentRequest) (*ContentResult, error) {
	var out ContentResult
	if _, err := c.do(ctx, http.MethodPost, "/v1/content/regenerate", req, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

// Regenerate của Stub trả nội dung giả lập khác nhau theo variant.
func (Stub) Regenerate(_ context.Context, req ContentRequest) (*ContentResult, error) {
	name := req.Product.Name
	if name == "" {
		name = "Sản phẩm đã qua sử dụng"
	}
	return &ContentResult{
		Titles:       []string{fmt.Sprintf("%s, bản gợi ý %d", name, req.Variant)},
		Descriptions: []string{"Sản phẩm đã qua sử dụng, hoạt động bình thường. Bạn xem kỹ ảnh và hỏi thêm trước khi mua."},
		Hashtags:     []string{"#dođu", "#thanhly"},
	}, nil
}

// ListingDoc là nội dung tin gửi AI Service để sinh embedding phục vụ tìm tin tương tự (B10).
type ListingDoc struct {
	ListingID   string   `json:"listing_id"`
	Title       string   `json:"title"`
	Description string   `json:"description"`
	Category    string   `json:"category"`
	Condition   string   `json:"condition"`
	Hashtags    []string `json:"hashtags"`
}

// Indexer là Client có thể nhờ AI Service sinh embedding cho tin (AI Service: POST /v1/embeddings/listing,
// vector được AI Service lưu qua Database Access Gateway).
type Indexer interface {
	IndexListing(ctx context.Context, d ListingDoc) error
}

// IndexListing thử lại khi lỗi tạm (mạng, 429, 5xx), giãn cách tăng dần như Suggest.
func (c *HTTPClient) IndexListing(ctx context.Context, d ListingDoc) error {
	attempts := c.Retries
	if attempts < 1 {
		attempts = 1
	}
	delay := c.Backoff
	var err error
	for i := 0; i < attempts; i++ {
		var out map[string]any
		_, err = c.do(ctx, http.MethodPost, "/v1/embeddings/listing", d, &out)
		var he *httpErr
		if err == nil || (errors.As(err, &he) && !he.retryable) {
			return err
		}
		if i == attempts-1 {
			break
		}
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(delay):
		}
		delay *= 2
	}
	return err
}

// IndexListing của Stub không làm gì (không có AI Service).
func (Stub) IndexListing(context.Context, ListingDoc) error { return nil }

// Stub là AI giả lập để dev khi chưa có AI Service.
type Stub struct{}

func (Stub) Suggest(_ context.Context, in Input) (*store.AIResult, error) {
	name := in.Hint
	if name == "" {
		name = "Sản phẩm đã qua sử dụng"
	}
	return &store.AIResult{
		Titles: []string{name + ", tình trạng " + lower(in.Condition), name + " giá tốt, bán nhanh"},
		Descriptions: []string{
			"Sản phẩm đã qua sử dụng, hoạt động bình thường. Vui lòng xem kỹ ảnh và hỏi thêm trước khi mua.",
		},
		Hashtags: []string{"#dođu", "#thanhly"},
		Quick:    1300000, Optimal: 1450000, Confidence: 82,
		Basis: "Dựa trên 6 tin tương tự trong 30 ngày gần nhất (dữ liệu giả lập).",
		Sources: []store.PriceSource{
			{Source: "Chợ Tốt", Title: "Sản phẩm tương tự", Price: 1300000, Condition: "Tốt"},
			{Source: "Facebook", Title: "Sản phẩm tương tự", Price: 1600000, Condition: "Như mới"},
		},
	}, nil
}

func lower(s string) string {
	if s == "" {
		return "tốt"
	}
	b := []rune(s)
	if b[0] >= 'A' && b[0] <= 'Z' {
		b[0] += 'a' - 'A'
	}
	return string(b)
}
