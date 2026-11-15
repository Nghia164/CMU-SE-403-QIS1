# Kiểm thử tải tìm kiếm (QA-P2)

Mục tiêu: 200 người dùng đồng thời tìm kiếm, **p95 ≤ 500 ms**, lỗi dưới 1% ([ARCHITECTURAL-DRIVERS.md](ARCHITECTURAL-DRIVERS.md) QA-P2). Việc C21 và H3.

## 1. Những gì đã làm cho tìm kiếm

| Thành phần | Chi tiết | Trạng thái |
|---|---|---|
| Tìm không dấu | Cột `listings.search_text` đã bỏ dấu và chữ thường; so khớp bằng `like` | Có |
| Chỉ mục | `listings_search_trgm` (GIN, `pg_trgm`) cho `search_text`; `listings_price` (migration 016) | Có, đã áp dụng trên Supabase; ở 5.000 tin planner **chưa dùng** chỉ mục trigram (xem mục 3.1) |
| Phân trang | `page`, `page_size` (mặc định 24, tối đa 60) | Có |
| Cache | Phản hồi `GET /listings` giữ tối đa **30 giây**, khóa theo toàn bộ query. Redis khi có `REDIS_URL` (dùng chung mọi instance), nếu không thì trong RAM. Header `X-Cache: HIT` hoặc `MISS` | Có |
| Vô hiệu hóa | Mọi thay đổi tin bump phiên bản cache: đăng, sửa, ẩn, hiện, gỡ (người bán hoặc Admin), khôi phục, xử lý báo cáo gỡ tin, thanh toán (tin sang đã bán). Người dùng thấy thay đổi ngay ở lần tải kế tiếp | Có, có test |
| Chịu lỗi cache | Redis hỏng thì coi như không có cache, không làm lỗi yêu cầu (chờ tối đa 300 ms) | Có, có test |

## 2. Số đo đã có (chỉ là lớp ứng dụng, chưa phải mục tiêu)

`go test -bench Search ./internal/httpapi` (kho RAM, 5.000 tin, 160 yêu cầu song song trên máy dev):

| | p50 | p95 |
|---|---|---|
| Không cache | 197 ms | 841 ms |
| Có cache | 1,1 ms | 38 ms |

**Không đối chiếu số này với mục tiêu 500 ms.** Kho RAM quét tuần tự toàn bộ tin và bỏ dấu lại mỗi lần, hoàn toàn khác Postgres có chỉ mục; còn máy dev vừa chạy tải vừa chạy máy chủ. Con số chỉ cho thấy cache có tác dụng và không có lỗi tranh chấp. **p95 thật chưa được đo.**

## 3. Cách đo p95 thật

Cần môi trường giống production: Docker (backend, Postgres + pgvector, Redis), **không dùng Supabase thật**.

1. Dựng staging: `docker compose up` với Postgres riêng và `REDIS_URL` đã bật; chạy migration 001 đến 016.
2. Nạp dữ liệu: ít nhất **5.000 tin** (nhiều danh mục, tiêu đề tiếng Việt thật, có dấu). Dùng script nạp riêng hoặc việc I1.
3. Cài [k6](https://k6.io) và chạy: `k6 run -e BASE_URL=http://<staging>:8080 infra/loadtest/search.js`.
4. Kịch bản tăng dần lên 200 người dùng trong 1 phút, giữ 3 phút; 20 truy vấn mẫu (có dấu, không dấu, lọc, sắp xếp, phân trang); ngưỡng p95 dưới 500 ms và lỗi dưới 1% được k6 kiểm.
5. Chạy hai lần: **cache tắt** (đặt TTL về 0 hoặc dùng `noCache`) để biết chỉ mục đủ tốt chưa, và **cache bật** để biết trải nghiệm thật. Ghi cả hai.
6. Theo dõi trong lúc chạy: CPU Postgres, số kết nối (gói Supabase miễn phí giới hạn; mỗi instance backend dùng tối đa 10), `masm_http_request_seconds_sum` trên Prometheus.

Kết quả ghi vào bảng dưới (chưa có):

| Ngày | Môi trường | Số tin | Cache | p50 | p95 | Lỗi | Ghi chú |
|---|---|---|---|---|---|---|---|
| 2026-11-10 | Supabase (PostgreSQL 17.11, pooler), đo từ máy dev qua Internet; gọi trực tiếp `store.ListListings` (chưa qua HTTP) | 5.000 (đã xóa sau khi đo) | Không | 50 ms (1 luồng), 136 ms (20 luồng) | 89 ms (1 luồng), 303 ms (20 luồng) | 0 | 1.200 mẫu ở 20 luồng; p99 744 ms, max 1,77 s. Chưa phải 200 người dùng, chưa qua HTTP/k6 |

### 3.1 `explain analyze` trên Supabase (5.000 tin)

- Tìm `like '%iphone%'`: `Seq Scan` 4,8 ms (planner ước tính 1 dòng nên không chọn GIN). Tìm khớp hẹp: 4,6 ms. Lọc danh mục + sắp xếp giá: `Index Scan` `listings_browse`, 1,1 ms.
- Truy vấn nằm trong DB chỉ vài ms; phần lớn 50-300 ms đo được là độ trễ mạng tới Supabase và hàng đợi của pool. Ở quy mô 5.000 tin, chỉ mục trigram chưa cần; cần đo lại ở 50.000 tin trở lên.
- Chưa đo: 200 người dùng qua HTTP bằng k6, nên mục tiêu QA-P2 chưa được xác nhận đầy đủ. Nên chạy `infra/loadtest/search.js` từ cùng vùng với backend.

## 4. Nếu p95 chưa đạt

1. Chạy `explain analyze` truy vấn tìm kiếm: chỉ mục `listings_search_trgm` có được dùng không (cột `search_text like '%từ%'`).
2. Tìm kiếm theo từ khóa dài nhiều từ: cân nhắc `to_tsvector` hoặc tách từ.
3. Đặt `LIMIT` ở SQL thay vì lấy hết 500 dòng rồi phân trang ở ứng dụng (hiện `ListListings` lấy tối đa 500 và phân trang trong bộ nhớ).
4. Tăng TTL cache cho truy vấn không có từ khóa (trang chủ).
5. Thêm bản đọc (read replica) qua profile `ha`.
