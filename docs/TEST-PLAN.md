# Kế hoạch kiểm thử

**Phiên bản:** 0.1 (2026-11-10). **Áp dụng cho:** Backend (Go), AI Service (Python), Database Access Gateway, web, admin, mobile, hạ tầng Docker.
Ngưỡng nghiệp vụ lấy từ [SRS.md](SRS.md) mục 4; kịch bản chất lượng QA-* lấy từ [ARCHITECTURAL-DRIVERS.md](ARCHITECTURAL-DRIVERS.md).

## 1. Mục tiêu

1. Mọi use case UC.01 đến UC.30 chạy đúng luồng chính, luồng phụ và ngoại lệ (H1).
2. Đạt từng kịch bản chất lượng QA-P1 đến QA-U3 với số đo cụ thể (mục 4).
3. Không có lỗi phân quyền, trùng đơn hay bán hai lần một tin.

## 2. Các mức kiểm thử và công cụ

| Mức | Phạm vi | Công cụ | Chạy ở đâu | Hiện có |
|---|---|---|---|---|
| Đơn vị | Hàm, agent, adapter | `go test`, `pytest`, `node --test` | Máy dev, CI | Backend: `go test ./...` qua toàn bộ trên kho RAM (2026-11-10, Go 1.24). AI Service: 96 test qua. api-client: 6 test qua |
| Tích hợp API | Handler + kho RAM, qua HTTP thật (`httptest`) | `go test ./internal/httpapi` | Máy dev, CI | `api_test.go`, hơn 50 kịch bản, **đã chạy và qua ngày 2026-11-10** (lần chạy đầu tiên lộ 2 lỗi thật đã sửa: khai báo trùng và trả `null` thay vì `[]`) |
| Hợp đồng kho dữ liệu | Cùng bộ test chạy trên RAM và Postgres để hai bản hành xử giống nhau | `go test ./internal/store` với `TEST_DATABASE_URL` | CI có Postgres | `TestMemoryContract`, `TestPostgresContract`, `TestPostgresRLSBlocksAnon`, `TestMemoryPrivacy`/`TestPostgresPrivacy`, `TestMemoryPurge`/`TestPostgresPurge`. **Đã chạy trên Postgres 17 + pgvector (2026-11-15) và qua cả store, httpapi, dbgateway.** Phải chạy `go test -p 1`: các gói cùng gọi `Reset` trên một CSDL nên chạy song song sẽ làm nhau hỏng (đã gặp) |
| Hợp đồng API | Spec khớp route; phản hồi khớp schema | `npm run lint:spec` (Redocly); script đối chiếu route; Schemathesis cho phản hồi | CI | Lint và đối chiếu route (74/74) đã có; Schemathesis chưa |
| Dịch vụ thật | Redis, R2, SMTP, Postgres | Test có điều kiện theo biến môi trường | Máy có Docker | `TestRedis*`, `TestR2PresignPut`, `TestSMTPMailerAgainstMailpit`; chưa chạy với dịch vụ thật (C22) |
| End-to-end | Trình duyệt trên web và admin | Playwright | CI, trước demo | Có: 25 test web (gồm `full-flow.spec.ts` H2) và 11 test admin; chưa chạy trong CI |
| Mobile | Thiết bị thật Android và iOS | Chạy tay theo checklist; Maestro nếu kịp | Thiết bị nhóm | Chưa có (F7) |
| Tải | Tìm kiếm, tạo job AI, thanh toán đồng thời | k6 (`search.js`) hoặc `infra/loadtest/load.mjs` (Node thuần) | Máy chạy Docker giống production | **Đã chạy 2026-11-15** bằng `load.mjs` trên máy dev (xem [TEST-RESULTS.md](TEST-RESULTS.md)); chưa chạy k6 và chưa có Gemini thật |
| Chịu lỗi | Tắt Gemini, nguồn giá, Redis, Primary DB | `docker compose stop`, `infra/loadtest/probe.mjs` | Máy chạy Docker | **Đã chạy 2026-11-15**, tìm và sửa 2 lỗi Cao (xem TEST-RESULTS.md) |
| Bảo mật | Phân quyền, brute force, thanh toán lặp, tải tệp | Test Go tự động + OWASP ZAP baseline | CI, trước demo | Test Go: đầy đủ (`security_test.go`, `authz_test.go`); ZAP chưa chạy |
| Khả dụng | Người dùng thật đăng tin đầu tiên | Quan sát, bấm giờ, phiếu SUS | Phòng thử | Chưa có (H6) |
| Giao diện | Dark mode, vùng chạm, trợ năng | Playwright + axe-core; Lighthouse | CI | Playwright + axe-core đã chạy trên Chromium và Firefox (2026-11-15); Lighthouse chưa |

