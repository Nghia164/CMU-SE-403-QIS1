# Kết quả kiểm thử đợt 1 (H1 đến H8)

**Ngày:** 2026-11-15. **Người chạy:** Claude Code trên máy dev của nhóm (Windows 11, Docker Desktop 29, Go 1.27, Node 22).
**Môi trường:** toàn bộ `infra/docker-compose.yml` (12 dịch vụ: backend, AI Service, Gateway, Redis, Nginx, Prometheus, Alertmanager, Grafana, Loki, Alloy, db-backup, db-dump) với **Postgres 17 + pgvector chạy cục bộ** thay cho Supabase, AI Service dùng **LLM giả** (không có Gemini thật), ảnh phục vụ qua S3 giả, 5.000 tin tạo qua API. Không có Cloudflare, Vercel, R2, SMTP, thiết bị di động.
**Không chạy trên Supabase production** (theo TEST-PLAN mục 3).

## Tóm tắt

| Mục | Kết quả | Ghi chú |
|---|---|---|
| H1 Chấp nhận theo use case | **Đạt một phần có cơ sở**: 25/30 đạt, 5/30 đạt một phần | [ACCEPTANCE-RESULTS.md](ACCEPTANCE-RESULTS.md); 55 test mới chạy trên RAM và Postgres |
| H2 e2e luồng đầy đủ | **Đạt** | `frontend/landing/e2e/full-flow.spec.ts`: 7 bước của TEST-PLAN mục 6 trên backend thật (Postgres, AI Service), 10 giây |
| H3 Tải | **Đạt** (với LLM giả) | QA-P2, QA-P1 (không có Gemini), QA-A3 |
| H4 Chịu lỗi | **Đạt sau khi sửa 2 lỗi thật** | Tắt AI Service, Gemini lỗi, Redis, Primary DB |
| H5 Bảo mật tự động | **Đạt** | 8 test mới + `authz_test.go`; chưa quét động ZAP |
| H6 Khả dụng với người dùng thật | **Chưa làm được** | Cần 5 người dùng thật; bộ công cụ ở [USABILITY-TEST.md](USABILITY-TEST.md) |
| H7 Khả năng thay đổi | **Đạt sau khi sửa 1 lỗi** (đo bằng test, không đo ngày công) | Đổi `PaymentProvider` cần thêm migration 020 (ràng buộc CSDL cứng); đổi `LLMProvider` không sửa mã khác |
| H8 Trình duyệt, màn hình, dark mode, trợ năng | **Đạt trên Chromium và Firefox** | WebKit/Safari và thiết bị thật chưa kiểm |

## Lỗi thật tìm thấy khi kiểm thử và đã sửa (6)

| # | Lỗi | Phát hiện bởi | Mức | Cách sửa |
|---|---|---|---|---|
| 1 | **Thanh toán treo hơn 30 giây rồi đứt kết nối khi Redis chết**: mỗi lần phát thông báo realtime (`redisHub.Publish`) chờ hết thời gian kết nối, không có hạn chót | H4 (tắt Redis) | Cao | Hạn chót 300 ms; test `TestRedisHubPublishDoesNotBlockWhenRedisIsDown`; thanh toán còn 0,9 giây khi Redis tắt |
| 2 | **Primary DB chết thì API trả 200 kèm danh sách rỗng** (các hàm đọc của kho chỉ ghi log), người dùng thấy "chợ trống"; đăng nhập trả "sai mật khẩu"; kết quả rỗng còn bị cache 30 giây sau khi CSDL hồi phục | H4 (tắt Primary) | Cao | Bộ giám sát ping CSDL: hỏng thì mọi API trả **503 `db_unavailable`** (kèm `Retry-After`), `/readyz` 503, `/healthz` vẫn 200; không cache kết quả rỗng; số liệu `masm_backend_db_up` và cảnh báo `BackendDBDown`; test `TestDBOutageReturns503NotEmpty200`; phục hồi trong 2 giây |
| 3 | **Tin bị Admin gỡ vẫn hiện trên trang web công khai vô thời hạn** (ISR của Next giữ bản cũ khi tái tạo trang gặp 404; đo được hơn 60 giây, không tự hết) | H2 | Cao (kiểm duyệt không có tác dụng trên web) | Trang chi tiết và hồ sơ người bán bỏ ISR (`dynamic = 'force-dynamic'`), tin, hồ sơ và tin tương tự lấy không cache ở server; tin biến mất ngay |
| 4 | Đăng ký web đôi khi báo "cần đồng ý điều khoản" dù đã tick: phiên bản điều khoản tải bất đồng bộ, bấm gửi sớm thì gửi chuỗi rỗng | H2 | Trung bình | `AuthForm` tự lấy lại phiên bản khi chưa có |
| 6 | **Thay `PaymentProvider` không đủ: trên Postgres, nhà cung cấp mới làm checkout lỗi 500** vì ràng buộc `orders_method_check` liệt kê cứng `vnpay`, `momo`, `demo` (test chạy trên RAM không thấy) | H7 | Trung bình (trái QA-M2) | Migration 020 thay bằng ràng buộc về dạng tên; `TestPaymentProviderIsSwappable` nay qua trên cả RAM và Postgres |
| 5 | Backend chạy nền trên Docker Desktop và Playwright dùng cổng 3001 cùng Grafana (`127.0.0.1:3001`) làm Firefox mở nhầm Grafana | H8 | Chỉ môi trường kiểm thử | Chạy web ở cổng khác; không sửa mã |

