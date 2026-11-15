package dbgateway

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"errors"
	"fmt"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"

	"masm/backend/internal/store"
)

// Service là một dịch vụ được phép gọi Gateway (ví dụ ai-service) cùng quyền đọc/ghi của nó.
type Service struct {
	Name   string
	hash   [32]byte
	Scopes map[string]bool // read, write
}

// ParseServices đọc cấu hình dạng "ai-service:TOKEN:read,write;khac:TOKEN2:read".
// Token phải dài tối thiểu 32 ký tự để chống đoán.
func ParseServices(spec string) ([]Service, error) {
	var out []Service
	for _, part := range strings.Split(spec, ";") {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		f := strings.Split(part, ":")
		if len(f) != 3 || f[0] == "" {
			return nil, fmt.Errorf("GATEWAY_SERVICES sai định dạng ở %q (cần tên:token:quyền)", f[0])
		}
		if len(f[1]) < 32 {
			return nil, fmt.Errorf("token của %s phải dài ít nhất 32 ký tự", f[0])
		}
		s := Service{Name: f[0], hash: sha256.Sum256([]byte(f[1])), Scopes: map[string]bool{}}
		for _, sc := range strings.Split(f[2], ",") {
			sc = strings.TrimSpace(sc)
			if sc != "read" && sc != "write" {
				return nil, fmt.Errorf("quyền %q của %s không hợp lệ (chỉ read, write)", sc, f[0])
			}
			s.Scopes[sc] = true
		}
		out = append(out, s)
	}
	if len(out) == 0 {
		return nil, errors.New("chưa khai báo dịch vụ nào trong GATEWAY_SERVICES")
	}
	return out, nil
}

type Server struct {
	db       *DB
	services []Service
	audit    chan auditRow
}

type auditRow struct {
	service, op, method, path, source, reqID string
	status, ms                               int
}

func NewServer(db *DB, services []Service) *Server {
	return &Server{db: db, services: services, audit: make(chan auditRow, 512)}
}

