# Đặc tả yêu cầu phần mềm (SRS) rút gọn

**Hệ thống:** MASM, nền tảng multi-agent định giá và soạn nội dung bán hàng cho chợ đồ cũ.
**Phiên bản:** 0.1 (2026-11-10). **Trạng thái:** bản nháp, các mục "Cần chốt" ở mục 4 chờ nhóm duyệt.

Tài liệu này không lặp lại các tài liệu chi tiết mà gom về một chỗ những gì cần để xây và kiểm thử: phạm vi, yêu cầu chức năng theo use case, **các ngưỡng nghiệp vụ** và yêu cầu phi chức năng.

| Muốn biết | Đọc |
|---|---|
| Mục tiêu, kế hoạch, công nghệ | [PLAN.md](PLAN.md) |
| Luồng chi tiết từng use case | [USE-CASE-SPECIFICATION.md](USE-CASE-SPECIFICATION.md), [USER-STORIES.md](USER-STORIES.md) |
| Kịch bản chất lượng QA-*, ràng buộc BC-*, TC-* | [ARCHITECTURAL-DRIVERS.md](ARCHITECTURAL-DRIVERS.md) |
| API Backend | [openapi.yaml](openapi.yaml) |
| Hợp đồng AI Service và Database Access Gateway | [AI-CONTRACT.md](AI-CONTRACT.md) |
| Lý do các quyết định phạm vi | [adr/](adr/README.md) |
| Cách kiểm thử | [TEST-PLAN.md](TEST-PLAN.md) |

## 1. Phạm vi

**Trong phạm vi:** người bán chụp ảnh, AI nhận diện sản phẩm, tìm giá tham khảo, đề xuất hai mức giá (bán nhanh, tối ưu) kèm độ tin cậy và nguồn, soạn tiêu đề, mô tả, hashtag, giờ đăng; người bán duyệt, sửa rồi đăng; người mua tìm, lọc, thêm vào giỏ, thanh toán giả lập, theo dõi đơn, đánh giá, nhắn tin, yêu thích, báo cáo; Admin quản lý tài khoản, gỡ và khôi phục tin, xử lý báo cáo, đặt hạn mức AI, giám sát. Có web (Next.js), admin (Next.js), mobile (React Native).

**Ngoài phạm vi** (ADR 0004): VNPay, MoMo và mọi xử lý tiền thật; chi trả cho người bán; hoàn tiền; hủy đơn; phí; tranh chấp; vận chuyển; duyệt tin trước khi đăng (ADR 0001).

## 2. Vai trò và quyền

| Quyền | Khách | Người mua | Người bán | Admin |
|---|:-:|:-:|:-:|:-:|
| Xem, tìm tin; xem hồ sơ công khai | ✓ | ✓ | ✓ | ✓ |
| Hồ sơ, giỏ, thanh toán, đơn mua, đánh giá, nhắn tin, yêu thích, báo cáo, thông báo | | ✓ | ✓ | ✓ |
| Gợi ý AI, đăng và quản lý tin, nháp, đơn bán | | | ✓ | ✓ |
| Quản lý tài khoản, gỡ/khôi phục tin, báo cáo, đánh giá, hạn mức AI, nhật ký, thống kê | | | | ✓ |

Mọi thao tác trên tài nguyên của người khác (tin, đơn, giỏ, nháp, hội thoại, thông báo) phải kiểm tra **cả vai trò lẫn quyền sở hữu** (QA-SE2). Người bán không mua, không nhắn tin, không báo cáo chính tin của mình.

## 3. Yêu cầu chức năng

Mỗi use case là một yêu cầu chức năng; luồng chính, phụ, ngoại lệ nằm trong USE-CASE-SPECIFICATION. Cột "Backend" phản ánh mã nguồn ngày 2026-11-10 (chưa kiểm chứng end-to-end).