## 3. Môi trường

| Môi trường | Thành phần | Dữ liệu |
|---|---|---|
| Dev | Backend kho RAM, AI giả lập (`ai.Stub`) | Seed demo (`SEED_DEMO=true`) |
| CI | Postgres + pgvector, Redis, Mailpit, MinIO trong service container; AI Service với LLM giả | Dữ liệu tạo trong từng test, xóa sau test |
| Staging (Docker) | Toàn bộ `infra/docker-compose.yml`, Gemini thật với khóa riêng có hạn mức thấp | Dữ liệu demo (I1) |

Không bao giờ chạy kiểm thử tải hay chịu lỗi trên Supabase production.

## 4. Ma trận kịch bản chất lượng

| QA | Kịch bản kiểm thử | Công cụ | Tiêu chí đạt | Trạng thái |
|---|---|---|---|---|
| **QA-P1** | 50 người bán tạo job cùng lúc, mỗi người 3 ảnh; đo thời gian trả `job_id` và thời gian tới `SUCCEEDED` | k6 + Gemini thật ở staging; thêm log `ms=` của AI Service | `job_id` ≤ 1 giây (p95); xong ≤ 30 giây (p90); tiến độ cập nhật ít nhất mỗi bước | Đo pipeline với Gemini giả có ở B12; chưa đo với Gemini thật |
| **QA-P2** | 200 người dùng ảo tìm kiếm trong 5 phút với 20 truy vấn phổ biến, có và không có dấu, kèm bộ lọc và phân trang | k6: `infra/loadtest/search.js` ([LOAD-TEST.md](LOAD-TEST.md)) trên Postgres có ≥ 5.000 tin | p95 ≤ 500 ms, lỗi < 1% | Cache 30 giây + chỉ mục trigram + phân trang đã có và có test; **p95 thật chưa đo** (cần Postgres). Số đo lớp ứng dụng: p95 841 ms xuống 38 ms nhờ cache (kho RAM, không phải mục tiêu) |
| **QA-P3** | Mở trang chi tiết có 5 ảnh trên profile "Slow 4G" | Lighthouse CI | LCP ≤ 2 giây ở 3 lần chạy liên tiếp | Chưa (cần ảnh trên tin, SRS O1) |
| **QA-A1** | AI giả trả 502, 429, quá hạn; Gemini sai schema 3 lần | Test đơn vị AI Service, `TestHTTPClient*`; staging: chặn mạng ra Gemini | Thử lại ≤ 3 lần có giãn cách; job `FAILED`, bước lỗi đánh dấu đúng chỗ; lượt được hoàn; nút đăng thủ công hiện; tìm và mua vẫn chạy | Đơn vị: có. Staging: chưa |
| **QA-A2** | Một nguồn giá lỗi; Gateway sập; 0 mẫu; 2 mẫu | `test_research_*`, `test_pricing_*` | Bỏ qua nguồn lỗi kèm cảnh báo; 0 mẫu thì không có giá; dưới 3 mẫu thì độ tin cậy ≤ 40% | Có, đều qua |
| **QA-A3** | Bấm thanh toán 2 lần; gửi lại cùng khóa; 20 người cùng thanh toán một tin | `TestCartAndFakePaymentFlow`, `TestConcurrentCheckoutSellsOnce`; k6 ở staging với Postgres | Đúng 1 đơn mỗi khóa; tin bán đúng 1 lần; người đến sau nhận 409 `nothing_available` kèm danh sách `skipped` (giỏ chỉ có tin đã bán) hoặc 201 với `skipped` (giỏ còn tin khác) | Có ở mức RAM; Postgres và k6 chưa |
| **QA-SE1** | 6 lần đăng nhập sai; 100 yêu cầu mỗi phút từ 1 IP | `TestAuthRBACAndLockout`, `TestRedisLimiter`; k6 qua Nginx | Lần 6 bị khóa 15 phút (423); quá 20 yêu cầu mỗi phút nhận 429; người dùng khác vẫn đạt QA-P2 | Ứng dụng: có. Nginx và Cloudflare: chưa (G4) |
| **QA-SE2** | Với mỗi endpoint có `{id}`, người dùng B gọi tài nguyên của A (tin, đơn, nháp, hội thoại, thông báo, đánh giá, job AI, giỏ) | Test Go: `authz_test.go` | 100% trả 403 hoặc 404, không lộ dữ liệu; truy cập hội thoại trái phép có log | **Đã có và qua** (2026-11-10): ma trận bắt buộc MỌI route phải khai báo mức truy cập (route mới mà quên thì test thất bại) kiểm 401 chưa đăng nhập, 403 sai vai trò; test quyền sở hữu với "kẻ lạ" trên 22 thao tác; đã thử đột biến (bỏ kiểm tra vai trò admin thì 38 lỗi). Chưa chạy trên Postgres |
| **QA-SE3** | Gửi `price`, `amount`, `buyer_id`, `status` trong body checkout; thanh toán giỏ người khác; gửi lặp | Test Go: `TestCheckoutIgnoresClientSuppliedPrice` | Giá luôn lấy từ CSDL; chỉ giỏ của mình; lặp không tạo đơn mới | **Đã có và qua** (kho RAM) |
| **QA-M1** | Thay `GeminiProvider` bằng provider giả khác | Đếm file phải sửa trong một nhánh thử | Chỉ sửa adapter và cấu hình; ≤ 1 ngày công | Chưa đo (H7) |
| **QA-M2** | Thêm `PaymentProvider` thứ hai (giả) | Như trên | Không sửa `checkout` hay `store`; ≤ 3 ngày công | Chưa đo (H7) |
| **QA-M3** | Thêm agent mới vào Orchestrator | `test_register_new_agent_without_touching_others` | Agent cũ không phải sửa; có test riêng | Có, qua |
| **QA-U1** | Người bán xem gợi ý giá | Playwright | Thấy hai mức giá, độ tin cậy, ít nhất 1 nguồn, nhãn cảnh báo khi độ tin cậy < 50% | Chưa (D2) |
| **QA-U2** | Đăng tin không tick xác nhận; sửa nội dung AI rồi đăng | `TestPublishImmediatelyAndAdminTakedownRestore` (422 `confirm_required`); Playwright | Nút Đăng khóa khi chưa tick; API từ chối khi thiếu xác nhận; lưu cả bản AI và bản sửa | API: có. Giao diện: chưa |
| **QA-U3** | 5 người chưa dùng bao giờ đăng tin đầu tiên trên điện thoại | Quan sát, bấm giờ, phiếu SUS | ≥ 80% hoàn thành trong ≤ 5 phút, không cần hướng dẫn | Chưa (H6) |

