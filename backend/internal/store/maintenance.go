package store

import (
	"context"
	"log/slog"
	"time"
)

// RunPurge dọn dữ liệu quá hạn lưu ngay khi khởi động rồi lặp lại mỗi `every` cho tới khi ctx kết thúc (C29).
// Nhiều bản backend cùng chạy thì cùng dọn; việc xóa theo điều kiện thời gian nên chạy trùng không gây hại.
func RunPurge(ctx context.Context, repo Repo, every time.Duration) {
	run := func() {
		r := repo.Purge(time.Now())
		if r != (PurgeResult{}) {
			slog.Info("dọn dữ liệu quá hạn", "drafts", r.Drafts, "ai_jobs", r.AIJobs, "suggestions", r.Suggestions, "tokens", r.Tokens)
		}
	}
	run()
	t := time.NewTicker(every)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			run()
		}
	}
}
