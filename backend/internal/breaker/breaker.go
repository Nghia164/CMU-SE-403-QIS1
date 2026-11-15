// Package breaker là ngắt mạch dùng chung cho mọi cuộc gọi ra dịch vụ ngoài (G9): AI Service, SMTP, Expo Push, R2.
// Sau `threshold` lần lỗi liên tiếp thì từ chối ngay trong `cooldown` thay vì để mỗi yêu cầu chờ hết timeout;
// hết thời gian chờ cho đúng một yêu cầu thử (half-open), thành công thì đóng mạch.
package breaker

import (
	"errors"
	"fmt"
	"io"
	"log/slog"
	"sort"
	"sync"
	"time"
)

// ErrOpen trả về khi mạch đang mở và yêu cầu bị từ chối mà không gọi dịch vụ.
var ErrOpen = errors.New("breaker: mạch đang mở, dịch vụ ngoài vừa lỗi liên tiếp")

type Breaker struct {
	name      string
	mu        sync.Mutex
	threshold int
	cooldown  time.Duration
	fails     int
	openUntil time.Time
	probing   bool
	now       func() time.Time
}

var (
	regMu    sync.Mutex
	registry = map[string]*Breaker{}
)

// New tạo ngắt mạch và đăng ký tên để xuất ra /metrics (masm_circuit_open). Trùng tên thì bản mới thay bản cũ.
func New(name string, threshold int, cooldown time.Duration) *Breaker {
	b := &Breaker{name: name, threshold: threshold, cooldown: cooldown, now: time.Now}
	regMu.Lock()
	registry[name] = b
	regMu.Unlock()
	return b
}

// Allow cho biết có được gọi dịch vụ không. Gọi Record ngay sau khi có kết quả.
func (b *Breaker) Allow() bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.fails < b.threshold {
		return true
	}
	if b.now().Before(b.openUntil) || b.probing {
		return false
	}
	b.probing = true // một yêu cầu thử, các yêu cầu khác tiếp tục bị từ chối tới khi có kết quả
	return true
}

// Record ghi kết quả. ok=false là lỗi do dịch vụ (mạng, timeout, 5xx); lỗi do người gọi (4xx) thì truyền ok=true.
func (b *Breaker) Record(ok bool) {
	b.mu.Lock()
	defer b.mu.Unlock()
	b.probing = false
	if ok {
		if b.fails >= b.threshold {
			slog.Info("breaker: đóng mạch", "name", b.name)
		}
		b.fails = 0
		return
	}
	b.fails++
	if b.fails == b.threshold || (b.fails > b.threshold && b.fails%b.threshold == 0) {
		slog.Warn("breaker: mở mạch", "name", b.name, "fails", b.fails, "cooldown", b.cooldown.String())
	}
	if b.fails >= b.threshold {
		b.openUntil = b.now().Add(b.cooldown)
	}
}

// Do chạy fn qua ngắt mạch. isFailure phân loại lỗi: nil nghĩa là mọi lỗi đều là lỗi của dịch vụ.
func (b *Breaker) Do(fn func() error, isFailure func(error) bool) error {
	if !b.Allow() {
		return ErrOpen
	}
	err := fn()
	fail := err != nil && (isFailure == nil || isFailure(err))
	b.Record(!fail)
	return err
}

// Open cho biết mạch đang từ chối yêu cầu.
func (b *Breaker) Open() bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.fails >= b.threshold && (b.now().Before(b.openUntil) || b.probing)
}

// WriteMetrics ghi masm_circuit_open{name} (1 = đang mở) theo định dạng Prometheus.
func WriteMetrics(w io.Writer) {
	regMu.Lock()
	names := make([]string, 0, len(registry))
	for n := range registry {
		names = append(names, n)
	}
	sort.Strings(names)
	bs := make([]*Breaker, len(names))
	for i, n := range names {
		bs[i] = registry[n]
	}
	regMu.Unlock()
	if len(bs) == 0 {
		return
	}
	fmt.Fprint(w, "# TYPE masm_circuit_open gauge\n")
	for i, b := range bs {
		v := 0
		if b.Open() {
			v = 1
		}
		fmt.Fprintf(w, "masm_circuit_open{name=%q} %d\n", names[i], v)
	}
}