| Mã | Yêu cầu | Ưu tiên | API chính | Backend |
|---|---|---|---|---|
| UC.01 | Đăng ký, bắt buộc đồng ý điều khoản | High | `POST /auth/register` | Có |
| UC.02 | Đăng nhập, khóa tạm khi sai nhiều lần, làm mới phiên | High | `/auth/login`, `/auth/refresh` | Có |
| UC.03 | Đăng xuất, thu hồi phiên | Medium | `/auth/logout` | Có |
| UC.04 | Tải 1 đến 5 ảnh, tạo job AI, trả `job_id` ngay, trừ lượt | High | `/uploads/presign`, `POST /ai/jobs` | Có |
| UC.05 đến UC.08 | Nhận diện, tìm giá, định giá, soạn nội dung (AI Service) | High | `/v1/jobs` (AI Service) | Có |
| UC.09 | Duyệt, sửa gợi ý; sửa nhận diện để tính lại giá; tạo lại nội dung | High | `POST /ai/jobs` (hint), `/ai/regenerate` | Có |
| UC.10 | Đăng tin sau khi tick xác nhận; lưu nháp | High | `POST /listings`, `/drafts` | Có, **thiếu gắn ảnh vào tin** (mục 7) |
| UC.11 | Tin của tôi: sửa, ẩn, gỡ, lịch sử | Medium | `/me/listings`, `PATCH/DELETE /listings/{id}` | Có |
| UC.12 | Lịch sử gợi ý theo tin | Medium | `/listings/{id}/suggestions` | Có |
| UC.13 | Đơn bán, chuyển "đang giao" | Medium | `/orders`, `/orders/{id}/ship` | Có |
| UC.14 | Tìm không dấu, lọc, sắp xếp, phân trang | High | `GET /listings` | Có |
| UC.15 | Chi tiết tin, sản phẩm tương tự | High | `/listings/{id}`, `/similar` | Có |
| UC.16 | Giỏ hàng (không giữ hàng) | High | `/cart` | Có |
| UC.17 | Thanh toán giả lập idempotent, một đơn cho mỗi tin | High | `POST /cart/checkout` | Có |
| UC.18 | Theo dõi đơn, "Đã nhận hàng" | High | `/orders/{id}/confirm-received` | Có |
| UC.19 | Báo cáo vi phạm, chống gửi trùng | Medium | `POST /reports` | Có |
| UC.20 | Admin khóa, mở khóa tài khoản | High | `/admin/users` | Có, **chưa có lý do khóa** |
| UC.21 | Admin gỡ (kèm lý do), khôi phục tin | High | `/admin/listings/{id}/takedown`, `/restore` | Có |
| UC.22 | Admin xử lý báo cáo | High | `/admin/reports/{id}/resolve` | Có |
| UC.23 | Tổng quan, nhật ký, thống kê chất lượng AI | Medium | `/admin/stats`, `/audit-logs`, `/ai-stats` | Có |
| UC.24 | Hồ sơ cá nhân, ảnh đại diện | Medium | `PATCH /me` | Có |
| UC.25 | Hồ sơ công khai, đánh giá người bán | Medium | `/users/{id}/profile`, `/orders/{id}/review` | Có |
| UC.26 | Nhắn tin theo (tin, người mua) | Medium | `/conversations` | Có |
| UC.27 | Yêu thích | Medium | `/favorites` | Có |
| UC.28 | Hạn mức AI mặc định và riêng | Medium | `/me/ai-quota`, `/admin/ai-quota` | Có |
| UC.29 | Điều khoản, đồng ý lại khi đổi phiên bản | High | `/legal/versions`, `/me/terms-consent` | Có |
| UC.30 | Thông báo, đẩy thời gian thực | Medium | `/notifications`, `/notifications/stream` | Có |

## 4. Quy tắc nghiệp vụ và ngưỡng

"Đã có" là giá trị đang chạy trong mã (đổi phải sửa cả tài liệu và test). "Cần chốt" là đề xuất của tài liệu này, nhóm duyệt rồi đổi thành "Đã chốt".

### 4.1 Tài khoản và phiên

