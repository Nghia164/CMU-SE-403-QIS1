package breaker

import (
	"bytes"
	"errors"
	"strings"
	"testing"
	"time"
)

func TestBreakerOpensAndRecovers(t *testing.T) {
	now := time.Now()
	b := New("t1", 3, 10*time.Second)
	b.now = func() time.Time { return now }
	for i := 0; i < 3; i++ {
		if !b.Allow() {
			t.Fatalf("lần %d phải cho qua", i)
		}
		b.Record(false)
	}
	if b.Allow() {
		t.Fatal("sau 3 lỗi liên tiếp mạch phải mở")
	}
	now = now.Add(11 * time.Second)
	if !b.Allow() {
		t.Fatal("hết thời gian chờ phải cho một yêu cầu thử")
	}
	if b.Allow() {
		t.Fatal("chỉ một yêu cầu thử tại một thời điểm")
	}
	b.Record(true)
	if !b.Allow() {
		t.Fatal("thử thành công thì đóng mạch")
	}
}

func TestFailedProbeReopens(t *testing.T) {
	now := time.Now()
	b := New("t2", 1, 5*time.Second)
	b.now = func() time.Time { return now }
	b.Record(false)
	now = now.Add(6 * time.Second)
	if !b.Allow() {
		t.Fatal("phải cho một yêu cầu thử")
	}
	b.Record(false)
	if b.Allow() {
		t.Fatal("thử thất bại thì mở lại ngay")
	}
}

func TestDoClassifiesErrors(t *testing.T) {
	b := New("t3", 2, time.Minute)
	callerErr := errors.New("4xx")
	isFail := func(err error) bool { return !errors.Is(err, callerErr) }
	for i := 0; i < 5; i++ {
		if err := b.Do(func() error { return callerErr }, isFail); !errors.Is(err, callerErr) {
			t.Fatalf("lỗi của người gọi phải đi qua nguyên vẹn, nhận %v", err)
		}
	}
	if b.Open() {
		t.Fatal("lỗi của người gọi không được làm mở mạch")
	}
	svcErr := errors.New("503")
	b.Do(func() error { return svcErr }, isFail)
	b.Do(func() error { return svcErr }, isFail)
	called := false
	if err := b.Do(func() error { called = true; return nil }, isFail); !errors.Is(err, ErrOpen) || called {
		t.Fatalf("mạch mở phải trả ErrOpen và không gọi fn (err=%v called=%v)", err, called)
	}
}

func TestWriteMetrics(t *testing.T) {
	b := New("t4-metrics", 1, time.Minute)
	b.Record(false)
	var buf bytes.Buffer
	WriteMetrics(&buf)
	if !strings.Contains(buf.String(), `masm_circuit_open{name="t4-metrics"} 1`) {
		t.Fatalf("thiếu số liệu:\n%s", buf.String())
	}
}
