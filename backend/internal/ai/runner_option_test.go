package ai

import (
	"context"
	"testing"
	"time"

	"masm/backend/internal/store"
)

// stuckClient chặn tới khi ctx hết hạn, như AI Service treo.
type stuckClient struct{ Stub }

func (stuckClient) Suggest(ctx context.Context, _ Input) (*store.AIResult, error) {
	<-ctx.Done()
	return nil, ctx.Err()
}

func TestRunnerJobTimeoutIsConfigurable(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	repo := store.NewMemory()
	r := NewRunner(ctx, repo, stuckClient{}, NewMemQueue(), time.Millisecond, 0, WithJobTimeout(150*time.Millisecond))
	if r.jobTimeout != 150*time.Millisecond {
		t.Fatalf("jobTimeout = %v", r.jobTimeout)
	}
	j, err := r.Enqueue("seller", Input{ImageKeys: []string{"k"}})
	if err != nil {
		t.Fatal(err)
	}
	deadline := time.Now().Add(3 * time.Second)
	for time.Now().Before(deadline) {
		got, _ := repo.Job(j.ID)
		if got.Status == "FAILED" {
			return // 0 worker được nâng lên 1 và job bị cắt đúng hạn cấu hình
		}
		time.Sleep(20 * time.Millisecond)
	}
	t.Fatal("job treo không bị cắt theo jobTimeout")
}

func TestRunnerDefaultJobTimeout(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	r := NewRunner(ctx, store.NewMemory(), Stub{}, NewMemQueue(), time.Millisecond, 1)
	if r.jobTimeout != defaultJobTimeout || defaultJobTimeout < 95*time.Second {
		t.Fatalf("jobTimeout mặc định = %v, phải >= hạn chót AI Service (55 s) + một lần gọi LLM (40 s)", r.jobTimeout)
	}
}
