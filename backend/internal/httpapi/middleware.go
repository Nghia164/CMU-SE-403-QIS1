package httpapi

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"

	"masm/backend/internal/breaker"
	"masm/backend/internal/store"
)

const userKey = "user"

type accessClaims struct {
	jwt.RegisteredClaims
	Ver int `json:"ver"`
}

func (s *Server) issueToken(u store.User) (string, error) {
	claims := accessClaims{RegisteredClaims: jwt.RegisteredClaims{
		Subject: u.ID, IssuedAt: jwt.NewNumericDate(time.Now()),
		ExpiresAt: jwt.NewNumericDate(time.Now().Add(s.cfg.TokenTTL)),
	}, Ver: u.TokenVersion}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString([]byte(s.cfg.JWTSecret))
}

// auth xác thực Bearer JWT, nạp người dùng và chặn tài khoản bị khoá.
func (s *Server) auth() gin.HandlerFunc {
	return func(c *gin.Context) {
		h := c.GetHeader("Authorization")
		if !strings.HasPrefix(h, "Bearer ") {
			fail(c, 401, "unauthorized", "Bạn cần đăng nhập.")
			return
		}
		tok, err := jwt.ParseWithClaims(strings.TrimPrefix(h, "Bearer "), &accessClaims{},
			func(*jwt.Token) (any, error) { return []byte(s.cfg.JWTSecret), nil },
			jwt.WithValidMethods([]string{"HS256"}))
		if err != nil || !tok.Valid {
			fail(c, 401, "unauthorized", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.")
			return
		}
		sub, _ := tok.Claims.GetSubject()
		u, err := s.repo.UserByID(sub)
		if err != nil {
			fail(c, 401, "unauthorized", "Tài khoản không tồn tại.")
			return
		}
		if u.Status == "deleted" {
			fail(c, 401, "unauthorized", "Tài khoản không tồn tại.")
			return
		}
		if u.Status == "locked" {
			fail(c, 403, "account_locked", "Tài khoản của bạn đã bị khoá.")
			return
		}
		if claims, ok := tok.Claims.(*accessClaims); !ok || claims.Ver != u.TokenVersion {
			fail(c, 401, "unauthorized", "Mật khẩu đã thay đổi, bạn vui lòng đăng nhập lại.")
			return
		}
		// Phiên bản điều khoản mới: chặn mọi API trừ xem hồ sơ và đồng ý lại (US-9.1).
		if u.TermsVersion != store.CurrentTermsVersion {
			// Xem hồ sơ, đồng ý lại, nhận bản sao dữ liệu và xóa tài khoản không bị chặn (quyền của chủ thể dữ liệu).
			if fp := c.FullPath(); fp != "/api/v1/me" && fp != "/api/v1/me/terms-consent" && fp != "/api/v1/me/export" {
				fail(c, 403, "terms_required", "Bạn cần đồng ý Điều khoản sử dụng và Chính sách quyền riêng tư phiên bản mới để tiếp tục.")
				return
			}
		}
		c.Set(userKey, u)
		c.Next()
	}
}

func (s *Server) role(roles ...store.Role) gin.HandlerFunc {
	return func(c *gin.Context) {
		u := cur(c)
		for _, r := range roles {
			if u.Role == r {
				return
			}
		}
		fail(c, 403, "forbidden", "Bạn không có quyền thực hiện thao tác này.")
	}
}

func cur(c *gin.Context) store.User { return c.MustGet(userKey).(store.User) }

/* ---------- Giới hạn tốc độ theo IP (chống dò mật khẩu) ---------- */

type memLimiter struct {
	mu     sync.Mutex
	max    int
	window time.Duration
	hits   map[string][]time.Time
}

func newMemLimiter(max int, w time.Duration) *memLimiter {
	return &memLimiter{max: max, window: w, hits: map[string][]time.Time{}}
}

func (l *memLimiter) Allow(key string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	kept := l.hits[key][:0]
	for _, t := range l.hits[key] {
		if now.Sub(t) < l.window {
			kept = append(kept, t)
		}
	}
	if len(kept) >= l.max {
		l.hits[key] = kept
		return false
	}
	l.hits[key] = append(kept, now)
	return true
}

func (s *Server) rateLimit() gin.HandlerFunc {
	return func(c *gin.Context) {
		if !s.logins.Allow(c.ClientIP()) {
			fail(c, 429, "rate_limited", "Bạn thử quá nhiều lần. Vui lòng đợi một phút.")
			return
		}
	}
}

/* ---------- Metrics (định dạng Prometheus) ---------- */

type metrics struct {
	mu     sync.Mutex
	counts map[string]int64
	sumSec map[string]float64
}

func newMetrics() *metrics { return &metrics{counts: map[string]int64{}, sumSec: map[string]float64{}} }

func (m *metrics) middleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()
		c.Next()
		path := c.FullPath()
		if path == "" {
			path = "unmatched"
		}
		key := fmt.Sprintf(`method="%s",path="%s",status="%d"`, c.Request.Method, path, c.Writer.Status())
		m.mu.Lock()
		m.counts[key]++
		m.sumSec[key] += time.Since(start).Seconds()
		m.mu.Unlock()
	}
}