## H2. Luồng đầy đủ

Một test, ba trình duyệt độc lập (người bán, người mua, người mua hai), backend thật: đăng ký (tick điều khoản và tuổi) > tải 3 ảnh > AI (không có giá đề xuất vì LLM giả: người bán nhập giá, đúng quy tắc "không bịa số") > sửa tiêu đề > nút Đăng khóa tới khi tick > đăng > người mua tìm **không dấu** > nhắn tin > lưu tin > thêm giỏ > **bấm Xác nhận thanh toán hai lần liên tiếp: một đơn** > người bán đánh dấu đang giao > người mua nhận hàng và đánh giá > người mua hai báo cáo > Admin gỡ kèm lý do (tin biến mất khỏi trang công khai ngay, người bán nhận thông báo có lý do) > Admin khôi phục > nhật ký quản trị có `listing.removed`, `listing.restored`, `listing.ai_job`.
Hồi quy: 24 test e2e cũ (người bán, người mua, thiết kế, hiệu năng) vẫn qua sau các sửa đổi.

## H3. Tải (`infra/loadtest/load.mjs`, Node thuần; k6 chưa dùng)

Backend trực tiếp (bỏ qua giới hạn Nginx), Postgres cục bộ với 5.030 tin, trên cùng máy chạy cả bộ tải, nên độ trễ **không có độ trễ mạng** và thấp hơn thật.

| Kịch bản | Cấu hình | Kết quả | Tiêu chí | |
|---|---|---|---|---|
| QA-P2 tìm kiếm, 20 truy vấn lặp (có cache 30 giây) | 200 người dùng ảo, 300 giây | 194.093 yêu cầu (646/giây), p50 6 ms, **p95 15 ms**, p99 23 ms, lỗi 0% | p95 ≤ 500 ms, lỗi < 1% | Đạt |
| QA-P2 truy vấn không lặp (bỏ qua cache: từ khóa, khoảng giá, trang, sắp xếp ngẫu nhiên) | 200 người dùng ảo, 120 giây | 78.247 yêu cầu (649/giây), p50 5 ms, **p95 9 ms**, p99 12 ms, max 181 ms, lỗi 0% | như trên | Đạt |
| QA-P1 tạo job AI | 50 người bán cùng lúc, 3 ảnh | 50/50 `SUCCEEDED`; trả `job_id` p50 57 ms, **p95 74 ms**; tới xong p50 5,2 giây, **p90 8,8 giây** | job_id p95 ≤ 1 giây; xong p90 ≤ 30 giây | Đạt **với LLM giả**: thời gian này là hàng đợi 4 worker, chưa có độ trễ Gemini |
| QA-A3 hai mươi người cùng mua một tin | 3 lượt x 20 người mua, Postgres | Mỗi lượt **đúng 1 đơn** (trong CSDL cũng đúng 1), 19 người còn lại nhận 409 `nothing_available` trong 91 đến 132 ms | đúng 1 đơn, tin bán đúng 1 lần | Đạt |
| QA-SE1 giới hạn của Nginx | 200 yêu cầu dồn dập; 60 lần đăng nhập liên tiếp một IP | 43 trả 200 và 157 trả **429**; đăng nhập: 11 trả 401 và 49 trả **429** | quá ngưỡng thì 429 | Đạt |

