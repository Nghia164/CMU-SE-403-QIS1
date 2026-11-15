# Kế hoạch dự án

**Tên:** Multi-Agent Platform for Automated Pricing and Sales Content Generation for the Second-hand Market

## 1. Mục tiêu và phạm vi

Nền tảng chợ đồ cũ: người bán chụp ảnh sản phẩm, hệ thống (AI) nhận diện, gợi ý giá và soạn nội dung đăng bán. **Người bán luôn là người duyệt và sửa cuối cùng.** Web là nơi đăng bán, tìm mua và thanh toán luôn, không qua nền tảng khác.

**In scope**
- Nhận diện sản phẩm từ ảnh: danh mục, thương hiệu, mức độ hao mòn.
- Thu thập giá sản phẩm tương tự.
- Đề xuất khoảng giá bán nhanh và khoảng giá tối ưu, kèm độ tin cậy.
- Sinh tiêu đề, mô tả, hashtag, gợi ý thời điểm đăng.
- Xem lại và chỉnh sửa nội dung; lưu và xem lịch sử.
- Chợ: đăng bán (hiển thị ngay sau khi người bán xác nhận, không cần Admin duyệt), tìm kiếm, xem chi tiết, giỏ hàng, mua, thanh toán giả lập.
- Hồ sơ người dùng, đánh giá người bán, nhắn tin mua bán, yêu thích, thông báo.
- Hạn mức gợi ý AI theo từng người dùng.
- Điều khoản sử dụng và Chính sách quyền riêng tư (người dùng đồng ý khi đăng ký).
- Quản trị: tài khoản, hệ thống, xử lý báo cáo vi phạm, gỡ tin vi phạm, cấu hình hạn mức AI.

**Out of scope (đã chốt 2026-11-09)**
- Mọi việc liên quan đến tiền: cổng thanh toán thật (VNPay, MoMo), chi trả cho người bán, hoàn tiền, phí nền tảng, tranh chấp.
- Hủy đơn. Phí và đối tác vận chuyển.
- Admin duyệt tin trước khi đăng.

## 2. Vai trò

| Vai trò | Chức năng |
|---|---|
| Admin | Quản lý tài khoản, hệ thống, xử lý báo cáo, gỡ tin vi phạm (không duyệt trước), cấu hình hạn mức AI |
| Người bán | Tải ảnh, nhận gợi ý AI (có hạn mức), duyệt/sửa, đăng bán, quản lý tin và đơn, xem lịch sử, nhắn tin, hồ sơ |
| Người mua | Tìm kiếm, xem thông tin, giỏ hàng, thanh toán, báo cáo tin, yêu thích, đánh giá người bán, nhắn tin |
| AI (hệ thống) | Cào dữ liệu giá, nhận diện, đề xuất giá và nội dung |

## 3. Kiến trúc

```
Cloudflare (WAF, chống bot) -> Nginx (reverse proxy)
    |-> Backend Go (Gin)  <-> DB, Redis, R2
    |        |
    |        v  (hàng đợi / HTTP nội bộ, bất đồng bộ)
    |-> AI Service (tách riêng)  <-> DB, Redis, R2
Frontend: Landing (Next.js), Admin (React), Mobile (React Native)
Giám sát: Prometheus + Grafana (metrics, log)
```

**Nguyên tắc:** AI Service tách khỏi backend để tác vụ AI nặng không làm chậm API. Backend chỉ tạo job và trả `job_id`; frontend poll hoặc nhận kết quả qua SSE/WebSocket.

### Các agent trong AI Service
1. **Vision Agent:** từ ảnh ra danh mục, thương hiệu, độ hao mòn.
2. **Price Research Agent:** cào và truy xuất giá sản phẩm tương tự (kèm nguồn).
3. **Pricing Agent:** tính khoảng giá bán nhanh / tối ưu và độ tin cậy.
4. **Content Agent:** tiêu đề, mô tả, hashtag, giờ đăng gợi ý.
5. **Orchestrator:** điều phối các agent, ghi lại trạng thái job.

## 4. Công nghệ

| Lớp | Lựa chọn |
|---|---|
| CSDL | Supabase (Postgres) |
| Cache | Redis |
| Reverse proxy | Nginx |
| Lưu ảnh/video | Cloudflare R2 |
| Backend | Go + Gin |
| Admin | React |
| Landing / web mua bán | Next.js |
| Mobile | React Native |
| AI Service | Python, model Gemini, chạy bằng Docker |
| Thanh toán | Giả lập (nút Thanh toán), cài đặt sau interface `PaymentProvider` |
| Giám sát | Prometheus + Grafana |
| Bảo vệ | Cloudflare trước hệ thống |
| Đóng gói và triển khai | Docker, docker-compose (dev và production); chỉ frontend lên Vercel |
| Tên miền / deploy frontend | Vercel |

## 5. Cấu trúc thư mục

```
backend/      Go + Gin
Ai-service/   Multi-agent AI
frontend/
  admin/      React
  landing/    Next.js
  mobile/     React Native
docs/         Tài liệu (file này, SRS, API contract, ERD)
infra/        docker-compose, nginx, prometheus, grafana
```

## 6. Lộ trình

**Giai đoạn 0: Nền tảng (tuần 1)**
- Điền `CLAUDE.md`, khởi tạo git repo riêng cho dự án, quy ước branch.
- Dựng `infra/`: docker-compose gồm DB, Redis, Nginx, Prometheus, Grafana.
- Viết SRS ngắn, ERD, API contract (OpenAPI) giữa FE, BE và AI.

