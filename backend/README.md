# MASM Backend (Go + Gin)

REST API cho web, admin và mobile. Backend **không chạy AI nặng**: `POST /ai/jobs` trả `job_id` ngay, AI Service xử lý bất đồng bộ, client poll `GET /ai/jobs/:id`.

## Chạy

Chưa cài Go thì dùng Docker:

```
cd backend
docker run --rm -p 8080:8080 -v "%cd%:/src" -w /src golang:1.24-alpine go run ./cmd/api
```

Có Go 1.24: `go run ./cmd/api` (cổng 8080). Test: `go test ./...`. Chạy trên Postgres: đặt `TEST_DATABASE_URL` và thêm `-p 1` (các package dùng chung một CSDL).

Tài khoản demo (SEED_DEMO=true): `admin@masm.vn / Admin@12345`, `seller@masm.vn / Demo@12345`, `buyer@masm.vn / Demo@12345`.

## Cấu hình (biến môi trường)

`PORT`, `JWT_SECRET` (bắt buộc đổi khi triển khai), `ALLOWED_ORIGINS`, `AI_SERVICE_URL` (rỗng = AI giả lập), `AI_DAILY_LIMIT`, `AI_SERVICE_TOKEN` (>= 32 ký tự, gửi dạng Bearer cho AI Service), `AI_STEP_DELAY`, `REDIS_URL` (rỗng = hàng đợi AI và rate limit trong RAM), `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` (rỗng = URL upload giả), `SMTP_ADDR`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (rỗng = email chỉ ghi log), `PUBLIC_URL`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SEED_DEMO`.

## API (`/api/v1`)

| Nhóm | Endpoint | Quyền |
|---|---|---|
| Pháp lý | `GET /legal/versions` (công khai), `POST /me/terms-consent` (`terms_version`); `register` bắt buộc `terms_version` bằng `store.CurrentTermsVersion`; `/me` và `login` trả `terms_outdated`. Khi phiên bản đổi, mọi API (trừ `/me`, `/me/terms-consent`) trả 403 `terms_required` cho đến khi đồng ý lại | công khai / đăng nhập |
| Auth | `POST /auth/register`, `/auth/login` (trả `token` + `refresh_token`), `/auth/refresh` (xoay vòng), `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`, `GET /me`, `POST /auth/change-password` | công khai / đăng nhập |
| Tin | `GET /categories`, `GET /listings?q&cat&sort`, `GET /listings/:id` | công khai |
| Đăng tin | `POST /listings` (cần `confirmed: true`; **hiển thị ngay**, không có bước Admin duyệt trước) | seller |
| Ảnh | `POST /uploads/presign` (JPG/PNG/WebP, tối đa 5 MB, trả `key` + `upload_url` PUT lên R2) | seller |
| Hạn mức AI | `GET /me/ai-quota` (seller); `GET/PUT /admin/ai-quota` (đặt mặc định hoặc riêng qua `user_id`), `DELETE /admin/ai-quota/:user_id`. Mặc định `AI_DAILY_LIMIT` (10) lượt/ngày giờ Việt Nam; job tạo mới trừ 1 lượt (hết lượt: 429 `ai_quota_exceeded`), job lỗi do hệ thống hoàn lượt | seller / admin |
| AI | `POST /ai/jobs` (202 + `job_id`; tối đa 5 ảnh; `image_keys` phải là key do chính bạn presign), `GET /ai/jobs/:id` | seller |
| Giỏ hàng | `GET /cart`, `POST /cart/items` (`listing_id`), `DELETE /cart/items/:listing_id`; giỏ không giữ hàng, tin đã bán/gỡ được đánh dấu `available:false` | đăng nhập |
| Thanh toán (giả lập) | `POST /cart/checkout` (header `Idempotency-Key`; body `receiver_name`, `phone`, `address`): một giao dịch CSDL tạo một đơn `paid` cho mỗi tin còn bán, tin sang `sold`, làm trống giỏ; gửi lại cùng key trả kết quả cũ (`replayed:true`). Không có cổng thanh toán, hủy đơn, hoàn tiền | đăng nhập |
| Đơn | `GET /orders`, `GET /orders/:id`, `POST /orders/:id/ship` (seller: paid -> shipping), `POST /orders/:id/confirm-received` (buyer: shipping -> delivered) | đăng nhập |
| Thông báo | `GET /notifications`, `GET /notifications/stream` (SSE realtime, nhiều instance qua Redis pub/sub), `POST /notifications/:id/read`, `POST /notifications/read-all` | đăng nhập |
| Báo cáo | `POST /reports` | đăng nhập |
| Admin | `GET /admin/{stats,users,listings,reports,orders}`, `POST /admin/users/:id/{lock,unlock}` (khóa cần `reason` 5 đến 300 ký tự), `GET /admin/reviews`, `POST/PUT/DELETE /admin/categories`, `POST /admin/listings/:id/{takedown,restore}` (gỡ cần `reason`; tin đã bán không gỡ được), `POST /admin/reports/:id/resolve` | admin |
| Vận hành | `GET /healthz`, `GET /metrics` (Prometheus) | — |

Lỗi trả dạng `{"error":{"code","message"}}`, message tiếng Việt.

## Bảo mật đã có
bcrypt, JWT HS256 (12 giờ), khoá đăng nhập 15 phút sau 5 lần sai, giới hạn 20 request/phút/IP cho auth, RBAC, đơn chỉ người mua/người bán/admin xem được (người khác nhận 404), giá lấy từ server khi tạo đơn, chữ ký IPN so sánh hằng thời gian, không cho tự đăng ký admin.

## Supabase
Xem [docs/SUPABASE.md](../docs/SUPABASE.md): chọn chuỗi kết nối, bật RLS (migration 005), chạy lần đầu.

## Migration 008 (giỏ hàng, thanh toán giả lập)
Phải chạy trên Supabase (SQL Editor hoặc `go run ./cmd/migrate`) và ghi `008_cart_demo_payment.sql` vào `schema_migrations` (xem docs/SUPABASE.md mục 4b); đã kiểm chứng trên Postgres 16 + pgvector, gồm kiểm thử hai người cùng mua một tin.

## Chưa có (cần làm tiếp)
- **Postgres/Supabase**: đã có `store.Postgres` (`internal/store/pg.go`, tự chạy `migrations/*.sql`), bật bằng `DATABASE_URL`; để trống thì dùng kho RAM. Đã chạy toàn bộ test API và bộ test hợp đồng kho dữ liệu trên Postgres 16 (đặt `TEST_DATABASE_URL`, test tự xoá dữ liệu).
- **Redis**: đã có (hàng đợi AI `LPUSH/BRPOP` và rate limit), bật bằng `REDIS_URL`; test bằng miniredis, chưa thử trên Redis thật.
- **AI Service thật** (Python, Gemini): `ai.HTTPClient` gọi `POST {AI_SERVICE_URL}/v1/suggest`; chưa có phía Python.
- Upload ảnh R2 đã có (`/uploads/presign`), chưa thử với R2 thật. Đã có refresh token xoay vòng (30 ngày; dùng lại token cũ thì thu hồi toàn bộ), đổi/quên mật khẩu (token reset 30 phút, dùng một lần), email qua SMTP (chưa thử với máy chủ thật), thông báo trong ứng dụng (đơn, duyệt tin, AI xong). Còn thiếu: đẩy thông báo realtime/push. Đổi/đặt lại mật khẩu vô hiệu ngay mọi access token cũ (`token_version`).
- **Thanh toán** là giả lập (`payment.Demo` sau interface `payment.Provider`). VNPay/MoMo đã bỏ khỏi phạm vi (docs/PLAN.md mục 8); mã cũ còn trong lịch sử git.

## Kiểm thử với dịch vụ thật
Các test tích hợp tự bỏ qua nếu thiếu biến môi trường: TEST_REDIS_URL (limiter, hàng đợi, pub/sub), TEST_S3_ENDPOINT + TEST_S3_KEY/SECRET/BUCKET (presigned PUT; đã chạy với RustFS, tương thích S3 như R2), TEST_SMTP_ADDR + TEST_MAILPIT_API (đã chạy với Mailpit). Chưa chạy với Cloudflare R2, SMTP thật vì cần tài khoản.
