// Package httpapi: REST API (Gin).
package httpapi

import (
	"sync/atomic"
	"context"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"

	"masm/backend/internal/ai"
	"masm/backend/internal/config"
	"masm/backend/internal/notify"
	"masm/backend/internal/payment"
	"masm/backend/internal/scan"
	"masm/backend/internal/storage"
	"masm/backend/internal/store"
)

type Server struct {
	extraRoutes func(*gin.Engine)
	dbDown atomic.Bool // CSDL không kết nối được (dbhealth.go)
	cfg    config.Config
	repo   store.Repo
	runner *ai.Runner
	pay    payment.Provider // thanh toán giả lập (payment.Demo); thay bằng cổng thật qua SetPayment
	m      *metrics
	logins  Limiter
	msgLim  Limiter // giới hạn tin nhắn theo người dùng
	storage storage.Presigner
	mailer  Mailer
	hub     notify.Hub
	cache   Cache // cache tìm kiếm công khai (QA-P2)
	objects storage.Objects // đọc/ghi/xóa ảnh sau khi tải lên (nil = chưa có R2)
	scanner scan.Scanner
	upLim   Limiter // giới hạn số lần xử lý ảnh theo người dùng
}

// New nhận limiter (nil = giới hạn trong RAM, chỉ đúng khi chạy một instance).
func New(cfg config.Config, repo store.Repo, runner *ai.Runner, up storage.Presigner, lim Limiter) *Server {
	if lim == nil {
		lim = newMemLimiter(20, time.Minute)
	}
	return &Server{
		storage: up, mailer: LogMailer{},
		cfg: cfg, repo: repo, runner: runner, m: newMetrics(),
		pay: payment.Demo{},
		logins: lim,
		msgLim: newMemLimiter(30, time.Minute),
		cache:  newMemCache(),
		scanner: scan.Nop{},
		upLim:  newMemLimiter(60, time.Minute),
	}
}

func (s *Server) Router() *gin.Engine {
	r := gin.New()
	r.Use(requestID(), accessLog(), gin.Recovery(), securityHeaders(), limitBody(), s.cors(), s.m.middleware())
	if s.extraRoutes != nil {
		s.extraRoutes(r)
	}

	r.GET("/healthz", func(c *gin.Context) { c.JSON(200, gin.H{"status": "ok"}) }) // còn sống (liveness)
	// Sẵn sàng phục vụ (readiness): 503 khi CSDL hỏng. Dùng cho giám sát, không dùng làm điều kiện khởi động lại.
	r.GET("/readyz", func(c *gin.Context) {
		if s.dbDown.Load() {
			c.JSON(503, gin.H{"status": "db_unavailable"})
			return
		}
		c.JSON(200, gin.H{"status": "ready"})
	})
	r.GET("/metrics", s.metricsHandler)

	v1 := r.Group("/api/v1", s.requireDB())
	v1.POST("/auth/register", s.rateLimit(), s.register)
	v1.POST("/auth/login", s.rateLimit(), s.login)
	v1.POST("/auth/refresh", s.rateLimit(), s.refresh)
	v1.POST("/auth/logout", s.logout)
	v1.POST("/auth/forgot-password", s.rateLimit(), s.forgotPassword)
	v1.POST("/auth/reset-password", s.rateLimit(), s.resetPassword)
	v1.GET("/categories", s.categories)
	v1.GET("/legal/versions", s.legalVersions)
	v1.GET("/users/:id/profile", s.publicProfile)
	v1.GET("/listings", s.listListings)
	v1.GET("/listings/:id", s.getListing)
	v1.GET("/listings/:id/similar", s.similarListings)

	a := v1.Group("", s.auth())
	a.GET("/me", s.me)
	a.PATCH("/me", s.updateMe)
	a.POST("/uploads/presign", s.presignUpload)
	a.POST("/uploads/complete", s.completeUpload)
	a.POST("/me/terms-consent", s.termsConsent)
	a.GET("/me/export", s.exportMe)
	a.DELETE("/me", s.deleteMe)
	a.POST("/auth/change-password", s.changePassword)
	a.GET("/notifications", s.listNotifications)
	a.GET("/notifications/stream", s.streamNotifications)
	a.POST("/notifications/read-all", s.readAllNotifications)
	a.POST("/notifications/:id/read", s.readNotification)
	a.PUT("/me/devices", s.registerDevice)
	a.DELETE("/me/devices", s.unregisterDevice)
	a.POST("/reports", s.createReport)
	a.GET("/cart", s.getCart)
	a.POST("/cart/items", s.addToCart)
	a.DELETE("/cart/items/:listing_id", s.removeFromCart)
	a.POST("/cart/checkout", s.checkout)
	a.GET("/orders", s.listOrders)
	a.GET("/orders/:id", s.getOrder)
	a.POST("/orders/:id/confirm-received", s.confirmReceived)
	a.POST("/orders/:id/review", s.createReview)
	a.GET("/orders/:id/review", s.orderReview)
	a.POST("/conversations", s.openConversation)
	a.GET("/conversations", s.listConversations)
	a.GET("/conversations/:id/messages", s.conversationMessages)
	a.POST("/conversations/:id/messages", s.sendMessage)
	a.GET("/favorites", s.listFavorites)
	a.PUT("/favorites/:listing_id", s.addFavorite)
	a.DELETE("/favorites/:listing_id", s.removeFavorite)

	seller := a.Group("", s.role(store.RoleSeller, store.RoleAdmin))
	seller.POST("/listings", s.createListing)
	seller.GET("/me/listings", s.myListings)
	seller.GET("/drafts", s.listDrafts)
	seller.POST("/drafts", s.saveDraft)
	seller.GET("/drafts/:id", s.getDraft)
	seller.PUT("/drafts/:id", s.saveDraft)
	seller.DELETE("/drafts/:id", s.deleteDraft)
	seller.PATCH("/listings/:id", s.updateMyListing)
	seller.POST("/listings/:id/hide", s.setMyListingHidden(true))
	seller.POST("/listings/:id/unhide", s.setMyListingHidden(false))
	seller.DELETE("/listings/:id", s.withdrawMyListing)
	seller.GET("/listings/:id/history", s.listingHistory)
	seller.GET("/listings/:id/suggestions", s.listingSuggestions)
	seller.POST("/ai/jobs", s.createAIJob)
	seller.POST("/ai/regenerate", s.regenerateContent)
	seller.GET("/ai/jobs/:id", s.getAIJob)
	seller.GET("/me/ai-quota", s.myAIQuota)
	seller.POST("/orders/:id/ship", s.shipOrder)

	adm := a.Group("/admin", s.role(store.RoleAdmin))
	adm.GET("/stats", s.adminStats)
	adm.GET("/users", s.adminUsers)
	adm.POST("/users/:id/lock", s.adminSetLock(true))
	adm.POST("/users/:id/unlock", s.adminSetLock(false))
	adm.GET("/listings", s.adminListings)
	adm.POST("/listings/:id/takedown", s.adminTakedown)
	adm.POST("/listings/:id/restore", s.adminRestore)
	adm.GET("/reports", s.adminReports)
	adm.POST("/reports/:id/resolve", s.adminResolveReport)
	adm.GET("/orders", s.adminOrders)
	adm.GET("/reviews", s.adminReviews)
	adm.POST("/reviews/:id/hide", s.adminSetReviewHidden(true))
	adm.POST("/reviews/:id/unhide", s.adminSetReviewHidden(false))
	adm.GET("/audit-logs", s.adminAuditLogs)
	adm.POST("/categories", s.adminCreateCategory)
	adm.PUT("/categories/:value", s.adminUpdateCategory)
	adm.DELETE("/categories/:value", s.adminDeleteCategory)
	adm.GET("/ai-stats", s.adminAIStats)
	adm.GET("/ai-quality", s.adminAIQuality)
	adm.GET("/listings/:id/ai", s.adminListingAI)
	adm.GET("/ai-quota", s.adminAIQuota)
	adm.PUT("/ai-quota", s.adminSetAIQuota)
	adm.DELETE("/ai-quota/:user_id", s.adminClearAIQuota)
	return r
}

