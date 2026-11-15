// checkservices kiểm tra các dịch vụ ngoài mà backend phụ thuộc, bằng chính thông tin cấu hình thật (C22):
// Postgres (Supabase), Redis, kho ảnh R2 (hoặc S3 tương thích), SMTP, ClamAV, AI Service.
//
//	set -a; . infra/.env; set +a
//	go run ./cmd/checkservices                       # kiểm tra mọi dịch vụ đã cấu hình, bỏ qua dịch vụ chưa cấu hình
//	go run ./cmd/checkservices -require postgres,redis,r2   # thiếu cấu hình dịch vụ nào trong danh sách cũng tính là thất bại
//	go run ./cmd/checkservices -only smtp -mail-to ban@example.com
//
// Công cụ KHÔNG ghi dữ liệu người dùng: chỉ dùng khóa tạm `masm-check/...` trong R2 và `masm:check:*` trong Redis, và xóa sau khi dùng.
// Thoát mã 1 nếu có kiểm tra thất bại.
package main

import (
	"bytes"
	"context"
	"encoding/json"
	"flag"
	"fmt"
	"image"
	"image/jpeg"
	"io"
	"net/http"
	"net/url"
	"os"
	"sort"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/redis/go-redis/v9"

	"masm/backend/internal/config"
	"masm/backend/internal/httpapi"
	"masm/backend/internal/scan"
	"masm/backend/internal/storage"
	"masm/backend/migrations"
)

type status string

const (
	pass status = "PASS"
	fail status = "FAIL"
	skip status = "SKIP"
	warn status = "WARN"
)

type check struct {
	service string
	name    string
	st      status
	detail  string
	took    time.Duration
}

var results []check

func record(service, name string, st status, detail string, t0 time.Time) {
	results = append(results, check{service, name, st, detail, time.Since(t0).Round(time.Millisecond)})
}

func run(service, name string, fn func() (status, string)) {
	t0 := time.Now()
	st, d := fn()
	record(service, name, st, d, t0)
}

func main() {
	only := flag.String("only", "", "chỉ chạy các dịch vụ này (postgres,redis,r2,smtp,clamav,ai), cách nhau bằng dấu phẩy")
	require := flag.String("require", "", "các dịch vụ bắt buộc phải được cấu hình; thiếu cấu hình tính là thất bại")
	mailTo := flag.String("mail-to", "", "địa chỉ nhận thư thử khi kiểm tra SMTP (bắt buộc để thử gửi)")
	asJSON := flag.Bool("json", false, "in kết quả dạng JSON")
	timeout := flag.Duration("timeout", 20*time.Second, "thời gian tối đa mỗi dịch vụ")
	flag.Parse()

	cfg := config.Load()
	want := func(s string) bool { return *only == "" || contains(*only, s) }
	required := func(s string) bool { return contains(*require, s) }
	notConfigured := func(service, why string) {
		st := skip
		if required(service) {
			st = fail
			why += " (bắt buộc theo -require)"
		}
		record(service, "cấu hình", st, why, time.Now())
	}

	each := func(service string, fn func(ctx context.Context)) {
		ctx, cancel := context.WithTimeout(context.Background(), *timeout)
		defer cancel()
		fn(ctx)
	}

	if want("postgres") {
		if cfg.DatabaseURL == "" {
			notConfigured("postgres", "DATABASE_URL trống")
		} else {
			each("postgres", func(ctx context.Context) { checkPostgres(ctx, cfg.DatabaseURL) })
		}
	}
	if want("redis") {
		if cfg.RedisURL == "" {
			notConfigured("redis", "REDIS_URL trống")
		} else {
			each("redis", func(ctx context.Context) { checkRedis(ctx, cfg.RedisURL) })
		}
	}
	if want("r2") {
		if cfg.R2AccountID == "" && os.Getenv("S3_ENDPOINT") == "" || cfg.R2Bucket == "" {
			notConfigured("r2", "thiếu R2_ACCOUNT_ID (hoặc S3_ENDPOINT) và R2_BUCKET")
		} else {
			each("r2", func(ctx context.Context) { checkR2(ctx, cfg) })
		}
	}
	if want("smtp") {
		if cfg.SMTPAddr == "" {
			notConfigured("smtp", "SMTP_ADDR trống")
		} else {
			each("smtp", func(ctx context.Context) { checkSMTP(ctx, cfg, *mailTo) })
		}
	}
	if want("clamav") {
		if cfg.ClamAVAddr == "" {
			notConfigured("clamav", "CLAMAV_ADDR trống")
		} else {
			each("clamav", func(ctx context.Context) { checkClamAV(ctx, cfg.ClamAVAddr) })
		}
	}
	if want("ai") {
		if cfg.AIServiceURL == "" {
			notConfigured("ai", "AI_SERVICE_URL trống")
		} else {
			each("ai", func(ctx context.Context) { checkAI(ctx, cfg) })
		}
	}

	failed := report(*asJSON)
	if failed {
		os.Exit(1)
	}
}

