# MASM: chợ đồ cũ có AI hỗ trợ

CMU-SE 403 QIS1. Nền tảng đăng bán và mua đồ cũ, trong đó nhiều tác nhân AI (multi-agent) nhìn ảnh sản phẩm rồi **đề xuất** giá và nội dung bán hàng. Người bán luôn là người xem lại, sửa và quyết định đăng.

Ngôn ngữ giao tiếp và giao diện: tiếng Việt.

## Điểm chính

- **AI chỉ đề xuất.** Nút Đăng chỉ mở khi người bán tick xác nhận đã xem lại nội dung. Thiếu dữ liệu giá thì AI không bịa số mà báo thiếu dữ liệu.
- **Bất đồng bộ.** Backend không chạy AI nặng: `POST /ai/jobs` trả `job_id` ngay, AI Service xử lý, client hỏi tiến độ.
- **Mua bán ngay trên nền tảng.** Tin hiển thị sau khi người bán xác nhận, Admin không duyệt trước mà chỉ gỡ sau. Thanh toán là **giả lập** (không có cổng thanh toán, hoàn tiền hay hủy đơn).
- **Hạn mức AI theo người dùng** (mặc định 10 lượt mỗi ngày, Admin chỉnh được). Hết lượt vẫn đăng thủ công được.
- **Ảnh sản phẩm thật.** Mỗi tin giữ tối đa 5 ảnh (tải thẳng lên Cloudflare R2 bằng URL ký sẵn, được kiểm tra và làm sạch), hiển thị qua CDN (`MEDIA_BASE_URL`).
- **Quyền dữ liệu cá nhân.** Người dùng tự tải bản sao dữ liệu và xóa tài khoản (ẩn danh hóa); đăng ký có xác nhận đủ 16 tuổi; có job dọn dữ liệu theo thời hạn lưu.
- **Chịu lỗi.** Ngắt mạch cho mọi cuộc gọi ngoài (AI Service, SMTP, Expo Push, R2); Redis chết không làm treo thanh toán; CSDL chết thì API trả 503 `db_unavailable` thay vì danh sách rỗng.
- **Ba vai trò:** Người mua, Người bán, Admin.
- **AI Service không có chuỗi kết nối CSDL**, chỉ đi qua Database Access Gateway (nối Primary DB và Backup DB).

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| [backend/](backend/README.md) | API Go + Gin: tài khoản, tin, AI job, giỏ hàng, đơn, tin nhắn, thông báo (SSE và push), admin. Gồm cả Database Access Gateway (`cmd/dbgateway`) |
| [Ai-service/](Ai-service/README.md) | Python (FastAPI): Orchestrator, VisionAgent, PriceResearchAgent, PricingAgent, ContentAgent; Gemini hoặc LLM giả để dev |
| [frontend/landing/](frontend/landing) | Web cho người mua và người bán (Next.js) |
| [frontend/admin/](frontend/admin) | Trang quản trị (Next.js) |
| [frontend/mobile/](frontend/mobile/README.md) | App React Native (Expo) cho người mua và người bán |
| [frontend/api-client/](frontend/api-client/README.md) | Client TypeScript dùng chung cho web, admin, mobile; type sinh từ OpenAPI |
| [frontend/design-system/](frontend/design-system) | MASM Design System dùng chung |
| [infra/](infra) | Docker Compose, Nginx (có TLS), Prometheus, Alertmanager, Grafana, Loki và Alloy (log tập trung), sao lưu theo lịch, `deploy.sh`, hướng dẫn Cloudflare, kịch bản tải và chịu lỗi |
| [docs/](docs) | Kế hoạch, yêu cầu, kiến trúc, vận hành, pháp lý, kết quả kiểm thử |
| [docs/diagrams/](docs/diagrams/DIAGRAMS.md) | Sơ đồ draw.io (use case, C4, ERD, class, Activity và Sequence của 30 use case) cùng ảnh PNG và phần giải thích; bản Word tiếng Việt và tiếng Anh |

Nguồn sự thật của API là [docs/openapi.yaml](docs/openapi.yaml). Đổi API thì sửa file này rồi chạy `npm run generate` trong `frontend/api-client`.

## Công nghệ

