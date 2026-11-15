# Backup DB và Database Access Gateway

```
Backend ──────────────► Primary (Supabase)  ──logical replication──►  Backup (Postgres + pgvector)
AI Service ─► Gateway ─► ghi: chỉ Primary
                        đọc: Primary; nếu Primary không kết nối được → Backup (chỉ đọc)
```

## Database Access Gateway (`backend/cmd/dbgateway`)
AI Service không có chuỗi kết nối CSDL. Nó gọi Gateway bằng token dịch vụ.

| Thao tác | Quyền | Việc làm |
|---|---|---|
| `POST /v1/comparables` | write | Lưu tin giá tham khảo của một job (tối đa 50) |
| `POST /v1/suggestions` | write | Lưu gợi ý đã đưa cho người bán |
| `PUT /v1/listings/:id/embedding` | write | Lưu vector 768 chiều |
| `GET /v1/listings/pending-embedding?limit=` | read | Tin đang bán hoặc đã bán chưa có vector (tối đa 100), để AI Service sinh bù |
| `GET /v1/price-stats?category=&q=` | read | Min, p25, trung vị, p75, max của tin 180 ngày gần nhất |
| `POST /v1/listings/similar` | read | Tìm tin tương tự theo vector |
| `GET /v1/ai-jobs/:id` | read | Trạng thái và kết quả job (không lộ seller_id) |
| `GET /healthz` | không | Tình trạng Primary và Backup |

- Không có SQL tuỳ ý; mỗi tham số được kiểm tra (độ dài, khoảng giá trị, 768 số hữu hạn).
- Cấu hình: `GATEWAY_SERVICES="ten:token:read,write;khac:token:read"`. Token tối thiểu 32 ký tự, chỉ lưu dạng hash trong bộ nhớ. Dịch vụ chỉ-đọc gọi thao tác ghi sẽ nhận 403.
- Mỗi lời gọi được ghi vào log và bảng `gateway_audit` (dịch vụ, thao tác, trạng thái, nguồn dữ liệu, thời gian).
- Đọc từ Backup có header `X-Data-Source: backup`. Sau khi Primary lỗi, 10 giây sau Gateway thử lại Primary.
- **Ghi khi Primary lỗi trả 503** (`primary_unavailable`), không bao giờ ghi vào Backup. Kết nối tới Backup còn đặt `default_transaction_read_only=on`.
- Nên kết nối Gateway bằng role `gateway` thay vì `postgres`:
  ```sql
  create role gateway login password '...';   -- chạy TRƯỚC khi migration 006 để quyền được cấp
  ```
  Migration 006 tự cấp đúng quyền cần thiết nếu role này đã tồn tại (nếu tạo sau, chạy lại phần `grant` trong 006).

## Backup DB (đồng bộ liên tục)
Dùng logical replication của Postgres. Primary là Supabase, Backup là Postgres tự chạy (`docker compose --profile ha up -d db-backup`).

1. Dựng schema trên **cả hai** (replication không sao chép DDL): `go run ./cmd/migrate <url-primary> <url-backup>`.
2. Chạy `PRIMARY_URL=... BACKUP_URL=... PRIMARY_CONN=... sh infra/db/setup-replication.sh`. Script chạy lại được nhiều lần; chạy lại mỗi khi thêm bảng mới.
3. Kiểm tra: `select * from pg_stat_subscription` trên Backup.

`schema_migrations` và `categories` không đồng bộ (mỗi bên tự có từ migration). **Mỗi migration mới phải chạy trên cả hai DB.**

Với Supabase:
- Replication cần kết nối **Direct** (không qua pooler). Gói miễn phí chỉ có IPv6 cho kết nối Direct, nên máy chạy Backup cần IPv6, hoặc mua add-on IPv4.
- Cần quyền tạo publication và replication slot trên Primary; chưa thử trên Supabase thật.
- Replication slot giữ WAL nếu Backup tắt lâu: theo dõi dung lượng đĩa của Supabase, xoá slot (`select pg_drop_replication_slot('masm_sub')`) nếu bỏ Backup.

## Sao lưu và khôi phục
- `infra/db/backup.sh` (đặt `PRIMARY_URL`): tạo file `.dump` bằng `pg_dump`. Theo lịch: dịch vụ `db-dump` (profile `backup`, `infra/db/backup-loop.sh`) chạy mỗi 24 giờ và giữ 7 bản trong volume `db_dumps`. Bản nằm cùng máy chủ ứng dụng, nên vẫn phải đẩy ra nơi khác Supabase và máy chủ (ví dụ Cloudflare R2); phần đẩy ra ngoài chưa làm.
- `infra/db/restore.sh <file.dump> <url-dich>`: khôi phục vào CSDL **rỗng**; từ chối nếu CSDL đích đã có bảng `users`.
- Diễn tập đã chạy: dump từ Primary, khôi phục vào DB rỗng, số dòng khớp, RLS còn bật, `migrate` không áp dụng lại gì.

