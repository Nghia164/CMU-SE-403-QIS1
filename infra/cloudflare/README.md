# Cấu hình Cloudflare (G4)

Phần này **làm trên bảng điều khiển Cloudflare, cần tài khoản và tên miền**; chưa thử vì chưa có tài khoản. Mọi thứ phía máy chủ đã sẵn sàng
(TLS ở Nginx, lấy IP thật từ `CF-Connecting-IP`, giới hạn tần suất theo IP trả 429, tường lửa theo dải Cloudflare). Làm theo thứ tự.
Giả sử tên miền là `example.vn`, API ở `api.example.vn`, ảnh ở `img.example.vn`; thay bằng tên miền thật.

Gói Free đủ cho các bước dưới (5 luật WAF tùy chỉnh, 1 luật giới hạn tần suất).

## 1. DNS và TLS
1. DNS: bản ghi `A` `api` trỏ tới IP máy chủ Docker, **Proxied (mây cam)**. Web và admin do Vercel quản lý riêng (CNAME theo hướng dẫn của Vercel, **DNS only** để Vercel tự cấp chứng chỉ).
2. SSL/TLS > Overview: chế độ **Full (strict)**.
3. SSL/TLS > Origin Server > Create Certificate (RSA, 15 năm, hostname `api.example.vn`). Lưu chứng chỉ thành `infra/nginx/certs/origin.pem`, khóa thành `infra/nginx/certs/origin.key` trên máy chủ (không commit), rồi `cp infra/nginx/tls.conf.template infra/nginx/enabled/tls.conf && docker compose up -d nginx`.
4. SSL/TLS > Edge Certificates: bật **Always Use HTTPS**, **Minimum TLS Version 1.2**, **Automatic HTTPS Rewrites**.
5. (Tùy chọn, chặt hơn) SSL/TLS > Origin Server > bật **Authenticated Origin Pulls**, rồi bỏ dấu `#` hai dòng `ssl_client_certificate`/`ssl_verify_client` trong `tls.conf` (tải CA của Cloudflare như hướng dẫn trong file).

Kiểm tra: `curl -I https://api.example.vn/healthz` trả 200; `curl -I http://IP-may-chu/healthz` từ máy ngoài dải Cloudflare phải **không kết nối được** (tường lửa, mục 5).

## 2. WAF (Security > WAF > Custom rules)
Tạo theo thứ tự; trường hợp nghi ngờ chọn **Managed Challenge** thay vì Block.

| # | Tên | Biểu thức | Hành động |
|---|---|---|---|
| 1 | Chặn đường dẫn nội bộ | `(http.host eq "api.example.vn" and (starts_with(http.request.uri.path, "/metrics") or starts_with(http.request.uri.path, "/debug")))` | Block |
| 2 | Chỉ cho phương thức API | `(http.host eq "api.example.vn" and not http.request.method in {"GET" "POST" "PUT" "PATCH" "DELETE" "OPTIONS" "HEAD"})` | Block |
| 3 | Đăng nhập/đăng ký từ nguồn đáng ngờ | `(http.host eq "api.example.vn" and starts_with(http.request.uri.path, "/api/v1/auth/") and cf.threat_score gt 20)` | Managed Challenge |
| 4 | Bot không phải trình duyệt vào API đăng nhập | `(http.host eq "api.example.vn" and starts_with(http.request.uri.path, "/api/v1/auth/") and not cf.client.bot and http.user_agent eq "")` | Block |

Nhớ: app di động và trình duyệt gọi API trực tiếp nên **đừng** đặt Challenge cho toàn bộ `/api/` (app không giải được thử thách). Chỉ áp cho `/api/v1/auth/`
khi chắc là web; nếu app di động bị chặn khi đăng nhập thì chuyển luật 3 sang Log và dựa vào giới hạn tần suất.

Security > WAF > Managed rules: bật **Cloudflare Managed Ruleset** (Free) ở chế độ mặc định.
Security > Bots: bật **Bot Fight Mode**. Nếu app di động bị chặn do UA lạ thì tắt, vì Free không cho ngoại lệ.

## 3. Giới hạn tần suất (Security > WAF > Rate limiting rules)
Bổ sung cho Nginx (20 yêu cầu/giây/IP cho `/api/`, 30 yêu cầu/phút/IP cho `/api/v1/auth/`), chặn sớm ngay tại biên.

| Tên | Biểu thức | Đặc trưng đếm | Ngưỡng | Hành động |
|---|---|---|---|---|
| Đăng nhập | `(http.host eq "api.example.vn" and starts_with(http.request.uri.path, "/api/v1/auth/"))` | IP | 20 yêu cầu / 1 phút | Block 10 phút (trả 429) |

Gói Free chỉ có 1 luật; dùng luật trên. Gói cao hơn thêm luật cho `/api/v1/ai/` (ví dụ 30 yêu cầu/phút/IP).

## 4. Ảnh: R2, tên miền CDN và CORS
1. R2 > bucket > Settings > **Custom Domains** > thêm `img.example.vn` (Cloudflare tự tạo DNS và cache). **Không** bật Public Development URL (`r2.dev`) cho production.
2. Caching > Cache Rules: hostname `img.example.vn` > Cache eligibility **Eligible**, Edge TTL 30 ngày (khóa object là duy nhất, không đổi nội dung theo cùng khóa).
3. CORS cho bucket để trình duyệt PUT ảnh bằng presigned URL: R2 > bucket > Settings > **CORS Policy** > dán nội dung `infra/cloudflare/r2-cors.json` (sửa origin thành tên miền thật của web và admin).
   Hoặc bằng CLI: `aws s3api put-bucket-cors --bucket <bucket> --cors-configuration file://infra/cloudflare/r2-cors.json --endpoint-url https://<ACCOUNT_ID>.r2.cloudflarestorage.com`.
4. Cấu hình trang web: CSP của `frontend/landing` cho phép `https://*.r2.cloudflarestorage.com` ở `connect-src` (PUT) và `https:` ở `img-src` (xem ảnh qua `img.example.vn`).
5. Quét ảnh khi tải lên đã do backend lo (`/uploads/complete`); bucket không để công khai ghi.

## 5. Tường lửa máy chủ
`sudo sh infra/server/firewall.sh` in ra các lệnh `ufw` (chỉ SSH và 80/443 từ dải IP của Cloudflare); thêm `--apply` để chạy. Kiểm tra `SSH_PORT` trước để khỏi tự khóa.
Danh sách IP Cloudflare thỉnh thoảng đổi: chạy lại script mỗi vài tháng và đối chiếu `set_real_ip_from` trong `infra/nginx/nginx.conf`.

## 6. Kiểm tra sau khi cấu hình
- `curl -s -o /dev/null -w "%{http_code}\n" https://api.example.vn/metrics` phải 403 (luật 1) hoặc 404.
- Gửi 25 yêu cầu `POST /api/v1/auth/login` trong một phút từ một IP: phải nhận 429.
- Đăng nhập, đăng tin kèm ảnh, mua hàng từ web và từ app di động vẫn chạy (WAF không chặn nhầm).
- Security > Events: xem luật nào đang kích hoạt, nới nếu chặn nhầm người dùng thật.