// apiErr là định dạng lỗi thống nhất (US-7.4); request_id giúp truy vết qua log.
type apiErr struct {
	Code      string `json:"code"`
	Message   string `json:"message"`
	RequestID string `json:"request_id"`
}

func errBody(c *gin.Context, code, msg string) apiErr {
	return apiErr{code, msg, c.GetString(ctxRequestID)}
}

func fail(c *gin.Context, status int, code, msg string) {
	c.AbortWithStatusJSON(status, gin.H{"error": errBody(c, code, msg)})
}

func (s *Server) cors() gin.HandlerFunc {
	allowed := map[string]bool{}
	for _, o := range s.cfg.AllowedOrigins {
		allowed[strings.TrimSpace(o)] = true
	}
	return func(c *gin.Context) {
		if o := c.GetHeader("Origin"); o != "" && allowed[o] {
			h := c.Writer.Header()
			h.Set("Access-Control-Allow-Origin", o)
			h.Set("Vary", "Origin")
			h.Set("Access-Control-Allow-Headers", "Authorization, Content-Type, Idempotency-Key")
			h.Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		}
		if c.Request.Method == http.MethodOptions {
			c.AbortWithStatus(http.StatusNoContent)
			return
		}
		c.Next()
	}
}

// SetExtraRoutes gắn thêm route ngoài API (kho ảnh cục bộ /media khi chưa có R2, xem gói devmedia).
func (s *Server) SetExtraRoutes(f func(*gin.Engine)) { s.extraRoutes = f }

// SetHub bật thông báo realtime (SSE).
func (s *Server) SetHub(h notify.Hub) { s.hub = h }

// SetObjects bật kiểm tra và làm sạch ảnh sau khi tải lên (C23). Chưa đặt thì /uploads/complete trả 503.
func (s *Server) SetObjects(o storage.Objects) { s.objects = o }

// SetScanner đặt bộ quét mã độc (mặc định không quét).
func (s *Server) SetScanner(sc scan.Scanner) { s.scanner = sc }

// SetCache thay cache tìm kiếm (mặc định trong RAM; dùng NewRedisCache khi chạy nhiều instance).
func (s *Server) SetCache(c Cache) { s.cache = c }

// invalidateListings bỏ kết quả tìm kiếm đã cache; gọi sau mọi thay đổi tin đăng.
func (s *Server) invalidateListings(ctx context.Context) { s.cache.Bump(ctx) }

// SetPayment thay nhà cung cấp thanh toán (mặc định payment.Demo).
func (s *Server) SetPayment(p payment.Provider) { s.pay = p }

// SetMailer thay bộ gửi email (mặc định chỉ ghi log).
func (s *Server) SetMailer(m Mailer) { s.mailer = m }