## Quy trình khi Primary hỏng lâu
1. AI Service tự đọc từ Backup qua Gateway; việc ghi (lưu comparables, gợi ý) trả 503 và AI Service nên bỏ qua hoặc thử lại.
2. Backend chính (đăng nhập, đơn hàng) vẫn nối thẳng Primary và **sẽ lỗi**; Gateway không bảo vệ nó.
3. Nếu cần chuyển hẳn sang Backup: dừng replication (`alter subscription masm_sub disable; drop subscription masm_sub`), trỏ `DATABASE_URL` của backend sang Backup. Bước này **làm bằng tay và chưa được diễn tập**.

## Đã kiểm chứng
Trên hai Postgres 16 + pgvector trong Docker (bản đầu; Backup DB nay là Postgres 17, xem "Diễn tập 2026-11-15" bên dưới): thêm, sửa, xoá đồng bộ sang Backup; dừng Primary thì Gateway đọc từ Backup, ghi trả 503; bật lại Primary thì Gateway quay về và Backup nhận dữ liệu mới; sao lưu rồi khôi phục khớp số dòng.

## Diễn tập 2026-11-15 (G6)
Môi trường: Docker Desktop, Primary là Postgres 17 + pgvector chạy cục bộ với `wal_level=logical` (thay cho Supabase), Backup là dịch vụ `db-backup` của compose (`pgvector/pgvector:pg17`), sao lưu bằng dịch vụ `db-dump`.

| Bước | Kết quả |
|---|---|
| Migration 001 đến 017 trên cả hai DB | Áp dụng được |
| `setup-replication.sh` | Tạo publication và subscription thành công |
| Đăng ký một người dùng qua API (ghi vào Primary) | Backup có đúng 1 dòng `users` sau vài giây; độ trễ `pg_stat_subscription` khoảng 8 giây khi rảnh |
| Gateway `/healthz` | `primary: true, backup: true, degraded: false` |
| Sao lưu: `db-dump` tạo `masm-<thời điểm>.dump` (60 KB), `pg_restore -l` đọc được, giữ tối đa 7 bản | Đạt |
| Khôi phục bằng `restore.sh` vào CSDL rỗng | Đạt sau khi sửa hai lỗi bên dưới: 26 bảng, 0 bảng thiếu RLS, 17 migration, 6 danh mục, 1 người dùng; chạy lại `migrate` không áp dụng thêm gì |

**Hai lỗi tìm thấy nhờ diễn tập và đã sửa:**
1. `pg_dump` 17 ghi `SET transaction_timeout = 0` (có từ Postgres 17), nên khôi phục vào Postgres 16 báo lỗi. Backup DB trong compose đổi từ `pg16` sang `pg17` cho khớp Supabase (đang 17.x), và `restore.sh` cần đích từ Postgres 17 trở lên. Volume cũ của Backup DB theo pg16 không dùng lại được: `docker volume rm second-hand-platform_db_backup_data`, dựng lại và chạy lại `setup-replication.sh`; nếu Primary còn slot `masm_sub` mồ côi thì `select pg_drop_replication_slot('masm_sub')`.
2. `restore.sh` bỏ extension khỏi danh sách khôi phục và chỉ tạo `vector`, nên chỉ mục `listings_search_trgm` (migration 016) báo thiếu `gin_trgm_ops` và khôi phục dừng giữa chừng. Nay `restore.sh` tạo trước `vector` và `pg_trgm` (và mọi extension khác có trong file) ở schema `public`. Khi thêm extension mới ở migration sau, thêm vào danh sách trong `restore.sh`.

**Lưu ý:** diễn tập dùng Postgres cục bộ, **không phải Supabase**. Còn lại cho Supabase thật: quyền tạo publication/slot, kết nối Direct (IPv6), `pg_dump` qua pooler, thời gian sao lưu với dữ liệu lớn hơn.

## Chưa kiểm chứng
Supabase thật (quyền publication/slot, IPv6, Supavisor), độ trễ replication dưới tải, chuyển hẳn backend sang Backup, role `gateway` trong thực tế, đẩy bản sao lưu ra ngoài máy chủ, chạy `db-dump` qua nhiều chu kỳ (mới thử một chu kỳ với `BACKUP_ONCE`; vòng lặp chờ 24 giờ và dọn bản cũ chưa quan sát qua nhiều ngày).