func contains(list, item string) bool {
	for _, s := range strings.Split(list, ",") {
		if strings.TrimSpace(s) == item {
			return true
		}
	}
	return false
}

func report(asJSON bool) (failed bool) {
	for _, r := range results {
		if r.st == fail {
			failed = true
		}
	}
	if asJSON {
		type row struct {
			Service string `json:"service"`
			Check   string `json:"check"`
			Status  string `json:"status"`
			Detail  string `json:"detail"`
			Ms      int64  `json:"ms"`
		}
		var out []row
		for _, r := range results {
			out = append(out, row{r.service, r.name, string(r.st), r.detail, r.took.Milliseconds()})
		}
		_ = json.NewEncoder(os.Stdout).Encode(map[string]any{"ok": !failed, "checks": out})
		return
	}
	fmt.Println()
	for _, r := range results {
		fmt.Printf("%-4s  %-9s %-34s %6s  %s\n", r.st, r.service, r.name, r.took, r.detail)
	}
	n := map[status]int{}
	for _, r := range results {
		n[r.st]++
	}
	fmt.Printf("\nKết quả: %d đạt, %d thất bại, %d cảnh báo, %d bỏ qua\n", n[pass], n[fail], n[warn], n[skip])
	if n[skip] > 0 {
		fmt.Println("Dịch vụ bị bỏ qua là dịch vụ chưa cấu hình; dùng -require để coi đó là thất bại.")
	}
	return
}

/* ---------------- Postgres ---------------- */

