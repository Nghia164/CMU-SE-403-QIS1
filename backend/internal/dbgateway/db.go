// Package dbgateway là Database Access Gateway: cổng duy nhất để AI Service đọc/ghi dữ liệu.
// Chỉ có các thao tác đã khai báo (không có SQL tuỳ ý). Ghi chỉ vào Primary; khi Primary không
// kết nối được thì đọc chuyển sang Backup.
package dbgateway

import (
	"context"
	"errors"
	"net"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	SourcePrimary = "primary"
	SourceBackup  = "backup"

	attemptTimeout = 3 * time.Second
	downFor        = 10 * time.Second // sau khi Primary lỗi, đọc thẳng từ Backup trong khoảng này rồi thử lại Primary
)

var ErrPrimaryDown = errors.New("primary không khả dụng")

type DB struct {
	primary *pgxpool.Pool
	backup  *pgxpool.Pool // có thể nil

	mu        sync.Mutex
	downUntil time.Time
	now       func() time.Time
}

func New(primary, backup *pgxpool.Pool) *DB {
	return &DB{primary: primary, backup: backup, now: time.Now}
}

// Open kết nối Primary (bắt buộc) và Backup (tuỳ chọn). Pool lười nên Primary chết lúc khởi động vẫn lên được.
func Open(ctx context.Context, primaryURL, backupURL string) (*DB, error) {
	pc, err := pgxpool.ParseConfig(primaryURL)
	if err != nil {
		return nil, err
	}
	if pc.ConnConfig.Port == 6543 { // Supabase transaction pooler
		pc.ConnConfig.DefaultQueryExecMode = pgx.QueryExecModeCacheDescribe
	}
	pc.MaxConns = 5
	primary, err := pgxpool.NewWithConfig(ctx, pc)
	if err != nil {
		return nil, err
	}
	var backup *pgxpool.Pool
	if backupURL != "" {
		bc, err := pgxpool.ParseConfig(backupURL)
		if err != nil {
			return nil, err
		}
		if bc.ConnConfig.Port == 6543 {
			bc.ConnConfig.DefaultQueryExecMode = pgx.QueryExecModeCacheDescribe
		}
		bc.MaxConns = 5
		// Backup chỉ để đọc: chặn ghi ngay ở phiên kết nối.
		if bc.ConnConfig.RuntimeParams == nil {
			bc.ConnConfig.RuntimeParams = map[string]string{}
		}
		bc.ConnConfig.RuntimeParams["default_transaction_read_only"] = "on"
		if backup, err = pgxpool.NewWithConfig(ctx, bc); err != nil {
			return nil, err
		}
	}
	return New(primary, backup), nil
}

func (d *DB) Close() {
	d.primary.Close()
	if d.backup != nil {
		d.backup.Close()
	}
}

func (d *DB) primaryDown() bool {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.now().Before(d.downUntil)
}

func (d *DB) markDown() {
	d.mu.Lock()
	d.downUntil = d.now().Add(downFor)
	d.mu.Unlock()
}

// IsConnErr cho biết lỗi là do không kết nối/mất kết nối (nên chuyển sang Backup), không phải lỗi truy vấn.
func IsConnErr(err error) bool {
	if err == nil {
		return false
	}
	var pe *pgconn.PgError
	if errors.As(err, &pe) {
		c := pe.Code
		return strings.HasPrefix(c, "08") || c == "57P01" || c == "57P02" || c == "57P03" || c == "53300"
	}
	var ce *pgconn.ConnectError
	if errors.As(err, &ce) || pgconn.Timeout(err) || errors.Is(err, context.DeadlineExceeded) {
		return true
	}
	var ne net.Error
	if errors.As(err, &ne) {
		return true
	}
	s := err.Error()
	return strings.Contains(s, "connection refused") || strings.Contains(s, "connection reset") ||
		strings.Contains(s, "failed to connect") || strings.Contains(s, "closed pool") || strings.Contains(s, "unexpected EOF")
}

// Read chạy fn trên Primary; nếu Primary không kết nối được thì chạy trên Backup. Trả về nguồn đã dùng.
func (d *DB) Read(ctx context.Context, fn func(context.Context, *pgxpool.Pool) error) (string, error) {
	if d.backup == nil || !d.primaryDown() {
		actx, cancel := d.attempt(ctx)
		err := fn(actx, d.primary)
		cancel()
		if err == nil || !IsConnErr(err) || ctx.Err() != nil {
			return SourcePrimary, err
		}
		if d.backup == nil {
			return SourcePrimary, err
		}
		d.markDown()
	}
	return SourceBackup, fn(ctx, d.backup)
}

func (d *DB) attempt(ctx context.Context) (context.Context, context.CancelFunc) {
	if d.backup == nil {
		return ctx, func() {}
	}
	return context.WithTimeout(ctx, attemptTimeout)
}

// Write luôn chạy trên Primary, trong một transaction. Primary lỗi kết nối: trả ErrPrimaryDown (không ghi vào Backup).
func (d *DB) Write(ctx context.Context, fn func(context.Context, pgx.Tx) error) error {
	err := pgx.BeginFunc(ctx, d.primary, func(tx pgx.Tx) error { return fn(ctx, tx) })
	if IsConnErr(err) && ctx.Err() == nil {
		d.markDown()
		return errors.Join(ErrPrimaryDown, err)
	}
	return err
}

// Health kiểm tra từng DB riêng biệt.
func (d *DB) Health(ctx context.Context) (primaryOK, backupOK bool, backupConfigured bool) {
	ping := func(p *pgxpool.Pool) bool {
		c, cancel := context.WithTimeout(ctx, 2*time.Second)
		defer cancel()
		return p.Ping(c) == nil
	}
	primaryOK = ping(d.primary)
	if d.backup != nil {
		return primaryOK, ping(d.backup), true
	}
	return primaryOK, false, false
}