// metricsHandler xuất số liệu HTTP cùng số liệu AI (job thành công/lỗi, độ dài hàng đợi) cho Prometheus.
func (s *Server) metricsHandler(c *gin.Context) {
	extra := ""
	if s.runner != nil {
		ctx, cancel := context.WithTimeout(c.Request.Context(), time.Second)
		defer cancel()
		ok, bad, queued := s.runner.Stats(ctx)
		extra = fmt.Sprintf("# TYPE masm_ai_jobs_total counter\nmasm_ai_jobs_total{status=\"succeeded\"} %d\nmasm_ai_jobs_total{status=\"failed\"} %d\n"+
			"# TYPE masm_ai_queue_length gauge\nmasm_ai_queue_length %d\n", ok, bad, queued)
	}
	var cb strings.Builder
	up := 1
	if s.dbDown.Load() {
		up = 0
	}
	fmt.Fprintf(&cb, "# TYPE masm_backend_db_up gauge\nmasm_backend_db_up %d\n", up)
	breaker.WriteMetrics(&cb) // masm_circuit_open{name}: 1 = ngắt mạch đang mở (G9)
	s.m.write(c, extra+cb.String())
}

// securityHeaders đặt các header bảo mật cho mọi phản hồi của API (G8). HSTS chỉ khi đi qua HTTPS.
func securityHeaders() gin.HandlerFunc {
	return func(c *gin.Context) {
		h := c.Writer.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
		h.Set("Cross-Origin-Resource-Policy", "same-site")
		if c.GetHeader("X-Forwarded-Proto") == "https" {
			h.Set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
		}
		if p := c.Request.URL.Path; p != "/healthz" && p != "/metrics" {
			h.Set("Cache-Control", "no-store")
		}
		c.Next()
	}
}

var accessLogger = slog.New(slog.NewJSONHandler(os.Stdout, nil))

// accessLog ghi một dòng JSON mỗi yêu cầu (G10), cùng request_id với phản hồi lỗi và log của Nginx.
// Không ghi query string (có thể chứa dữ liệu cá nhân) và bỏ qua /healthz, /metrics.
func accessLog() gin.HandlerFunc {
	return func(c *gin.Context) {
		start := time.Now()
		c.Next()
		path := c.FullPath()
		if path == "/healthz" || path == "/metrics" {
			return
		}
		if path == "" {
			path = "unmatched"
		}
		attrs := []any{"request_id", c.GetString(ctxRequestID), "method", c.Request.Method, "path", path,
			"status", c.Writer.Status(), "ms", time.Since(start).Milliseconds(), "ip", c.ClientIP()}
		if v, ok := c.Get(userKey); ok {
			attrs = append(attrs, "user_id", v.(store.User).ID)
		}
		accessLogger.Info("http", attrs...)
	}
}

// maxBodyBytes giới hạn thân yêu cầu JSON (ảnh đi thẳng lên R2 bằng presigned URL, không qua API).
const maxBodyBytes = 1 << 20

func limitBody() gin.HandlerFunc {
	return func(c *gin.Context) {
		if strings.HasPrefix(c.Request.URL.Path, "/media/") { // ảnh tải lên có giới hạn riêng (devmedia: 6 MB)
			c.Next()
			return
		}
		if c.Request.Body != nil {
			c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxBodyBytes)
		}
		c.Next()
	}
}

func (m *metrics) write(c *gin.Context, extra string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	keys := make([]string, 0, len(m.counts))
	for k := range m.counts {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	var b strings.Builder
	b.WriteString("# TYPE masm_http_requests_total counter\n")
	for _, k := range keys {
		fmt.Fprintf(&b, "masm_http_requests_total{%s} %d\n", k, m.counts[k])
	}
	b.WriteString("# TYPE masm_http_request_seconds_sum counter\n")
	for _, k := range keys {
		fmt.Fprintf(&b, "masm_http_request_seconds_sum{%s} %f\n", k, m.sumSec[k])
	}
	b.WriteString(extra)
	c.Data(200, "text/plain; version=0.0.4", []byte(b.String()))
}