Go (Gin), Python (FastAPI), Next.js 16 và React 19, React Native (Expo), Supabase (Postgres, pgvector), Redis, Cloudflare R2, Nginx, Docker, Prometheus, Alertmanager, Grafana và Loki, Cloudflare phía trước hệ thống, Vercel cho frontend web, GitHub Actions cho CI.

## Chạy thử nhanh (dev)

Không cần Postgres, Redis hay khóa nào: backend dùng kho trong RAM và AI giả lập.

```sh
# 1. Backend (cổng 8080). Cần Go 1.26 trở lên
cd backend
SEED_DEMO=true go run ./cmd/api

# 2. Web (cổng 3000) và Admin (cổng 3001), mỗi cái một terminal (cần Node 20.9 trở lên)
cd frontend/landing && npm install && npm run dev
cd frontend/admin   && npm install && npm run dev

# 3. Mobile
cd frontend/mobile && cp .env.example .env.local && npm install && npm start
```

Tài khoản mẫu: `admin@masm.vn` / `Admin@12345`, `seller@masm.vn` và `buyer@masm.vn` / `Demo@12345`.

Chạy AI Service riêng (tùy chọn): xem [Ai-service/README.md](Ai-service/README.md); đặt `AI_SERVICE_URL` và `AI_SERVICE_TOKEN` cho backend để dùng.

## Triển khai

Backend, AI Service, Gateway, Redis, Nginx và giám sát chạy bằng Docker Compose; chỉ frontend web lên Vercel.

```sh
cp .env.example infra/.env     # điền các biến bắt buộc, compose sẽ từ chối khởi động nếu thiếu
docker compose -f infra/docker-compose.yml --env-file infra/.env up -d --build
```

Trên máy chủ production dùng `infra/deploy.sh <tag>`: kéo image đã build trên GHCR, chờ các dịch vụ khỏe và tự quay về bản trước nếu bản mới lỗi. Hướng dẫn đầy đủ (biến môi trường, kiểm tra sau triển khai, sao lưu, xử lý sự cố, danh sách kiểm tra bảo mật, giám sát): [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md); cấu hình Cloudflare: [infra/cloudflare/README.md](infra/cloudflare/README.md). Compose có ba profile tùy chọn: `ha` (Backup DB và Gateway), `backup` (sao lưu CSDL theo lịch) và `scan` (ClamAV quét ảnh). Trên Windows có đường dẫn chứa ký tự Unicode, `docker compose build` có thể lỗi: dựng bằng `docker build` rồi `up --no-build` (xem DEPLOYMENT mục 4.2).

## Kiểm thử

| Phần | Lệnh |
|---|---|
| Backend | `cd backend && go vet ./... && go test ./...`. Đặt `TEST_DATABASE_URL` và thêm **`-p 1`** để chạy cả bộ test trên Postgres (các gói dùng chung một CSDL nên không chạy song song được) |
| AI Service | `cd Ai-service && pip install -r requirements.txt pytest && pytest` |
| API client | `cd frontend/api-client && npm test` |
| Mobile | `cd frontend/mobile && npm run typecheck && npm test` |
| Web, Admin | `npm run build` trong từng thư mục; e2e: `npm run e2e` (cần backend chạy với `SEED_DEMO=true`, xem `frontend/landing/playwright.config.ts`) |
| Tải và chịu lỗi | `node infra/loadtest/load.mjs search\|ai\|buy` và `node infra/loadtest/probe.mjs <nhãn>` (kịch bản k6 ở `infra/loadtest/search.js`) |

CI (`.github/workflows/ci.yml`) chạy các phần trên, kiểm tra cấu hình compose, Nginx, Prometheus và Alertmanager, build image, rồi quét bí mật và lỗ hổng thư viện. Workflow `deploy.yml` triển khai lên máy chủ qua SSH (chạy tay hoặc sau CI xanh). Cả hai chưa chạy trên GitHub lần nào.

Kết quả đợt kiểm thử đầu (H1 đến H8): [docs/TEST-RESULTS.md](docs/TEST-RESULTS.md) (tổng hợp, lỗi đã tìm thấy và sửa) và [docs/ACCEPTANCE-RESULTS.md](docs/ACCEPTANCE-RESULTS.md) (30 use case).

