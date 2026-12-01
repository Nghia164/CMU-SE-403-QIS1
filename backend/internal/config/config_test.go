package config

import (
	"testing"
	"time"
)

func TestAIWorkersAndJobTimeoutFromEnv(t *testing.T) {
	cases := []struct {
		workers, timeout string
		wantW            int
		wantT            time.Duration
	}{
		{"", "", 4, 2 * time.Minute},                       // mặc định
		{"8", "3m", 8, 3 * time.Minute},                    // cấu hình hợp lệ
		{"0", "1s", 1, 2 * time.Minute},                    // 0 worker không được phép; timeout quá ngắn dùng mặc định
		{"-3", "abc", 4, 2 * time.Minute},                  // giá trị sai dùng mặc định
		{"1000", "90s", 32, 90 * time.Second},              // quá lớn bị chặn ở 32
	}
	for _, c := range cases {
		t.Setenv("AI_WORKERS", c.workers)
		t.Setenv("AI_JOB_TIMEOUT", c.timeout)
		cfg := Load()
		if cfg.AIWorkers != c.wantW || cfg.AIJobTimeout != c.wantT {
			t.Fatalf("AI_WORKERS=%q AI_JOB_TIMEOUT=%q: workers=%d timeout=%v, muốn %d và %v",
				c.workers, c.timeout, cfg.AIWorkers, cfg.AIJobTimeout, c.wantW, c.wantT)
		}
	}
}

func TestSeedShowcaseFlagsAndPassword(t *testing.T) {
	cases := []struct {
		demo, showcase, pw string
		wantShow           bool
		wantPw             string
	}{
		{"", "", "", true, "Demo@12345"},          // mặc định dev: demo bật thì dữ liệu trình diễn bật, mật khẩu demo
		{"false", "", "", false, ""},              // bản chạy thật: không nạp
		{"false", "true", "", true, ""},           // demo công khai: nạp nhưng mật khẩu ngẫu nhiên
		{"false", "true", "M@tkhau-manh-1", true, "M@tkhau-manh-1"},
		{"true", "false", "", false, "Demo@12345"},
	}
	for _, c := range cases {
		t.Setenv("SEED_DEMO", c.demo)
		t.Setenv("SEED_SHOWCASE", c.showcase)
		t.Setenv("SEED_SHOWCASE_PASSWORD", c.pw)
		cfg := Load()
		if cfg.SeedShowcase != c.wantShow || cfg.SeedShowcasePassword != c.wantPw {
			t.Fatalf("SEED_DEMO=%q SEED_SHOWCASE=%q: showcase=%v pw=%q, muốn %v và %q", c.demo, c.showcase, cfg.SeedShowcase, cfg.SeedShowcasePassword, c.wantShow, c.wantPw)
		}
	}
}

func TestMediaBaseURLDefaultsToBackendWhenNoR2(t *testing.T) {
	cases := []struct{ port, api, media, r2, want string }{
		{"", "", "", "", "http://localhost:8080/media"},                                    // dev: backend tự phục vụ ảnh
		{"9000", "", "", "", "http://localhost:9000/media"},                                 // theo PORT
		{"8080", "https://api.masm.vn/", "", "", "https://api.masm.vn/media"},               // demo công khai
		{"8080", "https://api.masm.vn", "https://img.masm.vn", "", "https://img.masm.vn"},   // đã đặt rõ thì giữ
		{"8080", "https://api.masm.vn", "", "acc", ""},                                      // có R2: phải đặt MEDIA_BASE_URL, không tự đoán
	}
	for _, c := range cases {
		t.Setenv("PORT", c.port)
		t.Setenv("API_PUBLIC_URL", c.api)
		t.Setenv("MEDIA_BASE_URL", c.media)
		t.Setenv("R2_ACCOUNT_ID", c.r2)
		if got := Load().MediaBaseURL; got != c.want {
			t.Fatalf("%+v: MediaBaseURL = %q", c, got)
		}
	}
}
