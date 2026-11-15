# MASM: chợ đồ cũ có AI hỗ trợ

CMU-SE 403 QIS1. Nền tảng đăng bán và mua đồ cũ, trong đó nhiều tác nhân AI (multi-agent) nhìn ảnh sản phẩm rồi **đề xuất** giá và nội dung bán hàng. Người bán luôn là người xem lại, sửa và quyết định đăng.

Ngôn ngữ giao tiếp và giao diện: tiếng Việt.

## Điểm chính

- **AI chỉ đề xuất.** Nút Đăng chỉ mở khi người bán tick xác nhận đã xem lại nội dung. Thiếu dữ liệu giá thì AI không bịa số mà báo thiếu dữ liệu.
- **Bất đồng bộ.** Backend không chạy AI nặng: `POST /ai/jobs` trả `job_id` ngay, AI Service xử lý, client hỏi tiến độ.
- **Mua bán ngay trên nền tảng.** Tin hiển thị sau khi người bán xác nhận, Admin không duyệt trước mà chỉ gỡ sau. Thanh toán là **giả lập** (không có cổng thanh toán, hoàn tiền hay hủy đơn).
- **Hạn mức AI theo người dùng** (mặc định 10 lượt mỗi ngày, Admin chỉnh được). Hết lượt vẫn đăng thủ công được.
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
| [infra/](infra) | Docker Compose, Nginx, Prometheus, Grafana, kịch bản tải |
| [docs/](docs) | Kế hoạch, yêu cầu, kiến trúc, vận hành, pháp lý |
| [diagrams/](diagrams) | Sơ đồ draw.io: use case, C4, ERD, class |

Nguồn sự thật của API là [docs/openapi.yaml](docs/openapi.yaml). Đổi API thì sửa file này rồi chạy `npm run generate` trong `frontend/api-client`.

## Công nghệ

Go (Gin), Python (FastAPI), Next.js, React Native (Expo), Supabase (Postgres, pgvector), Redis, Cloudflare R2, Nginx, Docker, Prometheus và Grafana, Cloudflare phía trước hệ thống, Vercel cho frontend web, GitHub Actions cho CI.

## Chạy thử nhanh (dev)

Không cần Postgres, Redis hay khóa nào: backend dùng kho trong RAM và AI giả lập.

```sh
# 1. Backend (cổng 8080). Cần Go 1.26 trở lên
cd backend
SEED_DEMO=true go run ./cmd/api

# 2. Web (cổng 3000) và Admin (cổng 3001), mỗi cái một terminal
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

Hướng dẫn đầy đủ (biến môi trường, kiểm tra sau triển khai, sao lưu, xử lý sự cố, danh sách kiểm tra bảo mật, Cloudflare, giám sát): [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Compose có hai profile tùy chọn: `ha` (nhân bản CSDL) và `scan` (ClamAV quét ảnh).

## Kiểm thử

| Phần | Lệnh |
|---|---|
| Backend | `cd backend && go vet ./... && go test ./...` (đặt `TEST_DATABASE_URL` và thêm `-p 1` để chạy cả test trên Postgres) |
| AI Service | `cd Ai-service && pip install -r requirements.txt pytest && pytest` |
| API client | `cd frontend/api-client && npm test` |
| Mobile | `cd frontend/mobile && npm run typecheck && npm test` |
| Web, Admin | `npm run build` trong từng thư mục |

CI (`.github/workflows/ci.yml`) chạy các phần trên, kiểm tra cấu hình compose, Nginx và Prometheus, build image, rồi quét bí mật và lỗ hổng thư viện.

## Tài liệu

- Kế hoạch và yêu cầu: [PLAN](docs/PLAN.md), [SRS](docs/SRS.md), [USER-STORIES](docs/USER-STORIES.md), [USE-CASE-SPECIFICATION](docs/USE-CASE-SPECIFICATION.md), [ARCHITECTURAL-DRIVERS](docs/ARCHITECTURAL-DRIVERS.md), [STATE-MACHINES](docs/STATE-MACHINES.md), [adr/](docs/adr)
- AI: [AI-CONTRACT](docs/AI-CONTRACT.md), [AI-EVALUATION](docs/AI-EVALUATION.md), [PRICE-SOURCES](docs/PRICE-SOURCES.md)
- Giao diện: [DESIGN-SYSTEM](docs/DESIGN-SYSTEM.md)
- Vận hành và bảo mật: [DEPLOYMENT](docs/DEPLOYMENT.md), [SUPABASE](docs/SUPABASE.md), [BACKUP](docs/BACKUP.md), [SECURITY-REVIEW](docs/SECURITY-REVIEW.md), [LOAD-TEST](docs/LOAD-TEST.md), [TEST-PLAN](docs/TEST-PLAN.md)
- Pháp lý: [TERMS-OF-SERVICE](docs/TERMS-OF-SERVICE.md), [PRIVACY-POLICY](docs/PRIVACY-POLICY.md), [LEGAL-REVIEW](docs/LEGAL-REVIEW.md), [DATA-BREACH-RESPONSE](docs/DATA-BREACH-RESPONSE.md), [CROSS-BORDER-ASSESSMENT](docs/CROSS-BORDER-ASSESSMENT.md)
- Tiến độ công việc: [TODO](docs/TODO.md)

## Hiện trạng

Phần lớn backend, AI Service, web, admin và hạ tầng đã dựng và có test tự động. Đã chạy thật (2026-11-15, máy dev): `docker compose up` với Postgres cục bộ (12 dịch vụ khỏe), bộ test Go trên Postgres 17 + pgvector, sao lưu và khôi phục, replication, e2e web (24 test) và admin (11 test). Chưa kiểm chứng:

- CI trên GitHub và `infra/deploy.sh` với GHCR thật;
- dịch vụ ngoài thật (Supabase, Cloudflare R2, SMTP, Gemini, Expo Push) vì cần khóa của nhóm: chạy `checkservices` (C22);
- app mobile trên thiết bị hoặc emulator, và thông báo đẩy thật (cần EAS cùng khóa FCM/APNs);
- máy chủ, tên miền, Cloudflare và Vercel chưa cấu hình (G3, G4 trong TODO).

Việc còn mở nổi bật: chuyển token web khỏi `localStorage` (đã giảm nhẹ bằng CSP), chọn máy chủ và tên miền (G3), cấu hình Cloudflare (G4), điền dữ liệu giá thật (B13), dữ liệu và ảnh demo (I1). Chi tiết ở [docs/TODO.md](docs/TODO.md) và [docs/SECURITY-REVIEW.md](docs/SECURITY-REVIEW.md).