func checkPostgres(ctx context.Context, dsn string) {
	t0 := time.Now()
	conn, err := pgx.Connect(ctx, dsn)
	if err != nil {
		record("postgres", "kết nối", fail, redact(err.Error(), dsn), t0)
		return
	}
	defer conn.Close(context.Background())
	record("postgres", "kết nối", pass, "", t0)

	run("postgres", "truy vấn cơ bản", func() (status, string) {
		var v string
		if err := conn.QueryRow(ctx, `select version()`).Scan(&v); err != nil {
			return fail, err.Error()
		}
		return pass, firstWords(v, 2)
	})
	run("postgres", "extension pgvector", func() (status, string) {
		var n int
		if err := conn.QueryRow(ctx, `select count(*) from pg_extension where extname='vector'`).Scan(&n); err != nil {
			return fail, err.Error()
		}
		if n == 0 {
			return fail, "chưa bật extension vector (migration 001 cần nó)"
		}
		return pass, ""
	})
	run("postgres", "migration đã áp dụng đủ", func() (status, string) {
		var exists bool
		if err := conn.QueryRow(ctx, `select to_regclass('public.schema_migrations') is not null`).Scan(&exists); err != nil {
			return fail, err.Error()
		}
		if !exists {
			return fail, "chưa có bảng schema_migrations: chạy migrate hoặc khởi động backend một lần"
		}
		applied := map[string]bool{}
		rows, err := conn.Query(ctx, `select name from schema_migrations`)
		if err != nil {
			return fail, err.Error()
		}
		for rows.Next() {
			var n string
			_ = rows.Scan(&n)
			applied[n] = true
		}
		rows.Close()
		entries, _ := migrations.FS.ReadDir(".")
		var pending []string
		for _, e := range entries {
			if strings.HasSuffix(e.Name(), ".sql") && !applied[e.Name()] {
				pending = append(pending, e.Name())
			}
		}
		sort.Strings(pending)
		if len(pending) > 0 {
			return fail, "chưa áp dụng: " + strings.Join(pending, ", ")
		}
		return pass, fmt.Sprintf("%d migration", len(applied))
	})
	run("postgres", "RLS bật ở mọi bảng public", func() (status, string) {
		rows, err := conn.Query(ctx, `select tablename from pg_tables where schemaname='public' and not rowsecurity and tablename <> 'schema_migrations' order by 1`)
		if err != nil {
			return fail, err.Error()
		}
		defer rows.Close()
		var off []string
		for rows.Next() {
			var n string
			_ = rows.Scan(&n)
			off = append(off, n)
		}
		if len(off) > 0 {
			return fail, "bảng chưa bật RLS (khóa anon của Supabase đọc được): " + strings.Join(off, ", ")
		}
		return pass, ""
	})
	run("postgres", "bảng chính có dữ liệu mẫu hợp lệ", func() (status, string) {
		var users, listings int
		if err := conn.QueryRow(ctx, `select (select count(*) from users), (select count(*) from listings)`).Scan(&users, &listings); err != nil {
			return fail, err.Error()
		}
		return pass, fmt.Sprintf("%d người dùng, %d tin", users, listings)
	})
}

/* ---------------- Redis ---------------- */

func checkRedis(ctx context.Context, rawURL string) {
	t0 := time.Now()
	opt, err := redis.ParseURL(rawURL)
	if err != nil {
		record("redis", "REDIS_URL hợp lệ", fail, err.Error(), t0)
		return
	}
	rdb := redis.NewClient(opt)
	defer rdb.Close()
	if err := rdb.Ping(ctx).Err(); err != nil {
		record("redis", "kết nối (PING)", fail, redact(err.Error(), rawURL), t0)
		return
	}
	record("redis", "kết nối (PING)", pass, "", t0)

	run("redis", "ghi, đọc và hết hạn khóa", func() (status, string) {
		k := fmt.Sprintf("masm:check:kv:%d", time.Now().UnixNano())
		if err := rdb.Set(ctx, k, "ok", 30*time.Second).Err(); err != nil {
			return fail, err.Error()
		}
		defer rdb.Del(context.Background(), k)
		v, err := rdb.Get(ctx, k).Result()
		if err != nil || v != "ok" {
			return fail, fmt.Sprintf("đọc lại: %q %v", v, err)
		}
		if ttl := rdb.TTL(ctx, k).Val(); ttl <= 0 || ttl > 30*time.Second {
			return fail, fmt.Sprintf("TTL sai: %v", ttl)
		}
		return pass, ""
	})
	run("redis", "hàng đợi (LPUSH/BRPOP) như hàng đợi AI", func() (status, string) {
		k := fmt.Sprintf("masm:check:q:%d", time.Now().UnixNano())
		defer rdb.Del(context.Background(), k)
		if err := rdb.LPush(ctx, k, "job1").Err(); err != nil {
			return fail, err.Error()
		}
		r, err := rdb.BRPop(ctx, 2*time.Second, k).Result()
		if err != nil || len(r) != 2 || r[1] != "job1" {
			return fail, fmt.Sprintf("BRPOP: %v %v", r, err)
		}
		return pass, ""
	})
	run("redis", "Pub/Sub như thông báo realtime", func() (status, string) {
		ch := fmt.Sprintf("masm:check:ps:%d", time.Now().UnixNano())
		sub := rdb.Subscribe(ctx, ch)
		defer sub.Close()
		if _, err := sub.Receive(ctx); err != nil {
			return fail, err.Error()
		}
		if err := rdb.Publish(ctx, ch, "hello").Err(); err != nil {
			return fail, err.Error()
		}
		select {
		case m := <-sub.Channel():
			if m.Payload != "hello" {
				return fail, "nhận sai nội dung: " + m.Payload
			}
			return pass, ""
		case <-time.After(3 * time.Second):
			return fail, "không nhận được thông báo trong 3 giây"
		}
	})
	run("redis", "chính sách bộ nhớ", func() (status, string) {
		res, err := rdb.ConfigGet(ctx, "maxmemory-policy").Result()
		if err != nil {
			return warn, "không đọc được cấu hình (dịch vụ có thể chặn CONFIG): " + err.Error()
		}
		if p := res["maxmemory-policy"]; p == "allkeys-lru" || p == "volatile-lru" || p == "allkeys-lfu" || p == "volatile-lfu" {
			return warn, "chính sách " + p + " có thể xóa khóa của hàng đợi AI khi đầy bộ nhớ; nên dùng noeviction hoặc tách Redis cho cache"
		}
		return pass, res["maxmemory-policy"]
	})
}

