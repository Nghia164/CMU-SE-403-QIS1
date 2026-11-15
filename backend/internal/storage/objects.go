package storage

import (
	"bytes"
	"context"
	"errors"
	"io"
	"sync"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/aws-sdk-go-v2/service/s3/types"
)

var (
	ErrNotFound = errors.New("object không tồn tại")
	ErrTooLarge = errors.New("object lớn hơn giới hạn")
)

// Objects đọc, ghi, xóa object trong kho (R2). Backend dùng để kiểm tra và làm sạch ảnh sau khi client tải lên bằng
// presigned URL (C23); dữ liệu ảnh không đi qua backend lúc tải lên.
type Objects interface {
	// Get đọc object, từ chối nếu lớn hơn maxBytes (ErrTooLarge) hoặc không có (ErrNotFound).
	Get(ctx context.Context, key string, maxBytes int64) ([]byte, error)
	Put(ctx context.Context, key, contentType string, data []byte) error
	Delete(ctx context.Context, key string) error
	Exists(ctx context.Context, key string) (bool, error)
}

/* ---------- R2 ---------- */

func (r *R2) Get(ctx context.Context, key string, maxBytes int64) ([]byte, error) {
	out, err := r.api.GetObject(ctx, &s3.GetObjectInput{Bucket: aws.String(r.bucket), Key: aws.String(key)})
	if err != nil {
		if isNotFound(err) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	defer out.Body.Close()
	if out.ContentLength != nil && *out.ContentLength > maxBytes {
		return nil, ErrTooLarge
	}
	b, err := io.ReadAll(io.LimitReader(out.Body, maxBytes+1))
	if err != nil {
		return nil, err
	}
	if int64(len(b)) > maxBytes {
		return nil, ErrTooLarge
	}
	return b, nil
}

func (r *R2) Put(ctx context.Context, key, contentType string, data []byte) error {
	_, err := r.api.PutObject(ctx, &s3.PutObjectInput{
		Bucket: aws.String(r.bucket), Key: aws.String(key), Body: bytes.NewReader(data),
		ContentType: aws.String(contentType), ContentLength: aws.Int64(int64(len(data))),
	})
	return err
}

func (r *R2) Delete(ctx context.Context, key string) error {
	_, err := r.api.DeleteObject(ctx, &s3.DeleteObjectInput{Bucket: aws.String(r.bucket), Key: aws.String(key)})
	return err
}

func (r *R2) Exists(ctx context.Context, key string) (bool, error) {
	_, err := r.api.HeadObject(ctx, &s3.HeadObjectInput{Bucket: aws.String(r.bucket), Key: aws.String(key)})
	if err != nil {
		if isNotFound(err) {
			return false, nil
		}
		return false, err
	}
	return true, nil
}

func isNotFound(err error) bool {
	var nsk *types.NoSuchKey
	var nf *types.NotFound
	return errors.As(err, &nsk) || errors.As(err, &nf)
}

/* ---------- Trong RAM (dev và test) ---------- */

// MemObjects là kho object trong bộ nhớ, dùng cho test và dev khi chưa có R2.
type MemObjects struct {
	mu    sync.Mutex
	data  map[string][]byte
	types map[string]string
}

func NewMemObjects() *MemObjects { return &MemObjects{data: map[string][]byte{}, types: map[string]string{}} }

func (m *MemObjects) Get(_ context.Context, key string, maxBytes int64) ([]byte, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	b, ok := m.data[key]
	if !ok {
		return nil, ErrNotFound
	}
	if int64(len(b)) > maxBytes {
		return nil, ErrTooLarge
	}
	return append([]byte(nil), b...), nil
}

func (m *MemObjects) Put(_ context.Context, key, contentType string, data []byte) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.data[key], m.types[key] = append([]byte(nil), data...), contentType
	return nil
}

func (m *MemObjects) Delete(_ context.Context, key string) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	delete(m.data, key)
	delete(m.types, key)
	return nil
}

func (m *MemObjects) Exists(_ context.Context, key string) (bool, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	_, ok := m.data[key]
	return ok, nil
}

// ContentType trả loại đã ghi cho key (test).
func (m *MemObjects) ContentType(key string) string {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.types[key]
}
