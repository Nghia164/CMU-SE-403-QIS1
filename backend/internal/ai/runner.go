package ai

import (
	"context"
	"log"
	"errors"
	"sync/atomic"
	"time"

	"masm/backend/internal/store"
)

// Runner nhận job, đẩy vào hàng đợi và để các worker xử lý bất đồng bộ.
type Runner struct {
	repo  store.Repo
	ai    Client
	delay time.Duration
	queue Queue

	jobTimeout time.Duration // thời gian tối đa một job được chiếm worker (mặc định defaultJobTimeout)

	succeeded, failed atomic.Int64 // job đã xong, cho /metrics
}

// Stats trả số job thành công, số job lỗi và độ dài hàng đợi (-1 nếu không đọc được).
func (r *Runner) Stats(ctx context.Context) (succeeded, failed, queued int64) {
	queued = -1
	if n, err := r.queue.Len(ctx); err == nil {
		queued = n
	}
	return r.succeeded.Load(), r.failed.Load(), queued
}

// defaultJobTimeout phải lớn hơn hạn chót của AI Service (DEADLINE_SECONDS, mặc định 55 giây) cộng một lần gọi LLM
// (timeout 40 giây): nếu nhỏ hơn thì backend bỏ cuộc trong khi AI Service vẫn chạy tiếp và đốt hạn mức Gemini.
const defaultJobTimeout = 2 * time.Minute

// RunnerOption chỉnh Runner khi tạo (tùy chọn, không bắt buộc).
type RunnerOption func(*Runner)

// WithJobTimeout đặt thời gian tối đa một job được chiếm worker (AI_JOB_TIMEOUT).
func WithJobTimeout(d time.Duration) RunnerOption {
	return func(r *Runner) {
		if d > 0 {
			r.jobTimeout = d
		}
	}
}

// NewRunner chạy `workers` worker (tối thiểu 1) cho tới khi ctx bị huỷ.
func NewRunner(ctx context.Context, repo store.Repo, c Client, q Queue, stepDelay time.Duration, workers int, opts ...RunnerOption) *Runner {
	r := &Runner{repo: repo, ai: c, delay: stepDelay, queue: q, jobTimeout: defaultJobTimeout}
	for _, o := range opts {
		o(r)
	}
	if workers < 1 {
		workers = 1
	}
	for i := 0; i < workers; i++ {
		go r.work(ctx)
	}
	return r
}

// Enqueue tạo job, trả ngay (không chờ AI).
func (r *Runner) Enqueue(sellerID string, in Input) (store.AIJob, error) {
	j := store.AIJob{
		ID: store.NewID("job_"), SellerID: sellerID, Status: "QUEUED", CreatedAt: time.Now(),
		Steps: []store.AIStep{
			{Label: "Nhận diện sản phẩm", Status: "pending"},
			{Label: "Tìm giá tham khảo", Status: "pending"},
			{Label: "Định giá", Status: "pending"},
			{Label: "Soạn nội dung tin", Status: "pending"},
		},
	}
	r.repo.SaveJob(j)
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	if err := r.queue.Push(ctx, task{j.ID, in}); err != nil {
		j.Status, j.Error = "FAILED", "Hàng đợi AI đang bận."
		r.repo.SaveJob(j)
		return j, err
	}
	return j, nil
}

// IndexListing nhờ AI Service sinh embedding cho tin, chạy nền và không bao giờ chặn hay làm hỏng thao tác của
// người bán: lỗi chỉ được ghi log (tin vẫn đăng bình thường; tin thiếu vector được sinh bù bằng backfill).
// Trả kênh đóng khi xong để test chờ được; bình thường người gọi bỏ qua.
func (r *Runner) IndexListing(l store.Listing) <-chan struct{} {
	done := make(chan struct{})
	ix, ok := r.ai.(Indexer)
	if !ok {
		close(done)
		return done
	}
	doc := ListingDoc{ListingID: l.ID, Title: l.Title, Description: l.Description, Category: l.Category, Condition: l.Condition, Hashtags: l.Hashtags}
	go func() {
		defer close(done)
		ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
		defer cancel()
		if err := ix.IndexListing(ctx, doc); err != nil {
			log.Printf("embedding tin %s: %v", doc.ListingID, err)
		}
	}()
	return done
}

// Regenerate tạo lại nội dung; lỗi nếu client AI hiện tại không hỗ trợ.
func (r *Runner) Regenerate(ctx context.Context, req ContentRequest) (*ContentResult, error) {
	g, ok := r.ai.(Regenerator)
	if !ok {
		return nil, errors.New("client AI không hỗ trợ tạo lại nội dung")
	}
	return g.Regenerate(ctx, req)
}

func (r *Runner) work(ctx context.Context) {
	for {
		t, err := r.queue.Pop(ctx)
		if err != nil {
			return
		}
		r.run(t)
	}
}
func (r *Runner) run(t task) {
	j, err := r.repo.Job(t.JobID)
	if err != nil {
		return
	}
	j.Status = "RUNNING"
	ctx, cancel := context.WithTimeout(context.Background(), r.jobTimeout)
	defer cancel()

	type out struct {
		res *store.AIResult
		err error
	}
	in := t.In
	in.JobID = t.JobID
	var o out
	if pc, ok := r.ai.(ProgressClient); ok {
		// AI Service thật: tiến độ lấy từ job của nó, bước lỗi được đánh dấu đúng chỗ.
		o.res, o.err = pc.SuggestWithProgress(ctx, in, func(steps []store.AIStep, progress int) {
			j.Steps, j.Progress = steps, progress
			r.repo.SaveJob(j)
		})
	} else {
		// AI giả lập: chạy song song và hiển thị bước theo nhịp cố định.
		ch := make(chan out, 1)
		go func() { res, err := r.ai.Suggest(ctx, in); ch <- out{res, err} }()
		for i := range j.Steps {
			j.Steps[i].Status = "running"
			r.repo.SaveJob(j)
			time.Sleep(r.delay)
			j.Steps[i].Status = "done"
			j.Progress = (i + 1) * 100 / len(j.Steps)
			r.repo.SaveJob(j)
		}
		o = <-ch
	}
	if o.err != nil {
		j.Status, j.Error = "FAILED", "Không tạo được gợi ý. Bạn có thể đăng tin thủ công."
		// Chỉ bước đang chạy (hoặc bước chờ đầu tiên) mới là bước lỗi; các bước sau vẫn chờ.
		marked := false
		for i := range j.Steps {
			if j.Steps[i].Status == "done" || marked {
				continue
			}
			j.Steps[i].Status, marked = "error", true
		}
	} else {
		j.Status, j.Result, j.Progress = "SUCCEEDED", o.res, 100
	}
	r.repo.SaveJob(j)
	if j.Status == "FAILED" {
		r.failed.Add(1)
	} else {
		r.succeeded.Add(1)
	}
	if j.Status == "FAILED" { // lỗi do hệ thống thì hoàn lại lượt AI (US-2.10)
		r.repo.RefundAI(j.SellerID, store.DayVN(j.CreatedAt))
	}
	if j.Status == "SUCCEEDED" {
		r.repo.AddNotification(store.Notification{UserID: j.SellerID, Kind: "ai_done", Title: "AI đã soạn xong gợi ý", Body: "Bạn xem lại và chỉnh sửa trước khi đăng.", Link: "/sell?job=" + j.ID})
	}
}