| Tham số | Giá trị | Nơi đặt | Trạng thái |
|---|---|---|---|
| Độ dài mật khẩu | 8 đến 72 ký tự | `backend/internal/httpapi/session.go` | Đã có |
| Đăng nhập sai liên tiếp trước khi khóa tạm | 5 lần | `auth.go` `maxFailedLogins` | Đã có (QA-SE1) |
| Thời gian khóa tạm | 15 phút | `auth.go` `lockDuration` | Đã có, cần chốt |
| Giới hạn gọi API xác thực | 20 yêu cầu mỗi phút mỗi IP | `NewRedisLimiter(…, 20, time.Minute)` | Đã có |
| Thời hạn access token | 12 giờ | `config.go` `TokenTTL` | **Cần chốt**: đề xuất 15 phút vì đã có refresh xoay vòng |
| Thời hạn refresh token | 30 ngày, xoay vòng, dùng lại thì thu hồi mọi phiên | `session.go` | Đã có |
| Thời hạn link đặt lại mật khẩu | 30 phút, dùng một lần | `session.go` `resetTTL` | Đã có |
| Phiên bản điều khoản | `0.1`; đổi phiên bản buộc đồng ý lại | `store.CurrentTermsVersion` | Đã có |

### 4.2 Ảnh và tin đăng

| Tham số | Giá trị | Nơi đặt | Trạng thái |
|---|---|---|---|
| Số ảnh mỗi lần gợi ý AI | 1 đến 5 | `createAIJob` | Đã có |
| Số ảnh tối đa mỗi tin | 5 (giống số ảnh cho AI) | chưa có (mục 7) | **Cần chốt** |
| Định dạng, kích thước ảnh | JPG, PNG, WebP; tối đa 5 MB mỗi ảnh | `uploads.go`, AI `MAX_IMAGE_BYTES` | Đã có |
| Thời hạn URL tải ảnh | 10 phút | `presignTTL` | Đã có |
| Sau khi tải ảnh | Client gọi `POST /uploads/complete`: kiểm tra loại theo nội dung thật, tối đa 12.000 điểm ảnh mỗi cạnh và 40 megapixel, bỏ metadata JPEG và PNG (gồm GPS), tạo ảnh thu nhỏ JPEG cạnh dài 480 px; ảnh không hợp lệ bị xóa; AI chỉ nhận ảnh đã qua bước này | `imageproc`, `uploads.go` | Đã có (cần R2) |
| Tiêu đề | 5 đến 120 ký tự | `listings.go` | Đã có |
| Mô tả | tối đa 2.000 ký tự | `listings.go` | Đã có |
| Giá | lớn hơn 0 và nhỏ hơn 1.000.000.000 ₫ | `listings.go` | Đã có |
| Hashtag | tối đa 10 (cắt bớt phần thừa) | `listings.go` | Đã có |
| Tình trạng | Mới, Như mới, Tốt, Khá, Cũ | `listings.go` | Đã có |
| Lý do Admin gỡ tin | 5 đến 300 ký tự | `admin.go` | Đã có |
| Phân trang tìm kiếm | mặc định 24, tối đa 60 mỗi trang | `listListings` | Đã có |
| Cache tìm kiếm | tối đa 30 giây; mất hiệu lực ngay khi tin đổi; Redis khi có, nếu không thì trong RAM | `cache.go` | Đã có |
| Số sản phẩm tương tự | 6 | `similarListings` | Đã có |

### 4.3 AI