## Tài liệu

- Kế hoạch và yêu cầu: [PLAN](docs/PLAN.md), [SRS](docs/SRS.md), [USER-STORIES](docs/USER-STORIES.md), [USE-CASE-SPECIFICATION](docs/USE-CASE-SPECIFICATION.md), [ARCHITECTURAL-DRIVERS](docs/ARCHITECTURAL-DRIVERS.md), [STATE-MACHINES](docs/STATE-MACHINES.md), [adr/](docs/adr)
- AI: [AI-CONTRACT](docs/AI-CONTRACT.md), [AI-EVALUATION](docs/AI-EVALUATION.md), [PRICE-SOURCES](docs/PRICE-SOURCES.md)
- Giao diện: [DESIGN-SYSTEM](docs/DESIGN-SYSTEM.md)
- Vận hành và bảo mật: [DEPLOYMENT](docs/DEPLOYMENT.md), [SUPABASE](docs/SUPABASE.md), [BACKUP](docs/BACKUP.md), [SECURITY-REVIEW](docs/SECURITY-REVIEW.md), [LOAD-TEST](docs/LOAD-TEST.md), [TEST-PLAN](docs/TEST-PLAN.md), [TEST-RESULTS](docs/TEST-RESULTS.md), [ACCEPTANCE-RESULTS](docs/ACCEPTANCE-RESULTS.md), [USABILITY-TEST](docs/USABILITY-TEST.md)
- Pháp lý: [TERMS-OF-SERVICE](docs/TERMS-OF-SERVICE.md), [PRIVACY-POLICY](docs/PRIVACY-POLICY.md), [LEGAL-REVIEW](docs/LEGAL-REVIEW.md), [DATA-BREACH-RESPONSE](docs/DATA-BREACH-RESPONSE.md), [CROSS-BORDER-ASSESSMENT](docs/CROSS-BORDER-ASSESSMENT.md)
- Sơ đồ: [DIAGRAMS](docs/diagrams/DIAGRAMS.md) (94 hình kèm giải thích), bản Word: `DIAGRAMS_VI.docx`, `DIAGRAMS_EN.docx`
- Tiến độ công việc: [TODO](docs/TODO.md)

## Hiện trạng

Backend, AI Service, web, admin, mobile và hạ tầng đã dựng và có test tự động; các use case UC.01 đến UC.30 đã được kiểm tra ở mức API và e2e web (25 đạt, 5 đạt một phần). Đã chạy thật (2026-11-15, máy dev): `docker compose up` với Postgres cục bộ (12 dịch vụ khỏe), bộ test Go trên Postgres 17 + pgvector, sao lưu và khôi phục, replication, e2e web và admin, kiểm thử tải (tìm kiếm p95 dưới 20 ms với 200 người dùng ảo, 20 người mua cùng một tin chỉ ra một đơn) và chịu lỗi (tắt AI Service, Redis, Primary DB). Chưa kiểm chứng:

- CI trên GitHub và `infra/deploy.sh` với GHCR thật;
- dịch vụ ngoài thật (Supabase, Cloudflare R2, SMTP, Gemini, Expo Push) vì cần khóa của nhóm: chạy `checkservices` (C22). Các số đo AI hiện là với LLM giả, chưa có độ trễ Gemini thật;
- app mobile trên thiết bị hoặc emulator, và thông báo đẩy thật (cần EAS cùng khóa FCM/APNs);
- máy chủ, tên miền, Cloudflare và Vercel chưa cấu hình (G3, G4 trong TODO);
- kiểm thử khả dụng với người dùng thật (H6), WebKit/Safari, quét động ZAP.

Việc còn mở nổi bật: chuyển token web khỏi `localStorage` (đã giảm nhẹ bằng CSP), chọn máy chủ và tên miền (G3), cấu hình Cloudflare (G4), điền dữ liệu giá thật (B13), dữ liệu và ảnh demo (I1). Chi tiết ở [docs/TODO.md](docs/TODO.md), [docs/TEST-RESULTS.md](docs/TEST-RESULTS.md) và [docs/SECURITY-REVIEW.md](docs/SECURITY-REVIEW.md).
