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
	APIPublicURL   string // địa chỉ công khai của backend (API_PUBLIC_URL, mặc định http://localhost:<PORT>); dùng dựng URL ảnh ở /media khi chưa có R2
	AIServiceURL   string // rỗng = dùng AI giả lập trong tiến trình
	AIDailyLimit   int    // lượt gợi ý AI mỗi người bán mỗi ngày (mặc định 10; Admin chỉnh được)
	AIServiceToken string // token dịch vụ gửi cho AI Service (>= 32 ký tự)
	AIStepDelay    time.Duration
	AIWorkers      int           // số worker xử lý job AI song song (AI_WORKERS, mặc định 4, giới hạn 1 đến 32)
	AIJobTimeout   time.Duration // thời gian tối đa backend chờ một job AI (AI_JOB_TIMEOUT, mặc định 2 phút)
	PublicURL      string // URL công khai của web, dùng làm return URL thanh toán
	AdminEmail     string
	AdminPassword  string
	SeedDemo       bool
	SeedShowcase   bool // nạp bộ dữ liệu trình diễn đầy đủ (SEED_SHOWCASE; mặc định bật khi SEED_DEMO bật, tắt trong compose)
	// Mật khẩu chung của tài khoản trình diễn (SEED_SHOWCASE_PASSWORD). Rỗng = mật khẩu ngẫu nhiên không ai biết: trang vẫn trông
	// đang hoạt động, chỉ Admin xem được; đặt giá trị mạnh khi cần đăng nhập thử bằng tài khoản mẫu trên máy chủ công khai.
	SeedShowcasePassword string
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
	c := load()
	// Chưa có R2 và chưa đặt MEDIA_BASE_URL: ảnh do chính backend phục vụ ở /media (gói devmedia: ảnh tải lên giữ trong RAM
	// và bộ ảnh mẫu nhúng sẵn). Có R2 thì phải đặt MEDIA_BASE_URL là tên miền CDN của bucket.
	if c.MediaBaseURL == "" && c.R2AccountID == "" {
		c.MediaBaseURL = strings.TrimRight(c.APIPublicURL, "/") + "/media"
	}
	return c
}

func load() Config {
	return Config{
		Port:           get("PORT", "8080"),
		DatabaseURL:    get("DATABASE_URL", ""),
		JWTSecret:      get("JWT_SECRET", "dev-only-change-me-please-32-bytes!!"),
		TokenTTL:       12 * time.Hour,
		AllowedOrigins: strings.Split(get("ALLOWED_ORIGINS", "http://localhost:3000,http://localhost:3001"), ","),
		APIPublicURL:   get("API_PUBLIC_URL", "http://localhost:"+get("PORT", "8080")),
		AIServiceURL:   get("AI_SERVICE_URL", ""),
		AIServiceToken: get("AI_SERVICE_TOKEN", ""),
		AIDailyLimit:   atoi(get("AI_DAILY_LIMIT", "10"), 10),
		AIStepDelay:    dur(get("AI_STEP_DELAY", "900ms")),
		AIWorkers:      clampInt(atoi(get("AI_WORKERS", "4"), 4), 1, 32),
		AIJobTimeout:   durOr(get("AI_JOB_TIMEOUT", "2m"), 2*time.Minute, 10*time.Second),
		PublicURL:      get("PUBLIC_URL", "http://localhost:3000"),
		AdminEmail:     get("ADMIN_EMAIL", "admin@masm.vn"),
		AdminPassword:  get("ADMIN_PASSWORD", "Admin@12345"),
		SeedDemo:       get("SEED_DEMO", "true") == "true",
		SeedShowcase:   get("SEED_SHOWCASE", get("SEED_DEMO", "true")) == "true",
		SeedShowcasePassword: get("SEED_SHOWCASE_PASSWORD", demoPassword(get("SEED_DEMO", "true") == "true")),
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

// clampInt giữ n trong [lo, hi]: cấu hình sai (0, âm, quá lớn) không làm hệ thống không có worker hoặc quá tải.
func clampInt(n, lo, hi int) int {
	if n < lo {
		return lo
	}
	if n > hi {
		return hi
	}
	return n
}

// durOr đọc khoảng thời gian; sai định dạng hoặc nhỏ hơn min thì dùng mặc định def.
func durOr(s string, def, min time.Duration) time.Duration {
	d, err := time.ParseDuration(strings.TrimSpace(s))
	if err != nil || d < min {
		return def
	}
	return d
}

// demoPassword là mật khẩu mặc định của tài khoản trình diễn: chỉ khi chạy ở chế độ demo (dev); ngược lại rỗng (ngẫu nhiên).
func demoPassword(demo bool) string {
	if demo {
		return "Demo@12345"
	}
	return ""
}
