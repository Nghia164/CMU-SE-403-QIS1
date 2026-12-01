// Package devmedia là kho ảnh cục bộ cho dev và bản demo CHƯA có Cloudflare R2: nhận ảnh người bán tải lên (PUT, giống
// presigned URL của R2), giữ trong RAM của backend, và phục vụ lại ảnh đó cùng bộ ảnh mẫu của dữ liệu trình diễn (nhúng
// sẵn vào binary) ở GET /media/<key>. Có R2 thì không dùng gói này.
//
// Giới hạn có chủ ý: dữ liệu mất khi khởi động lại, tối đa maxObjects object, mỗi object tối đa maxObject byte, và chỉ nhận
// khóa dạng uploads/<người dùng>/<tên>.jpg|png|webp. Không có xác thực ở PUT (URL không ký), nên đừng dùng cho dữ liệu thật.
package devmedia

import (
	"context"
	"embed"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"

	"masm/backend/internal/storage"
)

//go:embed seed/*.jpg
var seedFS embed.FS

const (
	maxObject  = 6 << 20
	maxObjects = 400
)

var keyRe = regexp.MustCompile(`^uploads/[A-Za-z0-9_-]{1,64}/[A-Za-z0-9_.-]{1,80}\.(jpg|png|webp)$`)

var allowedType = map[string]bool{"image/jpeg": true, "image/png": true, "image/webp": true}

type object struct {
	data []byte
	ct   string
}

// Store thỏa storage.Presigner và storage.Objects.
type Store struct {
	base  string // địa chỉ công khai của /media, ví dụ http://localhost:8080/media
	mu    sync.RWMutex
	items map[string]object
	order []string
}

func New(baseURL string) *Store {
	return &Store{base: strings.TrimRight(baseURL, "/"), items: map[string]object{}}
}

var (
	_ storage.Presigner = (*Store)(nil)
	_ storage.Objects   = (*Store)(nil)
)

func (s *Store) PresignPut(_ context.Context, key, _ string, _ int64, _ time.Duration) (string, error) {
	return s.base + "/" + key, nil
}

func (s *Store) Get(_ context.Context, key string, maxBytes int64) ([]byte, error) {
	s.mu.RLock()
	o, ok := s.items[key]
	s.mu.RUnlock()
	if !ok {
		return nil, storage.ErrNotFound
	}
	if int64(len(o.data)) > maxBytes {
		return nil, storage.ErrTooLarge
	}
	return append([]byte(nil), o.data...), nil
}

func (s *Store) Put(_ context.Context, key, contentType string, data []byte) error {
	if !keyRe.MatchString(key) {
		return http.ErrNotSupported
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.items[key]; !ok {
		s.order = append(s.order, key)
		for len(s.order) > maxObjects {
			delete(s.items, s.order[0])
			s.order = s.order[1:]
		}
	}
	s.items[key] = object{data: append([]byte(nil), data...), ct: contentType}
	return nil
}

func (s *Store) Delete(_ context.Context, key string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.items, key)
	return nil
}

func (s *Store) Exists(_ context.Context, key string) (bool, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	_, ok := s.items[key]
	return ok, nil
}

// Register gắn PUT/GET/HEAD /media/*key vào router.
func (s *Store) Register(r *gin.Engine) {
	r.PUT("/media/*key", s.handlePut)
	r.GET("/media/*key", s.handleGet)
	r.HEAD("/media/*key", s.handleGet)
}

func keyOf(c *gin.Context) string { return strings.TrimPrefix(c.Param("key"), "/") }

func (s *Store) handlePut(c *gin.Context) {
	key := keyOf(c)
	ct := c.GetHeader("Content-Type")
	if !keyRe.MatchString(key) || !allowedType[ct] {
		c.AbortWithStatus(http.StatusUnprocessableEntity)
		return
	}
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxObject)
	data, err := io.ReadAll(c.Request.Body)
	if err != nil || len(data) == 0 {
		c.AbortWithStatus(http.StatusRequestEntityTooLarge)
		return
	}
	if s.Put(c.Request.Context(), key, ct, data) != nil {
		c.AbortWithStatus(http.StatusUnprocessableEntity)
		return
	}
	c.Status(http.StatusOK)
}

func (s *Store) handleGet(c *gin.Context) {
	key := keyOf(c)
	h := c.Writer.Header()
	h.Set("Cross-Origin-Resource-Policy", "cross-origin") // ảnh được trang web ở tên miền khác nhúng vào
	s.mu.RLock()
	o, ok := s.items[key]
	s.mu.RUnlock()
	if ok {
		h.Set("Cache-Control", "private, max-age=300")
		c.Data(http.StatusOK, o.ct, o.data)
		return
	}
	if strings.HasPrefix(key, "seed/") && strings.HasSuffix(key, ".jpg") && !strings.Contains(key, "..") {
		if b, err := seedFS.ReadFile(key); err == nil {
			h.Set("Cache-Control", "public, max-age=86400")
			c.Data(http.StatusOK, "image/jpeg", b)
			return
		}
	}
	c.AbortWithStatus(http.StatusNotFound)
}

// UploadSeed gọi put cho từng ảnh mẫu nhúng sẵn (khóa seed/<tên>.jpg), tối đa `workers` lượt song song. Dùng để tải bộ ảnh mẫu của
// dữ liệu trình diễn lên R2 (cmd/seedmedia). Trả số ảnh đã tải và lỗi đầu tiên gặp phải.
func UploadSeed(ctx context.Context, workers int, put func(ctx context.Context, key, contentType string, data []byte) error) (int, error) {
	entries, err := seedFS.ReadDir("seed")
	if err != nil {
		return 0, err
	}
	if workers < 1 {
		workers = 1
	}
	var (
		wg       sync.WaitGroup
		mu       sync.Mutex
		n        int
		firstErr error
	)
	sem := make(chan struct{}, workers)
	for _, e := range entries {
		if e.IsDir() || !strings.HasSuffix(e.Name(), ".jpg") {
			continue
		}
		data, err := seedFS.ReadFile("seed/" + e.Name())
		if err != nil {
			return n, err
		}
		sem <- struct{}{}
		wg.Add(1)
		go func(name string, data []byte) {
			defer wg.Done()
			defer func() { <-sem }()
			err := put(ctx, "seed/"+name, "image/jpeg", data)
			mu.Lock()
			defer mu.Unlock()
			if err != nil && firstErr == nil {
				firstErr = fmt.Errorf("%s: %w", name, err)
			}
			if err == nil {
				n++
			}
		}(e.Name(), data)
	}
	wg.Wait()
	return n, firstErr
}