/* ---------------- R2 / S3 ---------------- */

func tinyJPEG() []byte {
	var b bytes.Buffer
	_ = jpeg.Encode(&b, image.NewRGBA(image.Rect(0, 0, 8, 8)), nil)
	return b.Bytes()
}

func checkR2(ctx context.Context, cfg config.Config) {
	t0 := time.Now()
	r2, err := storage.NewR2(storage.R2Config{AccountID: cfg.R2AccountID, AccessKeyID: cfg.R2AccessKeyID, SecretAccessKey: cfg.R2SecretKey, Bucket: cfg.R2Bucket, Endpoint: os.Getenv("S3_ENDPOINT")})
	if err != nil {
		record("r2", "khởi tạo client", fail, err.Error(), t0)
		return
	}
	record("r2", "khởi tạo client", pass, "", t0)

	key := fmt.Sprintf("masm-check/%d.jpg", time.Now().UnixNano())
	data := tinyJPEG()
	defer func() { _ = r2.Delete(context.Background(), key) }()

	run("r2", "ghi object (Put)", func() (status, string) {
		if err := r2.Put(ctx, key, "image/jpeg", data); err != nil {
			return fail, hint(err)
		}
		return pass, ""
	})
	run("r2", "đọc lại đúng nội dung (Get)", func() (status, string) {
		b, err := r2.Get(ctx, key, 1<<20)
		if err != nil {
			return fail, hint(err)
		}
		if !bytes.Equal(b, data) {
			return fail, "nội dung đọc lại khác nội dung đã ghi"
		}
		return pass, ""
	})
	run("r2", "kiểm tra tồn tại (Head)", func() (status, string) {
		ok, err := r2.Exists(ctx, key)
		if err != nil || !ok {
			return fail, fmt.Sprintf("exists=%v %v", ok, err)
		}
		return pass, ""
	})
	pkey := fmt.Sprintf("masm-check/presign-%d.jpg", time.Now().UnixNano())
	defer func() { _ = r2.Delete(context.Background(), pkey) }()
	var u string
	run("r2", "tạo presigned URL", func() (status, string) {
		var err error
		u, err = r2.PresignPut(ctx, pkey, "image/jpeg", int64(len(data)), time.Minute)
		if err != nil {
			return fail, err.Error()
		}
		return pass, ""
	})
	if u != "" {
		put := func(body []byte, ctype string) (int, error) {
			req, _ := http.NewRequestWithContext(ctx, "PUT", u, bytes.NewReader(body))
			req.Header.Set("Content-Type", ctype)
			resp, err := http.DefaultClient.Do(req)
			if err != nil {
				return 0, err
			}
			defer resp.Body.Close()
			_, _ = io.Copy(io.Discard, resp.Body)
			return resp.StatusCode, nil
		}
		run("r2", "tải lên bằng presigned URL (như trình duyệt)", func() (status, string) {
			c, err := put(data, "image/jpeg")
			if err != nil || c != 200 {
				return fail, fmt.Sprintf("HTTP %d %v", c, err)
			}
			return pass, ""
		})
		run("r2", "URL chặn khác Content-Type và kích thước", func() (status, string) {
			if c, err := put(data, "text/html"); err == nil && c == 200 {
				return fail, "khác Content-Type mà vẫn được tải lên"
			}
			if c, err := put(append(append([]byte{}, data...), make([]byte, 64)...), "image/jpeg"); err == nil && c == 200 {
				return fail, "lớn hơn kích thước đã ký mà vẫn được tải lên"
			}
			return pass, ""
		})
	}
	run("r2", "xóa object (Delete)", func() (status, string) {
		if err := r2.Delete(ctx, key); err != nil {
			return fail, hint(err)
		}
		if ok, _ := r2.Exists(ctx, key); ok {
			return fail, "xóa rồi mà vẫn còn"
		}
		return pass, ""
	})
	run("r2", "CORS cho trình duyệt", func() (status, string) {
		return warn, "công cụ không kiểm tra được CORS từ phía máy chủ: mở bảng điều khiển R2, bật CORS cho PUT/GET từ origin của web (docs/DEPLOYMENT.md mục 2) rồi thử tải ảnh từ trình duyệt"
	})
}

