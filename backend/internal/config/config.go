// Package config đọc cấu hình từ biến môi trường.
package config

import (
	"os"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	Port           string
	DatabaseURL    string // rỗng = kho RAM (dev)
	JWTSecret      string
	TokenTTL       time.Duration
	AllowedOrigins []string
	AIServiceURL   string // rỗng = dùng AI giả lập trong tiến trình
	AIDailyLimit   int    // lượt gợi ý AI mỗi người bán mỗi ngày (mặc định 10; Admin chỉnh được)
	AIServiceToken string // token dịch vụ gửi cho AI Service (>= 32 ký tự)
	AIStepDelay    time.Duration
	PublicURL      string // URL công khai của web, dùng làm return URL thanh toán
	AdminEmail     string
	AdminPassword  string
	SeedDemo       bool
	SMTPAddr       string // host:port; rỗng = chỉ ghi email vào log
	SMTPUser       string
	SMTPPass       string
	SMTPFrom       string
	RedisURL       string // rỗng = hàng đợi và rate limit trong RAM
	R2AccountID    string
	R2AccessKeyID  string
	R2SecretKey    string
	R2Bucket       string
	MediaBaseURL   string // tên miền CDN phục vụ ảnh (gắn với bucket R2), ví dụ https://img.example.vn
	PushEnabled    bool   // bật thông báo đẩy tới app di động qua Expo Push Service
	ExpoToken      string // access token Expo (tùy chọn)
	ClamAVAddr     string // host:port của clamd; rỗng = không quét mã độc (ảnh vẫn được kiểm tra và làm sạch)
}

func Load() Config {
	return Config{
		Port:           get("PORT", "8080"),
		DatabaseURL:    get("DATABASE_URL", ""),
		JWTSecret:      get("JWT_SECRET", "dev-only-change-me-please-32-bytes!!"),
		TokenTTL:       12 * time.Hour,
		AllowedOrigins: strings.Split(get("ALLOWED_ORIGINS", "http://localhost:3000,http://localhost:3001"), ","),
		AIServiceURL:   get("AI_SERVICE_URL", ""),
		AIServiceToken: get("AI_SERVICE_TOKEN", ""),
		AIDailyLimit:   atoi(get("AI_DAILY_LIMIT", "10"), 10),
		AIStepDelay:    dur(get("AI_STEP_DELAY", "900ms")),
		PublicURL:      get("PUBLIC_URL", "http://localhost:3000"),
		AdminEmail:     get("ADMIN_EMAIL", "admin@masm.vn"),
		AdminPassword:  get("ADMIN_PASSWORD", "Admin@12345"),
		SeedDemo:       get("SEED_DEMO", "true") == "true",
		SMTPAddr:       get("SMTP_ADDR", ""),
		SMTPUser:       get("SMTP_USER", ""),
		SMTPPass:       get("SMTP_PASS", ""),
		SMTPFrom:       get("SMTP_FROM", "MASM <no-reply@masm.vn>"),
		RedisURL:       get("REDIS_URL", ""),
		R2AccountID:    get("R2_ACCOUNT_ID", ""),
		R2AccessKeyID:  get("R2_ACCESS_KEY_ID", ""),
		R2SecretKey:    get("R2_SECRET_ACCESS_KEY", ""),
		R2Bucket:       get("R2_BUCKET", ""),
		MediaBaseURL:   get("MEDIA_BASE_URL", ""),
		PushEnabled:    get("PUSH_ENABLED", "false") == "true",
		ExpoToken:      get("EXPO_ACCESS_TOKEN", ""),
		ClamAVAddr:     get("CLAMAV_ADDR", ""),
	}
}

func get(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func atoi(s string, def int) int {
	n, err := strconv.Atoi(strings.TrimSpace(s))
	if err != nil || n < 0 {
		return def
	}
	return n
}

func dur(s string) time.Duration {
	d, err := time.ParseDuration(s)
	if err != nil {
		return 900 * time.Millisecond
	}
	return d
}
