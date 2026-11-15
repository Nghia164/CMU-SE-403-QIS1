# Kết nối Supabase

Backend chỉ cần một chuỗi `DATABASE_URL` trỏ tới Postgres của Supabase. Không cần SDK Supabase. Migration trong `backend/migrations/` tự chạy khi backend khởi động.

## 1. Tạo project
1. Vào supabase.com, tạo project. Chọn region **Southeast Asia (Singapore)** để gần người dùng Việt Nam.
2. Đặt mật khẩu CSDL mạnh và lưu lại. Nếu mật khẩu có ký tự đặc biệt (`@ : / ? # %`), phải mã hoá URL khi đưa vào chuỗi kết nối.

## 2. Chọn chuỗi kết nối
Vào **Project Settings → Database → Connection string**:

| Loại | Cổng | Dùng khi |
|---|---|---|
| Direct | 5432 | Chỉ IPv6 trên gói miễn phí; thường không dùng được từ máy ở nhà hay nhiều VPS |
| **Session pooler** | 5432 (host `...pooler.supabase.com`) | **Khuyến nghị** cho backend chạy lâu (Docker, VPS). Có IPv4 |
| Transaction pooler | 6543 | Môi trường serverless. Backend tự phát hiện cổng 6543 và tắt cache prepared statement |

```
DATABASE_URL=postgres://postgres.<project-ref>:<MAT_KHAU_MA_HOA_URL>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require
```

Backend giới hạn 10 kết nối mỗi instance (gói miễn phí giới hạn tổng số kết nối). Đổi bằng `&pool_max_conns=N` trong URL.

## 3. Chạy lần đầu
```
cd backend
set DATABASE_URL=...        (PowerShell: $env:DATABASE_URL="...")
set SEED_DEMO=false         (trên môi trường thật không tạo tài khoản demo)
set ADMIN_EMAIL=...         set ADMIN_PASSWORD=...   (bắt buộc đổi)
go run ./cmd/api
```
Log sẽ có `dùng Postgres` và `đã áp dụng migration 001...005`. Có thể kiểm tra bảng trong **Table Editor** của Supabase.

## 4. Bảo mật: RLS
Supabase tự mở API REST cho mọi bảng trong schema `public` bằng **anon key**. Migration `005_rls.sql` bật Row Level Security cho mọi bảng và không tạo policy nào, nên anon key không đọc hay ghi được gì. Backend kết nối bằng role `postgres` nên không bị ảnh hưởng.

- Bảng mới phải bật RLS ngay trong migration của nó: `alter table ... enable row level security;`.
- **Không bao giờ** đưa `service_role` key vào frontend hay commit lên git. Backend hiện không dùng `SUPABASE_URL`/`SUPABASE_*_KEY`; các biến này chỉ để dành nếu sau này dùng API của Supabase.
- Bật 2FA cho tài khoản Supabase và đổi mật khẩu CSDL nếu từng lộ.

## 4b. Đã thiết lập trên project thật (CMU-SE-403-QIS1)
- Chạy migration 001 đến 007 bằng SQL Editor và ghi vào `schema_migrations`, nên backend khởi động sẽ không chạy lại. 15 bảng đều bật RLS.
- Extension `vector` nằm trong schema `public` (Supabase cảnh báo nhẹ trong Security Advisor; vẫn hoạt động).
- Tạo role `gateway` (không bỏ qua RLS) với quyền tối thiểu + 8 policy (migration 007). Đã thử: kết nối qua Session pooler, đọc/ghi các thao tác của Gateway, tìm tin tương tự bằng pgvector đều chạy; `select` bảng `users` và `delete` bảng `listings` bị từ chối.
- Chuỗi kết nối nằm trong `infra/.env` (không commit). Mật khẩu role `postgres` do bạn giữ; điền vào `DATABASE_URL`.
- Nếu thêm migration mới: chạy trên Supabase (SQL Editor hoặc `go run ./cmd/migrate`) và ghi tên file vào `schema_migrations`; nếu không, backend sẽ thử chạy lại khi khởi động.

Migration 008 (giỏ hàng, thanh toán giả lập, trạng thái tin mới): thêm bảng `cart_items`, `checkouts` (đã bật RLS), nới ràng buộc `orders.method` thêm `demo` và `listings.status` thêm `draft`, `removed`. Chạy trên Supabase rồi ghi `008_cart_demo_payment.sql` vào `schema_migrations`.

Migration 009 (hạn mức AI): bảng `ai_usage`, `ai_quota_limits` (đã bật RLS). Migration 010 (đồng ý điều khoản): cột `users.terms_version`, `users.terms_accepted_at`; tài khoản có sẵn có phiên bản rỗng nên phải đồng ý ở lần đăng nhập kế tiếp. Cả hai chạy tay trên Supabase rồi ghi vào `schema_migrations`.

Migration 008 đến 016 đã được chạy trên project thật ngày 2026-11-10 bằng `go run ./cmd/migrate` (xem C26 trong TODO). `checkservices -only postgres` xác nhận 16 migration, RLS bật ở mọi bảng public, dữ liệu cũ còn nguyên. Migration 016 tạo `pg_trgm` và chỉ mục tìm kiếm; chưa đo `explain analyze` vì chưa có dữ liệu tin.

## 5. Đã kiểm chứng và chưa kiểm chứng
Đã chạy toàn bộ test (API, kho dữ liệu, RLS với role `anon` mô phỏng) trên Postgres 16 + pgvector, trực tiếp và qua PgBouncer ở chế độ transaction trên cổng 6543.

Chưa chạy trên Supabase thật:
- Backend (cmd/api) chưa chạy với Supabase thật vì chưa có mật khẩu role `postgres`; Gateway thì đã chạy.
- Hành vi của Supavisor, giới hạn kết nối và độ trễ thực tế.

## 6. Chưa làm
- **Backup DB và Database Access Gateway**: xem [BACKUP.md](BACKUP.md). Gói miễn phí của Supabase không có point-in-time recovery nên cần tự sao lưu.
- Dùng cột `embedding vector(768)` cho tìm kiếm tương tự (hiện chưa có index và chưa ai ghi vào).