Lưu ý: khi hết người trong giỏ chỉ có tin đã bán, API trả **409 `nothing_available`** (kèm danh sách `skipped`), không phải 201 với `skipped` như TEST-PLAN ghi; 201 chỉ khi giỏ có ít nhất một tin mua được. Đã sửa TEST-PLAN theo hành vi này.
Chưa đo: tải trên mạng thật qua Cloudflare, 200 người dùng với Gemini thật, tìm kiếm ở 50.000 tin (C21), bộ tải k6.

## H4. Chịu lỗi (`infra/loadtest/probe.mjs`: mỗi lượt chạy các thao tác chính và in mã phản hồi)

| Lỗi tiêm vào | Kết quả quan sát | Đạt tiêu chí |
|---|---|---|
| **Tắt AI Service** (QA-A1, US-6.5) | Tìm kiếm, xem tin, đăng nhập, đăng thủ công, giỏ, thanh toán, thông báo vẫn chạy. Job AI vẫn tạo được rồi `FAILED` với thông điệp "Bạn có thể đăng tin thủ công", **bước lỗi đúng chỗ** ("Nhận diện sản phẩm"), **lượt AI được hoàn** (0 đến 0). Ngắt mạch mở sau 5 lỗi; sau thời gian chờ 30 giây, job lại thành công | Đạt |
| **Gemini lỗi** (khóa sai, gọi thật tới Google, nhận 400) | Job `FAILED`, bước lỗi đúng chỗ, hoàn lượt, chợ vẫn chạy, không thử lại lỗi không thể thử lại | Đạt |
| **Tắt Redis** | Tìm kiếm, đăng nhập, đăng tin, giỏ, thông báo chạy (chậm hơn 0,3 đến 0,6 giây vì chờ phân giải tên). Job AI trả 503 `ai_busy` sau 3 giây và hoàn lượt. **Thanh toán treo hơn 30 giây (lỗi 1, đã sửa)**: sau sửa còn 0,9 giây, tạo đơn đúng. Bật lại Redis: mọi thứ phục hồi, job AI thành công | Đạt sau sửa |
| **Tắt Primary DB** (QA-A2) | Gateway: `degraded: true`, **đọc từ Backup** (`X-Data-Source: backup`), ghi trả 4xx/503 (không ghi vào Backup). Backend: **lỗi 2, đã sửa**: nay trả 503 `db_unavailable` ngay, `/readyz` 503, phục hồi trong 2 giây sau khi bật lại Primary | Đạt sau sửa |
| **Một nguồn giá lỗi, 0 mẫu, 2 mẫu** (QA-A2) | 30 test Python: bỏ qua nguồn lỗi kèm cảnh báo, 0 mẫu thì không có giá, dưới 3 mẫu thì độ tin cậy thấp | Đạt (đơn vị) |
| **Docker Desktop sập giữa chừng** (ngoài kế hoạch, do chạy Firefox nặng) | Mọi container tự khởi động lại và khỏe; dữ liệu Postgres còn nguyên (5.023 tin) | Quan sát |

Chưa thử: tắt Nginx, tắt Gateway khi AI đang chạy, đầy đĩa, mạng chập chờn, chuyển hẳn backend sang Backup DB (quy trình tay chưa diễn tập).

## H5. Bảo mật tự động (`backend/internal/httpapi/security_test.go`, `authz_test.go`)

| QA | Kiểm tra | Kết quả |
|---|---|---|
| SE1 | 5 lần đăng nhập sai thì khóa 15 phút (423, kể cả khi đúng mật khẩu), người khác không bị ảnh hưởng; 40 lần đăng nhập một IP bị 429, IP khác vẫn vào được | Đạt |
| SE2 | Mọi route phải khai báo quyền mong đợi, 401/403 đúng; người bán B không sửa, ẩn, gỡ, đọc nháp, xem lịch sử, xem đơn của người bán A | Đạt |
| SE3 | Gửi `seller_id`, `status`, `ai_score`, `id`, `role`, `email`, `token_version` trong body: bị bỏ qua; giá đơn luôn lấy từ CSDL; cùng Idempotency-Key của người khác không trả đơn của người trước; gửi song song 10 job với hạn mức 3 chỉ tạo tối đa 3 | Đạt |
| Token | Khóa sai, `alg: none`, hết hạn, sửa payload, cắt chữ ký, rác: đều 401; token cũ sau đổi mật khẩu: 401 | Đạt |
| Tiêm | SQL injection, XSS, path traversal, byte null trong `q`, `cat`, `condition`, email đăng nhập: không lỗi 5xx, không lộ băm mật khẩu, hệ thống vẫn sống | Đạt |
| Tải tệp | Khóa ảnh chứa `..`, của người khác, rỗng, `uploads/`, tiền tố giả: bị từ chối ở tạo job và đăng tin | Đạt |
| CORS, header | Origin lạ không được phép, không `Allow-Credentials`, đủ header bảo mật, thân 2 MB bị từ chối | Đạt |