// RunAudit ghi nhật ký vào bảng gateway_audit cho tới khi ctx bị huỷ. Lỗi ghi chỉ được log (không chặn request).
func (s *Server) RunAudit(ctx context.Context) {
	for {
		select {
		case <-ctx.Done():
			return
		case a := <-s.audit:
			wctx, cancel := context.WithTimeout(ctx, 3*time.Second)
			err := s.db.Write(wctx, func(c context.Context, tx pgxTx) error {
				_, err := tx.Exec(c, `insert into gateway_audit (service,op,method,path,status,source,duration_ms,request_id) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
					a.service, a.op, a.method, a.path, a.status, a.source, a.ms, a.reqID)
				return err
			})
			cancel()
			if err != nil {
				log.Printf("gateway audit: %v", err)
			}
		}
	}
}

const (
	ctxService = "gw.service"
	ctxOp      = "gw.op"
	ctxSource  = "gw.source"
)

func fail(c *gin.Context, status int, code, msg string) {
	c.AbortWithStatusJSON(status, gin.H{"error": gin.H{"code": code, "message": msg}})
}

func (s *Server) authenticate(c *gin.Context) {
	h := c.GetHeader("Authorization")
	if !strings.HasPrefix(h, "Bearer ") {
		fail(c, 401, "unauthorized", "Thiếu token dịch vụ.")
		return
	}
	got := sha256.Sum256([]byte(strings.TrimPrefix(h, "Bearer ")))
	for i := range s.services {
		if subtle.ConstantTimeCompare(got[:], s.services[i].hash[:]) == 1 {
			c.Set(ctxService, &s.services[i])
			return
		}
	}
	fail(c, 401, "unauthorized", "Token dịch vụ không hợp lệ.")
}

// op khai báo một thao tác được phép: tên (để audit), quyền cần có, và handler.
func (s *Server) op(name, scope string, h gin.HandlerFunc) []gin.HandlerFunc {
	return []gin.HandlerFunc{func(c *gin.Context) {
		svc := c.MustGet(ctxService).(*Service)
		c.Set(ctxOp, name)
		if !svc.Scopes[scope] {
			fail(c, 403, "forbidden", "Dịch vụ không có quyền "+scope+" cho thao tác này.")
			return
		}
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 1<<20)
		h(c)
	}}
}

func (s *Server) auditMW(c *gin.Context) {
	start := time.Now()
	c.Next()
	svc, _ := c.Get(ctxService)
	name := "-"
	if sv, ok := svc.(*Service); ok {
		name = sv.Name
	}
	op, _ := c.Get(ctxOp)
	src, _ := c.Get(ctxSource)
	a := auditRow{service: name, op: fmt.Sprint(op), method: c.Request.Method, path: c.FullPath(), source: fmt.Sprint(src),
		reqID: c.GetHeader("X-Request-Id"), status: c.Writer.Status(), ms: int(time.Since(start) / time.Millisecond)}
	if op == nil {
		a.op = "-"
	}
	if src == nil {
		a.source = ""
	}
	if len(a.reqID) > 64 {
		a.reqID = a.reqID[:64]
	}
	log.Printf("gateway service=%s op=%s %s %s status=%d source=%s ms=%d", a.service, a.op, a.method, a.path, a.status, a.source, a.ms)
	select {
	case s.audit <- a:
	default:
		log.Printf("gateway audit đầy, bỏ qua một dòng")
	}
}

func (s *Server) Router() *gin.Engine {
	r := gin.New()
	r.Use(gin.Recovery(), s.countRequests())
	r.GET("/metrics", s.metricsHandler)
	r.GET("/healthz", func(c *gin.Context) {
		p, b, hasBackup := s.db.Health(c.Request.Context())
		code := 200
		if !p && !(hasBackup && b) {
			code = 503
		}
		c.JSON(code, gin.H{"primary": p, "backup": b, "backup_configured": hasBackup, "degraded": !p})
	})
	v1 := r.Group("/v1", s.authenticate, s.auditMW)
	v1.POST("/comparables", s.op("comparables.write", "write", s.addComparables)...)
	v1.POST("/suggestions", s.op("suggestions.write", "write", s.addSuggestion)...)
	v1.PUT("/listings/:id/embedding", s.op("listings.embedding.write", "write", s.setEmbedding)...)
	v1.GET("/listings/pending-embedding", s.op("listings.pending_embedding.read", "read", s.pendingEmbeddings)...)
	v1.GET("/price-stats", s.op("listings.price_stats.read", "read", s.priceStats)...)
	v1.POST("/listings/similar", s.op("listings.similar.read", "read", s.similar)...)
	v1.GET("/ai-jobs/:id", s.op("ai_jobs.read", "read", s.getJob)...)
	return r
}

func (s *Server) read(c *gin.Context, fn func(context.Context, pgxPool) error) bool {
	src, err := s.db.Read(c.Request.Context(), fn)
	c.Set(ctxSource, src)
	c.Header("X-Data-Source", src)
	return s.finish(c, err)
}

func (s *Server) write(c *gin.Context, fn func(context.Context, pgxTx) error) bool {
	c.Set(ctxSource, SourcePrimary)
	return s.finish(c, s.db.Write(c.Request.Context(), fn))
}

func (s *Server) finish(c *gin.Context, err error) bool {
	switch {
	case err == nil:
		return true
	case errors.Is(err, store.ErrNotFound):
		fail(c, 404, "not_found", "Không tìm thấy.")
	case errors.Is(err, ErrPrimaryDown):
		fail(c, 503, "primary_unavailable", "CSDL chính tạm thời không khả dụng, chưa thể ghi. Bạn thử lại sau.")
	case IsConnErr(err):
		fail(c, 503, "db_unavailable", "Không kết nối được CSDL.")
	case isFK(err):
		fail(c, 422, "invalid_reference", "Tham chiếu tới dữ liệu không tồn tại.")
	default:
		log.Printf("gateway lỗi truy vấn: %v", err)
		fail(c, 500, "internal", "Có lỗi xảy ra, vui lòng thử lại.")
	}
	return false
}