## 5. Kiểm thử chấp nhận theo use case (H1)

Mỗi use case có một checklist lấy trực tiếp từ USE-CASE-SPECIFICATION: mỗi luồng chính, luồng phụ và ngoại lệ là một dòng, ghi kết quả Đạt hoặc Không đạt, người kiểm, ngày, và mã lỗi nếu có. Thứ tự ưu tiên: High trước (UC.01, 02, 04 đến 10, 14 đến 18, 20 đến 22, 29), sau đó Medium.

Một use case **đạt** khi mọi luồng của nó đạt trên web (hoặc admin), không còn lỗi mức Nghiêm trọng hay Cao, và có ít nhất một test tự động cho luồng chính.

## 6. Kịch bản end-to-end (H2)

Chạy liền một mạch trên staging, Playwright cho web và admin:

1. Người bán đăng ký (tick điều khoản), đăng nhập.
2. Tải 3 ảnh, chờ gợi ý, sửa tiêu đề và giá, tick xác nhận, đăng.
3. Người mua tìm (không dấu), lọc, mở chi tiết, nhắn tin hỏi, thêm yêu thích, thêm vào giỏ.
4. Người mua thanh toán (bấm 2 lần), thấy 1 đơn.
5. Người bán thấy thông báo, chuyển "đang giao"; người mua bấm "Đã nhận hàng", đánh giá 5 sao.
6. Người mua thứ hai báo cáo tin; Admin gỡ tin kèm lý do; người bán nhận thông báo; Admin khôi phục.
7. Admin xem nhật ký có đủ các hành động trên.

