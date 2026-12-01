package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/redis/go-redis/v9"

	"masm/backend/internal/ai"
	"masm/backend/internal/config"
	"masm/backend/internal/devmedia"
	"masm/backend/internal/httpapi"
	"masm/backend/internal/notify"
	"masm/backend/internal/push"
	"masm/backend/internal/probe"
	"masm/backend/internal/scan"
	"masm/backend/internal/storage"
	"masm/backend/internal/store"
	"masm/backend/migrations"
)

func main() {
	if probe.Requested(os.Args) {
		os.Exit(probe.Run(probe.PortFromEnv("PORT", "8080")))
	}
	cfg := config.Load()
	if os.Getenv("GIN_MODE") == "" {
		gin.SetMode(gin.ReleaseMode)
	}
	if os.Getenv("JWT_SECRET") == "" {
		log.Println("CẢNH BÁO: đang dùng JWT_SECRET mặc định, chỉ dành cho dev.")
	}

	var repo store.Repo
	if cfg.DatabaseURL != "" {
		pg, err := store.NewPostgres(context.Background(), cfg.DatabaseURL, migrations.FS)
		if err != nil {
			log.Fatalf("Postgres: %v", err)
		}
		defer pg.Close()
		repo = pg
		log.Println("dùng Postgres")
	} else {
		repo = store.NewMemory()
		log.Println("CẢNH BÁO: dùng kho RAM, dữ liệu mất khi khởi động lại (đặt DATABASE_URL để dùng Postgres).")
	}
	store.Seed(repo, cfg.AdminEmail, cfg.AdminPassword, cfg.SeedDemo)
	if cfg.SeedShowcase {
		// Chạy nền: trên Postgres từ xa mất vài chục giây, không được chặn khởi động. Idempotent nên chạy lại vô hại.
		go func() {
			if _, ok, err := store.SeedShowcase(repo, cfg.AdminEmail, cfg.SeedShowcasePassword); err != nil {
				log.Println("dữ liệu trình diễn:", err)
			} else if !ok {
				log.Println("dữ liệu trình diễn: đã có, bỏ qua")
			}
		}()
	}

	var client ai.Client = ai.Stub{}
	if cfg.AIServiceURL != "" {
		client = ai.NewHTTPClient(cfg.AIServiceURL, cfg.AIServiceToken)
	}
	var up storage.Presigner
	var objects storage.Objects
	var extraRoutes func(*gin.Engine)
	if cfg.R2AccountID != "" && cfg.R2Bucket != "" {
		r2, err := storage.NewR2(storage.R2Config{AccountID: cfg.R2AccountID, AccessKeyID: cfg.R2AccessKeyID, SecretAccessKey: cfg.R2SecretKey, Bucket: cfg.R2Bucket})
		if err != nil {
			log.Fatalf("R2: %v", err)
		}
		up = r2
		objects = storage.NewGuard(r2) // ngắt mạch khi R2 lỗi liên tiếp (G9)
	} else {
		// Chưa có R2: backend tự nhận và phục vụ ảnh ở /media (RAM, mất khi khởi động lại; chỉ cho dev và demo).
		dm := devmedia.New(strings.TrimRight(cfg.APIPublicURL, "/") + "/media")
		up, objects, extraRoutes = dm, dm, dm.Register
		log.Println("CẢNH BÁO: chưa cấu hình R2, ảnh tải lên lưu trong RAM của backend và phục vụ ở", cfg.APIPublicURL+"/media (chỉ cho dev/demo).")
	}
	store.MediaBaseURL = cfg.MediaBaseURL
	if cfg.R2AccountID != "" && cfg.MediaBaseURL == "" {
		log.Println("CẢNH BÁO: có R2 nhưng chưa đặt MEDIA_BASE_URL, tin đăng sẽ không hiện ảnh (đặt tên miền CDN của bucket).")
	}
	appCtx, stopApp := context.WithCancel(context.Background())
	defer stopApp()
	var hub notify.Hub = notify.NewMemHub()
	var queue ai.Queue = ai.NewMemQueue()
	var lim httpapi.Limiter // nil = trong RAM
	var rdbCache *redis.Client
	if cfg.RedisURL != "" {
		opt, err := redis.ParseURL(cfg.RedisURL)
		if err != nil {
			log.Fatalf("REDIS_URL: %v", err)
		}
		rdb := redis.NewClient(opt)
		if err := rdb.Ping(appCtx).Err(); err != nil {
			log.Fatalf("Redis: %v", err)
		}
		defer rdb.Close()
		rdbCache = rdb
		queue, lim, hub = ai.NewRedisQueue(rdb), httpapi.NewRedisLimiter(rdb, 20, time.Minute), notify.NewRedisHub(rdb)
		log.Println("dùng Redis cho hàng đợi AI và rate limit")
	} else {
		log.Println("CẢNH BÁO: chưa đặt REDIS_URL, hàng đợi AI và rate limit chạy trong RAM (chỉ đúng với một instance).")
	}
	nrepo := notify.Repo{Repo: repo, Hub: hub} // thông báo mới được phát realtime
	if cfg.PushEnabled {
		nrepo.Push = &push.Pusher{Repo: repo, Sender: push.NewGuardedSender(push.Expo{AccessToken: cfg.ExpoToken})}
		log.Println("bật thông báo đẩy qua Expo Push Service")
	}
	repo = nrepo
	go store.RunPurge(appCtx, repo, 6*time.Hour) // C29: bản nháp 30 ngày, gợi ý AI 180 ngày, token hết hạn 7 ngày
	runner := ai.NewRunner(appCtx, repo, client, queue, cfg.AIStepDelay, cfg.AIWorkers, ai.WithJobTimeout(cfg.AIJobTimeout))

	api := httpapi.New(cfg, repo, runner, up, lim)
	api.SetHub(hub)
	api.StartDBMonitor(appCtx) // CSDL hỏng thì API trả 503 thay vì danh sách rỗng (H4)
	if objects != nil {
		api.SetObjects(objects)
	}
	api.SetExtraRoutes(extraRoutes)
	if cfg.ClamAVAddr != "" {
		api.SetScanner(scan.ClamAV{Addr: cfg.ClamAVAddr})
		log.Println("quét mã độc ảnh bằng ClamAV tại", cfg.ClamAVAddr)
	} else {
		log.Println("CẢNH BÁO: chưa đặt CLAMAV_ADDR, ảnh được kiểm tra loại và làm sạch nhưng không quét mã độc.")
	}
	if rdbCache != nil {
		api.SetCache(httpapi.NewRedisCache(rdbCache))
	}
	if cfg.SMTPAddr != "" {
		api.SetMailer(httpapi.NewGuardedMailer(httpapi.SMTPMailer{Addr: cfg.SMTPAddr, User: cfg.SMTPUser, Pass: cfg.SMTPPass, From: cfg.SMTPFrom}))
	} else {
		log.Println("CẢNH BÁO: chưa đặt SMTP_ADDR, email (đặt lại mật khẩu) chỉ được ghi vào log.")
	}
	srv := &http.Server{
		Addr: ":" + cfg.Port, Handler: api.Router(),
		ReadHeaderTimeout: 10 * time.Second, ReadTimeout: 30 * time.Second, WriteTimeout: 30 * time.Second,
	}
	go func() {
		log.Printf("MASM backend lắng nghe :%s", cfg.Port)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatal(err)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(ctx)
}
