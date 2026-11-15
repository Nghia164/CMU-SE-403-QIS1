// Package probe là bộ kiểm tra sức khỏe tự gọi chính tiến trình, dùng làm HEALTHCHECK của Docker.
// Image distroless không có shell, curl hay wget nên binary tự kiểm tra: `/api -healthcheck`.
package probe

import (
	"net/http"
	"os"
	"time"
)

// Requested cho biết dòng lệnh có yêu cầu chế độ kiểm tra (đối số đầu tiên là -healthcheck).
func Requested(args []string) bool { return len(args) > 1 && args[1] == "-healthcheck" }

// Run gọi GET http://127.0.0.1:port/healthz và trả mã thoát: 0 nếu 2xx, 1 nếu không.
func Run(port string) int {
	c := http.Client{Timeout: 3 * time.Second}
	resp, err := c.Get("http://127.0.0.1:" + port + "/healthz")
	if err != nil {
		return 1
	}
	defer resp.Body.Close()
	if resp.StatusCode/100 != 2 {
		return 1
	}
	return 0
}

// PortFromEnv trả giá trị biến môi trường hoặc mặc định.
func PortFromEnv(name, def string) string {
	if v := os.Getenv(name); v != "" {
		return v
	}
	return def
}