**Giai đoạn 1: Backend lõi (tuần 2-3)**
- Xác thực và phân quyền 3 vai trò (JWT).
- CRUD sản phẩm / tin đăng, upload ảnh lên R2 (presigned URL).
- Tìm kiếm và lọc, phân trang, cache Redis.
- Metrics Prometheus, log có cấu trúc.

**Giai đoạn 2: AI Service (tuần 3-5, song song)**
- Pipeline job bất đồng bộ + Orchestrator.
- Vision -> Price Research -> Pricing -> Content, mỗi agent có test riêng.
- Đầu ra có độ tin cậy và nguồn; có fallback khi thiếu dữ liệu giá.
- Lưu lịch sử gợi ý để người bán xem lại.

**Giai đoạn 3: Luồng người bán (tuần 5-6)**
- Tải ảnh -> chờ AI -> màn hình duyệt/sửa giá và nội dung -> đăng bán.
- Bắt buộc người bán xác nhận trước khi đăng (AI chỉ đề xuất); tin hiển thị ngay, không cần Admin duyệt.
- Hạn mức gợi ý AI theo người dùng, hiển thị lượt còn lại.

**Giai đoạn 4: Luồng người mua và thanh toán (tuần 6-7)**
- Landing/Next.js: trang chủ, tìm kiếm, chi tiết sản phẩm (SEO).
- Giỏ hàng, thanh toán giả lập (bấm "Thanh toán" là tạo đơn đã thanh toán), trạng thái đơn.
- Hồ sơ người dùng, yêu thích, đánh giá người bán, nhắn tin, thông báo.
- Trang Điều khoản sử dụng và Chính sách quyền riêng tư; đồng ý khi đăng ký.

**Giai đoạn 5: Admin (tuần 7-8)**
- Quản lý tài khoản, gỡ tin vi phạm, xử lý báo cáo, cấu hình hạn mức AI, thống kê.

**Giai đoạn 6: Mobile, hoàn thiện (tuần 8-10)**
- React Native cho người mua/bán.
- Kiểm thử end-to-end, kiểm thử tải, cấu hình Cloudflare WAF/rate limit.
- Dashboard Grafana, tài liệu triển khai, demo và báo cáo.

## 7. Rủi ro

- **Cào dữ liệu giá:** vướng điều khoản của các trang nguồn và bị chặn bot. Giảm thiểu bằng cache, giới hạn tần suất, dùng API chính thức nếu có, lưu nguồn.
- **Độ chính xác nhận diện và giá:** luôn hiển thị độ tin cậy, cho người bán sửa.
- **Chi phí và độ trễ AI:** bất đồng bộ, cache kết quả theo ảnh/sản phẩm.
- **Tiền:** ngoài phạm vi; thanh toán giả lập, không hoàn tiền, không hủy đơn. Rủi ro còn lại là bán trùng một tin, xử lý bằng khóa bản ghi và idempotency key.
- **Phạm vi rộng (3 frontend):** ưu tiên web trước, mobile sau cùng.

## 8. Quyết định đã chốt

1. **CSDL:** Supabase (Postgres), dùng pgvector cho tìm sản phẩm tương tự.
2. **Model AI:** Gemini (vision + sinh nội dung).
3. **Thanh toán:** giả lập (bấm "Thanh toán" là xong), đặt sau interface `PaymentProvider` để sau này nối VNPay/MoMo nếu cần.
4. **AI Service:** Python, chạy bằng Docker (không dùng Vercel).
5. **Đăng tin:** người bán xác nhận là hiển thị ngay (nháp -> đã đăng). Admin không duyệt trước, chỉ gỡ tin vi phạm sau đó.
6. **Triển khai:** Backend, AI Service, Gateway, Redis, Nginx, Prometheus, Grafana chạy Docker (docker-compose); frontend và tên miền trên Vercel. Redis chạy container, không dùng Upstash.
7. **Giỏ hàng:** có giỏ hàng. Giỏ không giữ hàng; bấm "Thanh toán" tạo một đơn đã thanh toán cho mỗi tin trong giỏ, tin chuyển sang đã bán. Không có trạng thái chờ thanh toán.
8. **Ngoài phạm vi:** mọi việc về tiền, hủy đơn, hoàn tiền, vận chuyển (xem mục 1).
9. **Thêm vào phạm vi:** hồ sơ người dùng, đánh giá, nhắn tin, yêu thích, thông báo, hạn mức AI theo người dùng, điều khoản và quyền riêng tư.

## 9. Việc còn mở

- **Gemini:** chọn phiên bản model và kiểm tra hạn mức (rate limit, chi phí) khi bắt đầu giai đoạn 2; từ đó chốt hạn mức mặc định cho mỗi người bán (đề xuất 10 lượt mỗi ngày).
- **Máy chủ chạy Docker:** chọn VPS hoặc cloud để chạy docker-compose production.
- **Nhắn tin:** chọn SSE hay WebSocket (đề xuất SSE, backend đã có SSE cho thông báo).
- **Nội dung pháp lý:** bản nháp ở `TERMS-OF-SERVICE.md` và `PRIVACY-POLICY.md`, cần nhóm rà lại và điền thông tin liên hệ thật.
- **Các ngưỡng:** số ảnh tối đa, thời gian khóa tài khoản, số mẫu tối thiểu để định giá, ngưỡng độ tin cậy thấp (xem USER-STORIES mục 6).
