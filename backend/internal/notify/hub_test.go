package notify

import (
	"testing"
	"time"

	"github.com/redis/go-redis/v9"

	"masm/backend/internal/store"
)

// Redis chết không được giữ yêu cầu của người dùng (H4: thanh toán từng treo hơn 30 giây khi tắt Redis).
func TestRedisHubPublishDoesNotBlockWhenRedisIsDown(t *testing.T) {
	rdb := redis.NewClient(&redis.Options{Addr: "10.255.255.1:6379", DialTimeout: 5 * time.Second}) // địa chỉ không phản hồi
	defer rdb.Close()
	h := NewRedisHub(rdb)
	start := time.Now()
	h.Publish("u1", store.Notification{ID: "n1", Title: "x"})
	if d := time.Since(start); d > time.Second {
		t.Fatalf("Publish chờ %v khi Redis không phản hồi; phải bị chặn bởi hạn chót ngắn", d)
	}
}