## 7. Tiêu chí bắt đầu và kết thúc

**Bắt đầu một đợt kiểm thử khi:** mã đã build trong CI; test đơn vị và tích hợp qua; migration đã chạy trên CSDL của môi trường; dữ liệu demo đã nạp.

**Kết thúc (sẵn sàng demo) khi:**
- 100% use case High và ≥ 90% use case Medium đạt.
- Mọi kịch bản QA mức hiệu năng, sẵn sàng, bảo mật đạt tiêu chí ở mục 4.
- 0 lỗi mức Nghiêm trọng hoặc Cao đang mở.
- Đã thử khôi phục từ bản sao lưu ít nhất một lần (G6).

## 8. Mức độ lỗi

| Mức | Ví dụ | Xử lý |
|---|---|---|
| Nghiêm trọng | Lộ dữ liệu người khác, bán một tin hai lần, mất dữ liệu, không đăng nhập được | Sửa ngay, chặn demo |
| Cao | Một use case High không hoàn thành được; AI lỗi làm sập chợ | Sửa trước đợt kiểm thử kế tiếp |
| Trung bình | Luồng phụ sai, thông điệp lỗi khó hiểu, chậm hơn mục tiêu dưới 50% | Lên lịch sửa |
| Thấp | Lỗi hiển thị, chính tả, căn lề | Sửa khi có thời gian |

Báo lỗi qua GitHub Issues, gắn nhãn mức độ, mã UC hoặc QA, và `request_id` lấy từ phản hồi lỗi.

## 9. CI tối thiểu (gắn với G1)

Mỗi pull request phải qua: `go vet` và `go test ./...` (backend, kèm Postgres và Redis service); `pytest` (AI Service); `npm run lint:spec`, `npm run typecheck`, `npm test` (api-client); script đối chiếu route trong `server.go` với `docs/openapi.yaml`; build và lint của web, admin. Playwright, k6 và ZAP chạy theo lịch hằng đêm hoặc trước demo.

## 10. Lịch và người phụ trách

| Đợt | Nội dung | Điều kiện |
|---|---|---|
| 1 | ~~Chạy lại toàn bộ test backend bằng Go~~ **Xong 2026-11-10** (qua trên kho RAM). Còn: chạy bộ test trên Postgres thật (`TEST_DATABASE_URL`) và bật CI | Có Docker hoặc Postgres + pgvector |
| 2 | Bảng kiểm thử phân quyền QA-SE2 sinh từ OpenAPI (H5); kiểm thử dịch vụ thật (C22) | Sau đợt 1 |
| 3 | Playwright luồng người bán và người mua (D12), Admin (E8); H1 cho use case High | Sau D1, D2, E1 |
| 4 | k6 cho QA-P1, QA-P2, QA-A3; chịu lỗi H4 | Có staging Docker (G2, G3) |
| 5 | Khả dụng H6 với 5 người; Lighthouse QA-P3; tổng kết cho báo cáo (I3) | Trước demo 2 tuần |

Người phụ trách từng đợt: nhóm điền khi phân công.