Chưa làm: quét động OWASP ZAP; kiểm thử xâm nhập; thử nghiệm đột biến chỉ làm sơ bộ (bỏ kiểm tra chủ tin thì test bắt được, bỏ một trường sửa thì không: test UC.11 chỉ kiểm lịch sử, chưa đủ chặt).

## H7. Khả năng thay đổi

Đo bằng việc thay thật chứ không bằng ngày công (chưa có người làm và bấm giờ):

- **QA-M2:** `TestPaymentProviderIsSwappable` (chạy trên RAM **và Postgres**; trên Postgres lần đầu thất bại vì ràng buộc CSDL, đã sửa bằng migration 020) cài một `PaymentProvider` mới (ghi lại lời gọi) và một cái luôn từ chối, chỉ qua `SetPayment`: `cart.go`, `store` không phải sửa; cổng từ chối thì trả 502, không tạo đơn, tin không bị bán.
- **QA-M1:** `test_llm_provider_is_swappable_without_touching_agents` cài một `LLMProvider` mới (một lớp có `name` và `generate`) vào `build_orchestrator`: không sửa agent hay orchestrator. Đổi sang Gemini khác chỉ cần adapter và biến môi trường (`LLM_PROVIDER`, `GEMINI_MODEL`).
- **QA-M3:** `test_register_new_agent_without_touching_others` (đã có).
Kết luận: ranh giới đúng; thời gian ≤ 1 và ≤ 3 ngày công **chưa đo**, nhưng việc cần sửa ở mỗi trường hợp là một file mới và một dòng cấu hình.

## H8. Trình duyệt, kích thước, dark mode, trợ năng (`frontend/landing/e2e/a11y.spec.ts`)

- **axe-core (WCAG 2.1 A và AA)** trên 6 trang và chi tiết tin, ở **light và dark**: 0 vi phạm. Đã kiểm công cụ bắt được lỗi cố ý (thiếu alt, nút không tên, tương phản kém).
- **Không tràn ngang** ở 360, 768, 1280, 1920 px (trang chủ, đăng ký, giỏ).
- Bàn phím: Tab vào được phần tử đầu tiên, có viền focus nhìn thấy; trang có `lang="vi"`, tiêu đề, `main`, đúng một `h1`; `prefers-reduced-motion` giảm hiệu ứng.
- **Chromium (Chrome, Pixel 7 mô phỏng): qua. Firefox: qua** (40 test gồm `design.spec.ts`).
- Chưa kiểm: **WebKit/Safari** (không tải được trình duyệt trên máy này), iOS, Android thật, trình đọc màn hình thật (NVDA, VoiceOver), Lighthouse, admin ở các cỡ màn hình, kiểm tra tay bàn phím toàn bộ luồng.

## H6. Khả dụng

Không làm được: cần ít nhất 5 người dùng thật. Bộ công cụ (nhiệm vụ, tiêu chí, phiếu SUS, mẫu ghi chép) ở [USABILITY-TEST.md](USABILITY-TEST.md). Gợi ý từ H2: ở bước AI, khi không có giá đề xuất nút Tiếp tục khóa mà **không nói lý do**: người dùng mới có thể không hiểu vì sao; nên thêm dòng giải thích cạnh nút (chưa sửa).

## Việc còn lại sau đợt này

1. H6 với người dùng thật; H1 ô "Chưa kiểm tự động" bằng tay trên web và mobile.
2. Chạy lại H3 và H4 với **Gemini thật** và nguồn giá thật; H3 với 50.000 tin qua mạng.
3. Kiểm thử trên thiết bị Android thật (F7) và WebKit/Safari.
4. ZAP baseline, Lighthouse CI, k6 trong CI.
5. Dịch vụ ngoài thật (C22) và Cloudflare (G4): kiểm lại giới hạn tần suất sau Cloudflare, tường lửa, TLS.
