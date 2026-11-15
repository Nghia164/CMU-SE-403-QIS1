package main

import (
	"context"
	"io"
	"net"
	"strings"
	"testing"
	"time"

	"github.com/alicebob/miniredis/v2"
)

func reset() { results = nil }

func statuses(service string) map[string]status {
	m := map[string]status{}
	for _, r := range results {
		if r.service == service {
			m[r.name] = r.st
		}
	}
	return m
}

func TestRedisChecksAgainstMiniredis(t *testing.T) {
	reset()
	mr := miniredis.RunT(t)
	checkRedis(context.Background(), "redis://"+mr.Addr())
	for name, st := range statuses("redis") {
		if st == fail {
			t.Errorf("kiểm tra %q thất bại: %v", name, results)
		}
	}
	if len(statuses("redis")) < 5 {
		t.Fatalf("thiếu kiểm tra: %v", statuses("redis"))
	}
	// Dọn: không để lại khóa kiểm tra.
	for _, k := range mr.Keys() {
		if strings.HasPrefix(k, "masm:check:") {
			t.Errorf("còn sót khóa %s", k)
		}
	}
}

func TestRedisChecksReportConnectionFailure(t *testing.T) {
	reset()
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	checkRedis(ctx, "redis://127.0.0.1:1")
	if st := statuses("redis")["kết nối (PING)"]; st != fail {
		t.Fatalf("phải thất bại khi không kết nối được: %v", results)
	}
	if len(results) != 1 {
		t.Fatalf("không chạy tiếp các kiểm tra khác khi chưa kết nối: %v", results)
	}
}

func TestRedactHidesPasswords(t *testing.T) {
	got := redact("dial postgres://u:S3cret@host/db failed; password S3cret", "postgres://u:S3cret@host/db")
	if strings.Contains(got, "S3cret") {
		t.Fatalf("lộ mật khẩu: %s", got)
	}
}

func TestClamAVChecksWithFakeServer(t *testing.T) {
	reset()
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	go func() {
		for {
			conn, err := ln.Accept()
			if err != nil {
				return
			}
			go func() {
				defer conn.Close()
				buf, _ := io.ReadAll(io.LimitReader(conn, 1<<20)) // đọc đến khi ngừng gửi (khối kết thúc 0)
				_ = buf
			}()
		}
	}()
	// Server giả không trả lời đúng giao thức nên cả hai kiểm tra phải THẤT BẠI (không được tự coi là đạt).
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	checkClamAV(ctx, ln.Addr().String())
	for name, st := range statuses("clamav") {
		if st == pass {
			t.Errorf("%q không được đạt khi clamd không trả lời", name)
		}
	}
}

func TestContains(t *testing.T) {
	if !contains("postgres, redis", "redis") || contains("postgres,redis", "r2") || contains("", "r2") {
		t.Fatal("contains sai")
	}
}

func TestReportFailsOnAnyFail(t *testing.T) {
	reset()
	record("x", "a", pass, "", time.Now())
	record("x", "b", skip, "", time.Now())
	if report(true) {
		t.Fatal("pass và skip không được tính là thất bại")
	}
	record("x", "c", fail, "", time.Now())
	if !report(true) {
		t.Fatal("có fail phải báo thất bại")
	}
}
