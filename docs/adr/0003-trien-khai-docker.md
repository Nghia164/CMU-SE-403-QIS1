# 0003. Backend, AI Service và hạ tầng chạy Docker; chỉ frontend lên Vercel

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-11-09
- **Liên quan:** PLAN mục 8, TC-7, QA-P1, QA-A1

## Bối cảnh
Đã có phương án đưa AI Service lên Vercel (serverless) và dùng Upstash cho Redis. AI Service chạy pipeline nhiều bước, mất 30 đến 55 giây, giữ trạng thái job và cache; serverless có giới hạn thời gian chạy và khởi động lạnh. Hệ thống còn cần Nginx, Prometheus, Grafana và Database Access Gateway nối Primary và Backup DB, những thứ không chạy được trên Vercel.

## Quyết định
- Chạy bằng `infra/docker-compose.yml`: Backend (Go), AI Service (Python), Database Access Gateway, Redis, Nginx, Prometheus, Grafana, db-backup. Mạng nội bộ; chỉ Nginx mở ra ngoài.
- Chỉ frontend (landing, admin) và tên miền ở Vercel. Mobile build riêng.
- Không dùng Vercel cho AI Service, không dùng Upstash.

## Hệ quả
- Một lệnh khởi động toàn bộ phần máy chủ; môi trường dev và demo giống nhau.
- Nhóm phải tự lo máy chủ chạy Docker (G3), TLS, sao lưu, giám sát và cập nhật bảo mật.
- Frontend trên Vercel gọi API ở tên miền khác: cần CORS đúng (`ALLOWED_ORIGINS`) và Cloudflare phía trước (G4).

## Phương án đã cân nhắc
- **Toàn bộ serverless (Vercel + Upstash):** ít vận hành nhưng vướng giới hạn thời gian chạy của AI và không chạy được Gateway, giám sát.
- **Kubernetes:** dư thừa với quy mô đồ án.