func hint(err error) string {
	m := err.Error()
	switch {
	case strings.Contains(m, "AccessDenied") || strings.Contains(m, "403"):
		return "bị từ chối quyền (khóa API thiếu quyền Object Read & Write cho bucket này?): " + m
	case strings.Contains(m, "NoSuchBucket"):
		return "bucket không tồn tại: kiểm tra R2_BUCKET"
	}
	return m
}

/* ---------------- SMTP ---------------- */

func checkSMTP(ctx context.Context, cfg config.Config, to string) {
	if to == "" {
		record("smtp", "gửi thư thử", skip, "đặt -mail-to <địa chỉ> để gửi thư thử (công cụ không gửi cho ai nếu bạn không chỉ định)", time.Now())
		return
	}
	run("smtp", "gửi thư thử tới "+to, func() (status, string) {
		m := httpapi.SMTPMailer{Addr: cfg.SMTPAddr, User: cfg.SMTPUser, Pass: cfg.SMTPPass, From: cfg.SMTPFrom}
		done := make(chan error, 1)
		go func() {
			done <- m.Send(to, "MASM: kiểm tra gửi email", "Đây là thư thử từ công cụ checkservices. Nếu bạn nhận được thư này, SMTP đã hoạt động.")
		}()
		select {
		case err := <-done:
			if err != nil {
				return fail, redact(err.Error(), cfg.SMTPPass)
			}
			return pass, "máy chủ SMTP đã nhận thư; hãy mở hộp thư xem thư có tới và không vào mục spam"
		case <-ctx.Done():
			return fail, "quá thời gian chờ"
		}
	})
}

/* ---------------- ClamAV ---------------- */

