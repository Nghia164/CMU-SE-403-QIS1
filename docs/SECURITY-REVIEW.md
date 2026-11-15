# Rà soát bảo mật (G7, G8)

Ngày rà soát: 2026-11-14. Phạm vi: mã nguồn trong repo (backend, Gateway, AI Service, web, admin, mobile, `infra/`). Không gồm tài khoản ngoài (Supabase, Cloudflare, Vercel) vì chưa cấu hình.

## 1. Quản lý bí mật (G7)

| Kiểm tra | Kết quả |
|---|---|
| File chứa khóa/mật khẩu bị commit (`.env`, `*.pem`, `*.key`) | Không có. `.gitignore` chặn `.env` và `infra/.env`; chỉ `.env.example` (giá trị mẫu) được commit |
| Chuỗi giống khóa trong mã (`AIza…`, JWT, private key, chuỗi kết nối có mật khẩu) | Không thấy ngoài `postgres://postgres:${BACKUP_DB_PASSWORD}@…` trong compose (đọc từ biến môi trường) |
| `service_role`, khóa Gemini, `AI_SERVICE_TOKEN`, `JWT_SECRET` trong frontend (web, admin, mobile) | Không có tham chiếu nào. Biến `NEXT_PUBLIC_*` và `EXPO_PUBLIC_*` chỉ chứa địa chỉ URL |
| Compose | Mọi bí mật bắt buộc dùng `${VAR:?…}`, thiếu thì không khởi động. Redis có mật khẩu và không publish cổng |
| Tự động | CI chạy `gitleaks` trên toàn bộ lịch sử (`.github/workflows/ci.yml`, job `security`) |

Còn lại: thư mục `.playwright-cli/` (log và ảnh chụp trang khi kiểm thử bằng tay) đang nằm trong git và có chứa mã dự án Supabase trong một ảnh chụp trang hướng dẫn. Đó không phải khóa bí mật, nhưng nên `git rm -r --cached .playwright-cli` và thêm vào `.gitignore`.

## 2. Rà soát (G8)

