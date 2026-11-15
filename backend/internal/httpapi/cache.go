package httpapi

import (
	"context"
	"log"
	"sync"
	"time"

	"github.com/redis/go-redis/v9"
)

// Cache lưu phản hồi tìm kiếm công khai trong thời gian ngắn (QA-P2, C21). Mọi thay đổi tin đăng gọi Bump để
// bỏ toàn bộ kết quả cũ nên người dùng không thấy tin đã bán, đã gỡ hay giá cũ lâu hơn một lần tải lại.
// Lỗi cache (Redis hỏng) không bao giờ làm hỏng yêu cầu: coi như không có cache.
type Cache interface {
	Get(ctx context.Context, key string) ([]byte, bool)
	Set(ctx context.Context, key string, val []byte, ttl time.Duration)
	// Bump đổi phiên bản: mọi khóa đã lưu trước đó không còn được trả lại.
	Bump(ctx context.Context)
}

/* ---------- Trong RAM (một instance) ---------- */

type memCache struct {
	mu  sync.Mutex
	ver int
	m   map[string]memEntry
	now func() time.Time
}

type memEntry struct {
	val []byte
	exp time.Time
	ver int
}

func newMemCache() *memCache { return &memCache{m: map[string]memEntry{}, now: time.Now} }

func (c *memCache) Get(_ context.Context, key string) ([]byte, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	e, ok := c.m[key]
	if !ok || e.ver != c.ver || !e.exp.After(c.now()) {
		delete(c.m, key)
		return nil, false
	}
	return e.val, true
}

func (c *memCache) Set(_ context.Context, key string, val []byte, ttl time.Duration) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if len(c.m) > 2000 { // giới hạn bộ nhớ: đầy thì bỏ hết
		c.m = map[string]memEntry{}
	}
	c.m[key] = memEntry{val: val, exp: c.now().Add(ttl), ver: c.ver}
}

func (c *memCache) Bump(context.Context) {
	c.mu.Lock()
	c.ver++
	c.mu.Unlock()
}

/* ---------- Redis (nhiều instance dùng chung) ---------- */

type redisCache struct {
	rdb *redis.Client
}

// NewRedisCache dùng chung cache giữa các instance; Bump tăng bộ đếm phiên bản trong Redis.
func NewRedisCache(rdb *redis.Client) Cache { return &redisCache{rdb: rdb} }

const cacheVerKey = "masm:cache:ver"

func (c *redisCache) version(ctx context.Context) (string, bool) {
	v, err := c.rdb.Get(ctx, cacheVerKey).Result()
	if err == redis.Nil {
		return "0", true
	}
	if err != nil {
		return "", false
	}
	return v, true
}

func (c *redisCache) Get(ctx context.Context, key string) ([]byte, bool) {
	ctx, cancel := context.WithTimeout(ctx, 300*time.Millisecond)
	defer cancel()
	ver, ok := c.version(ctx)
	if !ok {
		return nil, false
	}
	b, err := c.rdb.Get(ctx, "masm:cache:"+ver+":"+key).Bytes()
	if err != nil {
		return nil, false
	}
	return b, true
}

func (c *redisCache) Set(ctx context.Context, key string, val []byte, ttl time.Duration) {
	ctx, cancel := context.WithTimeout(ctx, 300*time.Millisecond)
	defer cancel()
	ver, ok := c.version(ctx)
	if !ok {
		return
	}
	if err := c.rdb.Set(ctx, "masm:cache:"+ver+":"+key, val, ttl).Err(); err != nil {
		log.Printf("cache set: %v", err)
	}
}

func (c *redisCache) Bump(ctx context.Context) {
	ctx, cancel := context.WithTimeout(ctx, 300*time.Millisecond)
	defer cancel()
	if err := c.rdb.Incr(ctx, cacheVerKey).Err(); err != nil {
		log.Printf("cache bump: %v", err) // không bump được thì kết quả cũ tự hết hạn sau TTL
	}
}