| Tham số | Giá trị | Nơi đặt | Trạng thái |
|---|---|---|---|
| Hạn mức gợi ý mặc định | 10 lượt mỗi người mỗi ngày | `AI_DAILY_LIMIT` | Đã có (đề xuất trong TODO), cần chốt |
| Thời điểm làm mới lượt | 00:00 giờ Việt Nam (UTC+7) | `store.DayVN` | Đã có |
| Trừ và hoàn lượt | trừ khi tạo job; hoàn khi job lỗi do hệ thống; "Tạo lại" nội dung không trừ | `createAIJob`, `runner.go` | Đã có |
| Cache kết quả theo bộ ảnh | 24 giờ | AI `CACHE_TTL_SECONDS` | Đã có; **lệch**: kết quả lấy từ cache vẫn bị trừ lượt (mục 7) |
| Thời gian mục tiêu | trả `job_id` ≤ 1 giây; xong ≤ 30 giây ở p90 | QA-P1 | Mục tiêu |
| Hạn chót pipeline | 55 giây (AI Service); Backend chờ tối đa 90 giây | AI `DEADLINE_SECONDS`, `runner.go` | Đã có |
| Thử lại khi lỗi tạm | tối đa 3 lần, giãn cách tăng gấp đôi | `ai.HTTPClient`, AI `LLM_RETRIES` | Đã có (QA-A1) |
| Không có mẫu giá nào | không đề xuất giá, yêu cầu người bán tự nhập (không bịa số) | AI `compute_pricing` | Đã có (QA-A2) |
| Ít mẫu giá | dưới 3 mẫu thì độ tin cậy tối đa 40% và cảnh báo `few_samples` | AI `compute_pricing` | Đã có, cần chốt |
| Ngưỡng "độ tin cậy thấp" | dưới 50% thì cảnh báo `low_confidence`; giao diện hiện nhãn cảnh báo | AI `compute_pricing` | Đã có, cần chốt |
| Độ tin cậy tối đa | 95% (không bao giờ hiện 100% cho giá) | AI `compute_pricing` | Đã có |
| Nhận diện kém | độ tin cậy nhận diện dưới 50% thì cảnh báo `vision_low_confidence`, gợi ý người bán sửa | AI `VisionAgent` | Đã có |
| Hệ số theo tình trạng | Mới 1,10; Như mới 1,05; Tốt 1,00; Khá 0,92; Cũ 0,82 | AI `WEAR_FACTOR` | Đã có, cần nhóm kiểm chứng bằng dữ liệu (B14) |

### 4.4 Mua bán và tương tác

| Tham số | Giá trị | Nơi đặt | Trạng thái |
|---|---|---|---|
| Giỏ hàng | không giữ hàng; tin đã bán bị bỏ qua khi thanh toán (`skipped`) | ADR 0002 | Đã có |
| Idempotency key | tối đa 100 ký tự; gửi lại trả kết quả cũ | `checkout` | Đã có |
| Thông tin nhận hàng | bắt buộc tên, SĐT Việt Nam, địa chỉ | `checkout` | Đã có |
| Đánh giá | 1 đến 5 sao, nhận xét tối đa 500 ký tự, mỗi đơn một lần, chỉ sau "đã nhận hàng" | `social.go` | Đã có |
| Tin nhắn | 1 đến 1.000 ký tự; tối đa 30 tin mỗi phút mỗi người | `chat.go` | Đã có; giới hạn đang đếm trong RAM, chưa dùng Redis |
| Báo cáo | lý do 5 đến 500 ký tự; không gửi trùng khi báo cáo cũ còn mở | `admin.go` | Đã có |
| Hồ sơ | tên 2 đến 60, địa chỉ tối đa 200, giới thiệu tối đa 300 ký tự | `profile.go` | Đã có |

### 4.5 Lưu giữ dữ liệu

| Dữ liệu | Thời gian lưu | Trạng thái |
|---|---|---|
| Tài khoản, tin, đơn, đánh giá, tin nhắn | trong thời gian tài khoản còn hoạt động; xóa hoặc ẩn danh khi người dùng yêu cầu xóa tài khoản | Cần chốt (PRIVACY-POLICY, A10) |
| Nhật ký kỹ thuật (log ứng dụng, truy cập) | tối đa 90 ngày | Cần chốt |
| Nhật ký quản trị (`audit_logs`) | không xóa (chỉ-ghi-thêm, trigger chặn sửa và xóa) | Đã có (migration 015) |
| Job AI và kết quả gợi ý | đề xuất 180 ngày (đủ để đo chất lượng AI, B14) | Cần chốt, chưa có job dọn |
| Bản nháp | đề xuất xóa sau 30 ngày không sửa | Cần chốt, chưa có job dọn |
| Token đặt lại mật khẩu, refresh hết hạn | đề xuất dọn sau 7 ngày kể từ khi hết hạn | Cần chốt |
| Bản sao lưu | theo [BACKUP.md](BACKUP.md) | Đã có |

## 5. Máy trạng thái

Nguồn duy nhất: [STATE-MACHINES.md](STATE-MACHINES.md). Tóm tắt:

