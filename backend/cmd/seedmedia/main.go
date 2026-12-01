// seedmedia tải bộ ảnh mẫu của dữ liệu trình diễn (nhúng sẵn trong backend) lên Cloudflare R2, khóa seed/<tên>.jpg, để các tin
// demo hiện ảnh khi chạy với R2 (MEDIA_BASE_URL trỏ tới bucket). Idempotent: chạy lại chỉ ghi đè cùng nội dung.
//
//	set -a; . infra/.env; set +a
//	go run ./cmd/seedmedia
package main

import (
	"context"
	"fmt"
	"os"
	"time"

	"masm/backend/internal/config"
	"masm/backend/internal/devmedia"
	"masm/backend/internal/storage"
)

func main() {
	cfg := config.Load()
	if cfg.R2AccountID == "" || cfg.R2Bucket == "" || cfg.R2AccessKeyID == "" || cfg.R2SecretKey == "" {
		fmt.Fprintln(os.Stderr, "Thiếu R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID hoặc R2_SECRET_ACCESS_KEY (nạp infra/.env trước).")
		os.Exit(2)
	}
	r2, err := storage.NewR2(storage.R2Config{AccountID: cfg.R2AccountID, AccessKeyID: cfg.R2AccessKeyID, SecretAccessKey: cfg.R2SecretKey, Bucket: cfg.R2Bucket})
	if err != nil {
		fmt.Fprintln(os.Stderr, "R2:", err)
		os.Exit(1)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
	defer cancel()
	start := time.Now()
	n, err := devmedia.UploadSeed(ctx, 8, r2.Put)
	fmt.Printf("đã tải %d ảnh mẫu lên bucket %s trong %s\n", n, cfg.R2Bucket, time.Since(start).Round(time.Second))
	if err != nil {
		fmt.Fprintln(os.Stderr, "lỗi:", err)
		os.Exit(1)
	}
}