func checkClamAV(ctx context.Context, addr string) {
	c := scan.ClamAV{Addr: addr}
	run("clamav", "quét tệp sạch", func() (status, string) {
		r, err := c.Scan(ctx, tinyJPEG())
		if err != nil {
			return fail, err.Error()
		}
		if r.Infected {
			return fail, "báo nhiễm với ảnh sạch: " + r.Signature
		}
		return pass, ""
	})
	run("clamav", "phát hiện tệp thử EICAR", func() (status, string) {
		// Chuỗi kiểm thử chuẩn EICAR (vô hại), ghép từ nhiều đoạn để mã nguồn này không bị phần mềm diệt virus chặn.
		eicar := "X5O!P%@AP[4\\PZX54(P^)7CC)7}$" + "EICAR-STANDARD-ANTIVIRUS" + "-TEST-FILE!$H+H*"
		r, err := c.Scan(ctx, []byte(eicar))
		if err != nil {
			return fail, err.Error()
		}
		if !r.Infected {
			return fail, "ClamAV không phát hiện tệp EICAR: kiểm tra cơ sở dữ liệu virus đã cập nhật chưa"
		}
		return pass, r.Signature
	})
}

/* ---------------- AI Service ---------------- */

func checkAI(ctx context.Context, cfg config.Config) {
	base := strings.TrimRight(cfg.AIServiceURL, "/")
	get := func(path string) (int, []byte, error) {
		req, _ := http.NewRequestWithContext(ctx, "GET", base+path, nil)
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			return 0, nil, err
		}
		defer resp.Body.Close()
		b, _ := io.ReadAll(io.LimitReader(resp.Body, 1<<16))
		return resp.StatusCode, b, nil
	}
	var health map[string]any
	run("ai", "healthz", func() (status, string) {
		c, b, err := get("/healthz")
		if err != nil {
			return fail, err.Error()
		}
		if c != 200 {
			return fail, fmt.Sprintf("HTTP %d", c)
		}
		_ = json.Unmarshal(b, &health)
		return pass, fmt.Sprintf("llm=%v gateway=%v", health["llm"], health["gateway"])
	})
	if health != nil {
		run("ai", "dùng Gemini thật", func() (status, string) {
			if health["llm"] == "gemini" {
				return pass, ""
			}
			return warn, fmt.Sprintf("đang dùng llm=%v (không phải gemini): đặt GEMINI_API_KEY nếu cần gợi ý thật", health["llm"])
		})
		run("ai", "Gateway cho dữ liệu giá", func() (status, string) {
			switch health["gateway"] {
			case "ok":
				return pass, ""
			case "disabled":
				return warn, "chưa cấu hình GATEWAY_URL (profile ha): AI không có dữ liệu giá của nền tảng và không sinh được embedding"
			default:
				return fail, fmt.Sprintf("Gateway: %v", health["gateway"])
			}
		})
	}
	run("ai", "token dịch vụ được chấp nhận", func() (status, string) {
		if cfg.AIServiceToken == "" {
			return warn, "AI_SERVICE_TOKEN trống"
		}
		req, _ := http.NewRequestWithContext(ctx, "GET", base+"/v1/jobs/khong-ton-tai", nil)
		req.Header.Set("Authorization", "Bearer "+cfg.AIServiceToken)
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			return fail, err.Error()
		}
		resp.Body.Close()
		switch resp.StatusCode {
		case 404: // qua xác thực rồi mới báo không có job
			return pass, ""
		case 401:
			return fail, "AI Service từ chối token: AI_SERVICE_TOKEN của backend khác của ai-service"
		}
		return warn, fmt.Sprintf("HTTP %d", resp.StatusCode)
	})
}

/* ---------------- tiện ích ---------------- */

// redact bỏ mật khẩu hoặc chuỗi bí mật khỏi thông điệp lỗi trước khi in.
func redact(msg string, secrets ...string) string {
	for _, s := range secrets {
		if s == "" {
			continue
		}
		msg = strings.ReplaceAll(msg, s, "***")
		if u, err := url.Parse(s); err == nil && u.User != nil {
			if p, ok := u.User.Password(); ok && p != "" {
				msg = strings.ReplaceAll(msg, p, "***")
			}
		}
	}
	return msg
}

func firstWords(s string, n int) string {
	f := strings.Fields(s)
	if len(f) > n {
		f = f[:n]
	}
	return strings.Join(f, " ")
}