| Hạng mục | Tình trạng | Chứng cứ |
|---|---|---|
| IDOR (truy cập tài nguyên của người khác) | Đã có test | `backend/internal/httpapi/authz_test.go`: mỗi route phải khai báo quyền mong đợi (`TestEveryRouteHasAnAuthorizationExpectation`), ma trận vai trò, và `TestOwnershipOtherUsersCannotTouchMyResources` |
| Giá do client gửi | Đã chặn | `TestCheckoutIgnoresClientSuppliedPrice` |
| Tài khoản bị khóa còn dùng token cũ | Đã chặn | `TestLockedAccountTokenIsRejected` |
| Tải tệp | Đã làm trước đó | presigned URL khóa Content-Type và kích thước; kiểm tra loại ảnh, làm sạch ảnh, ClamAV tùy chọn (`/uploads/complete`) |
| CORS | Đạt | Chỉ phản hồi origin nằm trong `ALLOWED_ORIGINS`, không có `Allow-Credentials` (token đi bằng header Bearer) |
| Header bảo mật | **Mới thêm** | `securityHeaders()` trong `middleware.go`: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, CSP chặn mọi nguồn, `Cache-Control: no-store`, HSTS khi qua HTTPS. Nginx đặt thêm ba header đầu. Test: `TestSecurityHeaders` |
| Kích thước thân yêu cầu | **Mới thêm** | Backend giới hạn 1 MB (`limitBody`), Nginx `client_max_body_size 1m`. Ảnh không đi qua API. Test: `TestOversizedBodyRejected` |
| Rate limit | Đạt | Backend: 20 lần/phút/IP cho `/auth/*` (Redis). Nginx: 20 yêu cầu/giây/IP cho `/api/`, 30 yêu cầu/phút/IP cho `/api/v1/auth/`, trả 429 |
| Lộ cổng nội bộ | **Đã sửa** | Redis không còn publish cổng và có mật khẩu; backend, Prometheus, Grafana, Gateway chỉ nghe `127.0.0.1`. Nginx không proxy `/metrics` |
| Lộ `X-Forwarded-For` giả để né rate limit | **Đã sửa** | Nginx ghi đè `X-Forwarded-For` bằng IP thật (từ `CF-Connecting-IP`, chỉ tin khi gói đến từ dải Cloudflare) thay vì nối thêm giá trị client gửi |
| Lỗ hổng thư viện Go | **Đã sửa** | `govulncheck` báo 16 lỗ hổng (jwt 5.2.1, pgx 5.6.0, go-redis 9.7.0, x/net, x/text, x/image). Đã nâng lên bản vá; `govulncheck ./...` còn 0. Go yêu cầu 1.26, Dockerfile đã đổi theo |
| Lỗ hổng thư viện Python | Đạt | `pip-audit` không có lỗ hổng đã biết |
| Lỗ hổng thư viện npm | **Đã sửa (2026-11-15)** | Web và admin nâng từ Next 14.2.35 lên **Next 16.4.6 + React 19**: `npm audit --omit=dev` còn 0 ở cả web, admin và api-client; CI nay **chặn** khi audit mức high trở lên. Đã chạy lại toàn bộ e2e: web 23 test, admin 11 test qua. |
| Timeout và ngắt mạch | Đã làm | Mọi cuộc gọi ra ngoài đều có timeout. Ngắt mạch dùng chung (`internal/breaker`: 5 lỗi liên tiếp thì từ chối ngay, rồi cho một yêu cầu thử) áp cho **AI Service** (30 giây), **SMTP** (60 giây; mã 5xx như địa chỉ không tồn tại không tính), **Expo Push** (60 giây) và **R2** (30 giây; không có object, quá lớn không tính). Số liệu `masm_circuit_open{name}` và cảnh báo `CircuitBreakerOpen`. Test: `internal/breaker`, `TestHTTPClientFailsFastWhenAIServiceDown`, `TestGuardedMailerOpensOnOutageButNotOnRejectedRecipient`, `TestGuardIgnoresNotFoundButOpensOnOutage`, `TestSMTPSendTimesOutOnHungServer`. ClamAV không có ngắt mạch vì lỗi quét đã từ chối ảnh (đóng an toàn). |
| CSP và header cho web, admin | **Mới thêm (2026-11-15)** | `next.config.mjs` đặt `Content-Security-Policy` (`default-src 'self'`, `connect-src` chỉ API của MASM và R2, `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`), `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, HSTS. `script-src` còn `'unsafe-inline'` vì Next chèn script inline (chuyển sang nonce là việc sau). Đã kiểm bằng e2e: luồng đăng tin có tải ảnh vẫn chạy. |
| TLS ở Nginx | **Đã làm (chưa có chứng chỉ thật)** | `infra/nginx/tls.conf.template` (TLS 1.2+, HSTS), thử với chứng chỉ tự ký trong container; chờ chứng chỉ Origin của Cloudflare (G3). |

## 3. Việc còn mở

1. ~~Next.js 14.2.35~~ **Đã xong (2026-11-15):** Next 16.4.6 + React 19, `npm audit` 0 lỗ hổng. Nâng cấp đòi hỏi sửa mã: `searchParams` và `params` của Next 15+ là Promise (trang chủ lọc sai nếu không `await`; e2e đã bắt được), `next/link` truyền cho component client phải qua `components/ClientLink.tsx`, Turbopack cần `turbopack.root` để phân giải `../design-system`.
2. **Token web lưu trong `localStorage`** (ghi chú sẵn trong `frontend/landing/src/lib/client.ts`): nếu có XSS thì bị đọc. **Chưa làm.** Đã giảm nhẹ bằng CSP (XSS không gửi được token tới máy chủ lạ vì `connect-src` chỉ có API của MASM) nhưng chưa loại bỏ. Chuyển refresh token sang cookie HttpOnly cần quyết định về tên miền (web và API cùng site thì `SameSite=Lax` đủ; Vercel `*.vercel.app` khác site thì phải `SameSite=None; Secure` kèm chống CSRF cho `/auth/refresh`), đổi backend (đặt/xóa cookie), `docs/openapi.yaml`, api-client, web và admin; mobile giữ Keychain/Keystore. Nên làm sau khi chốt tên miền (G3).
3. **TLS ở Nginx:** đã có khối 443 (`infra/nginx/tls.conf.template`), chờ chứng chỉ Origin của Cloudflare (Full strict). Chưa kiểm chứng với Cloudflare thật vì chưa có máy chủ và tên miền (G3).
4. **Cấu hình Cloudflare** (WAF, chống bot, rate limit, chỉ cho Cloudflare gọi vào cổng 80/443 của máy chủ): đã viết hướng dẫn và biểu thức luật ở [infra/cloudflare/README.md](../infra/cloudflare/README.md) và `infra/server/firewall.sh`; **chưa áp dụng vì chưa có tài khoản**. Luật WAF có thể chặn nhầm app di động, cần thử sau khi bật.
5. Chưa chạy kiểm thử xâm nhập hoặc quét động (ZAP) trên hệ thống đang chạy.
