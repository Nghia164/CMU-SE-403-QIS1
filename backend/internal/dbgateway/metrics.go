package dbgateway

import (
	"fmt"
	"sort"
	"strings"
	"sync"

	"github.com/gin-gonic/gin"
)

// gwMetrics đếm yêu cầu theo đường dẫn và mã trạng thái, định dạng Prometheus.
type gwMetrics struct {
	mu     sync.Mutex
	counts map[string]int64
}

var gwStats = &gwMetrics{counts: map[string]int64{}}

func (s *Server) countRequests() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Next()
		path := c.FullPath()
		if path == "" {
			path = "unmatched"
		}
		key := fmt.Sprintf(`path="%s",status="%d"`, path, c.Writer.Status())
		gwStats.mu.Lock()
		gwStats.counts[key]++
		gwStats.mu.Unlock()
	}
}

func (s *Server) metricsHandler(c *gin.Context) {
	gwStats.mu.Lock()
	keys := make([]string, 0, len(gwStats.counts))
	for k := range gwStats.counts {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	var b strings.Builder
	b.WriteString("# TYPE masm_gateway_requests_total counter\n")
	for _, k := range keys {
		fmt.Fprintf(&b, "masm_gateway_requests_total{%s} %d\n", k, gwStats.counts[k])
	}
	gwStats.mu.Unlock()
	p, bk, hasBackup := s.db.Health(c.Request.Context())
	b2i := func(v bool) int {
		if v {
			return 1
		}
		return 0
	}
	b.WriteString("# TYPE masm_gateway_db_up gauge\n")
	fmt.Fprintf(&b, "masm_gateway_db_up{role=\"primary\"} %d\n", b2i(p))
	if hasBackup {
		fmt.Fprintf(&b, "masm_gateway_db_up{role=\"backup\"} %d\n", b2i(bk))
	}
	c.Data(200, "text/plain; version=0.0.4", []byte(b.String()))
}
