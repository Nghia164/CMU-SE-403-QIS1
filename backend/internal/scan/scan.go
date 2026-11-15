// Package scan quét mã độc trong tệp tải lên bằng ClamAV (clamd, giao thức INSTREAM), tùy chọn (C23).
// Ảnh JPEG và PNG đã được giải mã rồi mã hóa lại (imageproc) nên đoạn mã nhúng bị loại bỏ; quét thêm giúp phòng thủ nhiều lớp,
// nhất là với WebP vốn được giữ nguyên byte.
package scan

import (
	"context"
	"encoding/binary"
	"errors"
	"fmt"
	"net"
	"strings"
	"time"
)

// Result của một lần quét.
type Result struct {
	Infected  bool
	Signature string
}

type Scanner interface {
	Scan(ctx context.Context, data []byte) (Result, error)
}

// Nop không quét gì (mặc định khi chưa cấu hình CLAMAV_ADDR).
type Nop struct{}

func (Nop) Scan(context.Context, []byte) (Result, error) { return Result{}, nil }

// ClamAV nói chuyện với clamd qua TCP (`host:port`).
type ClamAV struct {
	Addr    string
	Timeout time.Duration // mặc định 15 giây
}

const chunk = 64 * 1024

func (c ClamAV) Scan(ctx context.Context, data []byte) (Result, error) {
	to := c.Timeout
	if to <= 0 {
		to = 15 * time.Second
	}
	d := net.Dialer{Timeout: 3 * time.Second}
	conn, err := d.DialContext(ctx, "tcp", c.Addr)
	if err != nil {
		return Result{}, fmt.Errorf("không kết nối được ClamAV: %w", err)
	}
	defer conn.Close()
	_ = conn.SetDeadline(time.Now().Add(to))
	if dl, ok := ctx.Deadline(); ok {
		_ = conn.SetDeadline(dl)
	}
	if _, err := conn.Write([]byte("zINSTREAM\x00")); err != nil {
		return Result{}, err
	}
	for off := 0; off < len(data); off += chunk {
		end := off + chunk
		if end > len(data) {
			end = len(data)
		}
		var hdr [4]byte
		binary.BigEndian.PutUint32(hdr[:], uint32(end-off))
		if _, err := conn.Write(hdr[:]); err != nil {
			return Result{}, err
		}
		if _, err := conn.Write(data[off:end]); err != nil {
			return Result{}, err
		}
	}
	if _, err := conn.Write([]byte{0, 0, 0, 0}); err != nil {
		return Result{}, err
	}
	buf := make([]byte, 512)
	n, err := conn.Read(buf)
	if err != nil && n == 0 {
		return Result{}, fmt.Errorf("ClamAV không trả lời: %w", err)
	}
	return parse(strings.TrimRight(string(buf[:n]), "\x00\n "))
}

// parse đọc phản hồi dạng "stream: OK", "stream: Eicar-Test-Signature FOUND" hoặc "... ERROR".
func parse(resp string) (Result, error) {
	resp = strings.TrimSpace(strings.TrimPrefix(resp, "stream:"))
	switch {
	case resp == "OK":
		return Result{}, nil
	case strings.HasSuffix(resp, "FOUND"):
		return Result{Infected: true, Signature: strings.TrimSpace(strings.TrimSuffix(resp, "FOUND"))}, nil
	default:
		return Result{}, errors.New("ClamAV báo lỗi: " + resp)
	}
}