- **Tin:** `active` (hiện ngay khi người bán xác nhận) ↔ `hidden`; `active` hoặc `hidden` → `removed` (người bán hoặc Admin gỡ; Admin khôi phục về `active`); `active` → `sold` (có người thanh toán, trạng thái cuối). **Nháp là bảng riêng `listing_drafts`, không phải trạng thái của tin.**
- **Đơn:** `paid` → `shipping` (người bán) → `delivered` (người mua). Không có hủy hay hoàn tiền.
- **Job AI:** `QUEUED` → `RUNNING` → `SUCCEEDED` | `FAILED`; mỗi bước `pending` → `running` → `done` | `error`.

## 6. Yêu cầu phi chức năng

Lấy nguyên từ ARCHITECTURAL-DRIVERS; phương pháp đo ở TEST-PLAN.

| Nhóm | Yêu cầu |
|---|---|
| Hiệu năng | QA-P1: `job_id` ≤ 1 giây, gợi ý xong ≤ 30 giây (p90). QA-P2: tìm kiếm ≤ 500 ms (p95) với 200 người đồng thời. QA-P3: LCP trang chi tiết ≤ 2 giây trên 4G. |
| Sẵn sàng | QA-A1: AI lỗi thì thử lại, rồi cho đăng thủ công; chợ không bị ảnh hưởng. QA-A2: nguồn giá lỗi thì bỏ qua, không bịa số. QA-A3: không trùng đơn, không bán hai lần; phần chợ sẵn sàng ≥ 99,5% mỗi tháng. |
| Bảo mật | QA-SE1: chống bot, khóa sau 5 lần sai. QA-SE2: 0 rò rỉ dữ liệu người khác trong kiểm thử. QA-SE3: chỉ thanh toán giỏ của mình, giá lấy từ máy chủ, không lưu thông tin thẻ. |
| Dễ sửa đổi | QA-M1: đổi model AI ≤ 1 ngày công. QA-M2: thêm cổng thanh toán ≤ 3 ngày công. QA-M3: thêm agent không sửa agent cũ. |
| Khả dụng | QA-U1: giá kèm độ tin cậy và nguồn. QA-U2: 100% tin qua bước xác nhận, lưu bản AI và bản sửa. QA-U3: người mới đăng tin ≤ 5 phút, ≥ 80% hoàn thành. Giao diện theo DESIGN-SYSTEM (tiếng Việt có dấu, vùng chạm ≥ 44 px, dark mode). |
| Truy vết | Mọi lỗi có `request_id`; header `X-Request-Id` trong mọi phản hồi; `trace_id` sang AI Service. |

## 7. Vấn đề mở

| # | Vấn đề | Đề xuất | Việc liên quan |
|---|---|---|---|
| O1 | **Đã giải quyết (2026-11-15):** `image_keys` (tối đa 5) ở tạo và sửa tin, lưu ở cột `listings.image_keys` (migration 018, không dùng `media_assets`), API trả `images[{url, thumb_url}]` dựng từ `MEDIA_BASE_URL`; web và mobile hiển thị. Vấn đề ban đầu: tin đăng **chưa lưu ảnh**: `POST /listings` không nhận khóa ảnh, `Listing` không có trường ảnh, nên trang chi tiết không hiện được ảnh thật | Thêm `image_keys` (1 đến 5, phải thuộc người bán) vào tạo và sửa tin, lưu vào `media_assets` đã có ở migration 001; trả URL CDN | C mới, D6 |
| O2 | Kết quả lấy từ cache AI vẫn bị trừ lượt, trái với B11 | AI Service trả cờ `cached: true`; Backend hoàn lượt khi thấy cờ này | B11, C5 |
| O3 | Access token sống 12 giờ: khóa tài khoản hoặc đổi vai trò có hiệu lực chậm | Rút xuống 15 phút; client đã tự làm mới phiên | C, `frontend/api-client` |
| O4 | Admin khóa tài khoản không ghi lý do (US-5.1 yêu cầu có lý do) | Thêm `reason` vào `/admin/users/{id}/lock`, ghi nhật ký, thông báo người dùng | E2 |
| O5 | Giới hạn tin nhắn đếm trong RAM, sai khi chạy nhiều instance | Dùng `NewRedisLimiter` như đăng nhập | C14 |
| O6 | Chưa có job dọn dữ liệu theo mục 4.5 | Thêm job định kỳ sau khi nhóm chốt thời gian lưu | A10 |
