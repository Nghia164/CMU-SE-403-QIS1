# Triển khai Docker và runbook vận hành

Hướng dẫn dựng, kiểm tra, vận hành và xử lý sự cố cho phần máy chủ của MASM. Quyết định gốc: [ADR 0003](adr/0003-trien-khai-docker.md) (Docker; chỉ frontend lên Vercel).

> **Trạng thái kiểm chứng:** tài liệu viết từ `infra/docker-compose.yml`, các Dockerfile và mã cấu hình. **Chưa chạy `docker compose up` trên máy nào** (lúc viết bản đầu máy dev chưa có Docker), nên các lệnh và thời gian khởi động chưa được thử thực tế. Từ 2026-11-14 đã sửa phần lớn khoảng trống cấu hình (mục 10) và `docker compose config` đã kiểm tra cú pháp, nhưng vẫn **chưa `docker compose up`** (Docker Desktop có trên máy dev nhưng daemon chưa chạy khi viết). Việc G2 trong [TODO.md](TODO.md) còn chờ lần chạy thật.

## 1. Bức tranh tổng thể

```
Người dùng ── Cloudflare (WAF, CDN) ──┬── Vercel: web (landing), admin           (không chạy Docker)
                                      └── Máy chủ Docker ──────────────────────────────────────────
                                           nginx :80 ──► backend :8080 ──► Supabase Postgres (Primary)
                                                            │   │
                                                            │   └──► redis :6379 (hàng đợi AI, rate limit, SSE)
                                                            └──► ai-service :8000 ──► Gemini
                                                                      │  (nội bộ)    └► Cloudflare R2 (đọc ảnh)
                                                                      └──► dbgateway :8090 ──► Primary / Backup (profile "ha")
                                           prometheus :9090 ──► grafana :3001
```

| Dịch vụ | Image / nguồn | Cổng | Vai trò | Khi nào có |
|---|---|---|---|---|
| `backend` | `../backend` (Go) | 8080 | API, tạo job AI, thanh toán giả lập, thông báo SSE. **Tự chạy migration khi khởi động** | Luôn |
| `ai-service` | `../Ai-service` (Python) | 8000 (chỉ nội bộ) | Pipeline đa tác tử, gọi Gemini. Không có chuỗi kết nối CSDL | Luôn |
| `redis` | `redis:7-alpine` | 6379 | Hàng đợi job AI, rate limit, Pub/Sub thông báo, cache của AI Service | Luôn |
| `nginx` | `nginx:1.27-alpine` | 80 | Reverse proxy `/api/`, giới hạn 20 request/giây/IP | Luôn |
| `prometheus` | `prom/prometheus:v2.55.1` | 9090 | Thu số liệu `/metrics` của backend | Luôn |
| `grafana` | `grafana/grafana:11.3.0` | 3001 | Dashboard (nguồn dữ liệu Prometheus đã cấu hình sẵn) | Luôn |
| `db-backup` | `pgvector/pgvector:pg16` | 5433 (chỉ localhost) | Postgres dự phòng nhận logical replication | Profile `ha` |
| `dbgateway` | `../backend` (`/dbgateway`) | 8090 (chỉ localhost) | Cổng duy nhất để AI Service đọc/ghi CSDL; đọc từ Backup khi Primary lỗi | Profile `ha` |

Ngoài Docker: **Supabase** (Postgres chính, Singapore), **Cloudflare R2** (ảnh), **Cloudflare** (WAF, CDN, DNS), **Vercel** (web và admin), **SMTP** (email đặt lại mật khẩu).

## 2. Chuẩn bị

### Máy chủ
- Linux có Docker Engine và Compose v2 (`docker compose version`). Đề xuất 2 vCPU, 4 GB RAM, 20 GB đĩa (ước lượng chưa đo; bổ sung sau khi chạy H3).
- Mở cổng 80 và 443 ra ngoài, chỉ cho dải IP của Cloudflare: `sudo sh infra/server/firewall.sh` (in lệnh `ufw`, thêm `--apply` để chạy). Compose chỉ publish 80/443 ra ngoài; 8080, 8090, 9090, 9093, 3001 gắn `127.0.0.1` và Redis không publish.
- Một tên miền cho API (ví dụ `api.<tên-miền>`) trỏ qua Cloudflare tới máy chủ (mục 11.1, [infra/cloudflare/README.md](../infra/cloudflare/README.md)).
- Chọn máy chủ (G3, quyết định của nhóm, chưa chốt). Đề xuất đã cân nhắc: VPS Linux 2 vCPU, 4 GB RAM, 40 GB đĩa tại Singapore (gần Supabase), Ubuntu 24.04 LTS. Cần thêm khoảng 2 GB RAM nếu bật ClamAV (`--profile scan`). Mức này là ước lượng, chưa đo (H3).
- Trên máy chủ: tạo người dùng không phải root cho triển khai, `git clone` repo vào `/opt/masm`, tạo `infra/.env` (mục 3), `docker login ghcr.io` bằng token chỉ có quyền `read:packages` (nếu image riêng tư), và đặt `GHCR_OWNER` (chữ thường) khi chạy `infra/deploy.sh`.

### Tài khoản ngoài
| Thứ cần có | Ghi chú |
|---|---|
| Supabase project | Làm theo [SUPABASE.md](SUPABASE.md). Dùng chuỗi **Session pooler** (có IPv4) |
| Cloudflare R2 bucket + khóa API | Cần cả `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`; bật CORS cho PUT từ origin của web |
| Khóa Gemini | `GEMINI_API_KEY` từ Google AI Studio. Thiếu thì AI Service chạy LLM giả |
| Máy chủ SMTP | Tùy chọn. Thiếu thì email chỉ ghi vào log |
| Vercel project (web, admin) | Đặt `NEXT_PUBLIC_API_URL` trỏ tới API công khai |

## 3. Biến môi trường

Sao chép `.env.example` (ở thư mục gốc) thành `infra/.env`; **không commit**. Compose báo lỗi nếu thiếu biến bắt buộc.

| Biến | Dịch vụ | Bắt buộc | Mặc định | Ghi chú |
|---|---|:-:|---|---|
| `DATABASE_URL` | backend (và dbgateway nếu không có `GATEWAY_DATABASE_URL`) | Có | | Session pooler của Supabase. Mật khẩu có ký tự đặc biệt phải mã hóa URL. Để trống thì backend dùng kho RAM (chỉ dev) |
| `JWT_SECRET` | backend | Có | | Chuỗi ngẫu nhiên dài hơn 32 ký tự. **Đổi giá trị = mọi người dùng bị đăng xuất** |
| `AI_SERVICE_TOKEN` | backend, ai-service | Có | | Từ 32 ký tự; hai bên phải giống nhau |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | backend | Có | | Tài khoản Admin được tạo lần đầu. Dùng mật khẩu mạnh |
| `GRAFANA_PASSWORD` | grafana | Có | | `GRAFANA_USER` mặc định `admin` |
| `REDIS_PASSWORD` | redis, backend, ai-service | Có | | Chuỗi chữ-số ngẫu nhiên (nằm trong `REDIS_URL`): `openssl rand -hex 24`. Redis không còn publish cổng ra ngoài |
| `REDIS_PASSWORD` | redis, backend, ai-service | Có | | Chuỗi chữ-số ngẫu nhiên (nằm trong `REDIS_URL`): `openssl rand -hex 24`. Redis không còn publish cổng ra ngoài |
| `PUBLIC_URL` | backend | | `http://localhost:3000` | URL công khai của web |
| `ALLOWED_ORIGINS` | backend | | `http://localhost:3000,http://localhost:3001` | Các origin được gọi API (CORS), cách nhau bằng dấu phẩy. **Phải liệt kê tên miền Vercel của web và admin** |
| `AI_DAILY_LIMIT` | backend | | `10` | Lượt gợi ý AI mỗi người mỗi ngày; Admin chỉnh được trong ứng dụng |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | backend, ai-service | Nên có | | **Thiếu thì backend dùng URL tải ảnh giả** (chỉ có dòng cảnh báo trong log) |
| `MEDIA_BASE_URL` | backend | Nên có | | Tên miền công khai phục vụ ảnh (Custom Domain của bucket R2, ví dụ `https://img.example.vn`; xem [infra/cloudflare/README.md](../infra/cloudflare/README.md) mục 4). Tin đăng lưu khóa ảnh, API ghép khóa với địa chỉ này; **thiếu thì tin không hiện ảnh** (giao diện dùng biểu tượng theo danh mục) |
| `CLAMAV_ADDR` | backend | | | `host:port` của clamd. Có thì ảnh tải lên được quét mã độc, **lỗi quét thì từ chối ảnh** (không cho qua tệp chưa quét được). Trống thì chỉ kiểm tra loại và làm sạch ảnh. Compose chưa có dịch vụ ClamAV (mục 10) |
| `PUSH_ENABLED` | backend | | `false` | `true` thì backend gửi thông báo đẩy tới thiết bị đã đăng ký (`PUT /me/devices`) qua Expo Push Service. Gửi lỗi không ảnh hưởng nghiệp vụ; token bị Expo báo `DeviceNotRegistered` được xóa. Cần migration 017 |
| `EXPO_ACCESS_TOKEN` | backend | ✓ | | Access token Expo, chỉ cần khi bật “Enhanced Security for Push Notifications” trong tài khoản Expo |
| `SMTP_ADDR`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | backend | | | `SMTP_ADDR` dạng `host:port`. Thiếu thì email đặt lại mật khẩu chỉ nằm trong log |
| `GEMINI_API_KEY` | ai-service | Nên có | | Thiếu và `LLM_PROVIDER` trống thì dùng LLM giả |
| `LLM_PROVIDER` | ai-service | | tự suy ra | `gemini` hoặc `fake`. `gemini` mà thiếu khóa thì AI Service từ chối khởi động |
| `GEMINI_MODEL` | ai-service | | `gemini-2.5-flash` | Đổi model chỉ cần sửa biến này (QA-M1) |
| `EMBEDDING_MODEL` | ai-service | | `gemini-embedding-001` | Mô hình embedding cho "sản phẩm tương tự"; vector luôn 768 chiều (khớp cột `vector(768)`) |
| `GATEWAY_URL`, `GATEWAY_TOKEN` | ai-service | Khi dùng `ha` | | `http://dbgateway:8090` và token trùng một mục trong `GATEWAY_SERVICES` |
| `GATEWAY_SERVICES` | dbgateway | Khi dùng `ha` | | `ten:token>=32 ký tự:read,write`, nhiều dịch vụ cách nhau bằng `;` |
| `GATEWAY_DATABASE_URL` | dbgateway | | `DATABASE_URL` | Nên dùng role `gateway` quyền hạn chế ([BACKUP.md](BACKUP.md)) |
| `BACKUP_DB_PASSWORD` | db-backup, dbgateway | Khi dùng `ha` | | |

Các biến chỉnh sâu của AI Service (không cần đặt khi bắt đầu): `CACHE_TTL_SECONDS` (86400), `MAX_IMAGE_BYTES` (5 MB), `LLM_RETRIES` (3), `LLM_BACKOFF_SECONDS` (1.0), `DEADLINE_SECONDS` (55), `JOB_WORKERS` (4), `AI_ALLOW_NO_AUTH` (**chỉ dev**, không bao giờ bật khi triển khai).

Không đưa `SUPABASE_SERVICE_ROLE_KEY` hay khóa Gemini vào frontend hoặc git (xem mục 9).

## 4. Triển khai lần đầu

Tất cả lệnh chạy trong `infra/`.

### 4.1 Cơ sở dữ liệu
Backend tự áp dụng các migration chưa có khi khởi động. Với Supabase, các migration 008 trở đi nên chạy và ghi vào `schema_migrations` trước ([SUPABASE.md](SUPABASE.md) mục 4b, đây là việc C26). Chạy bằng image backend (không cần cài Go):

```sh
docker compose build backend
set -a; . ./.env; set +a      # nạp DATABASE_URL vào shell hiện tại
docker compose run --rm --entrypoint /migrate backend "$DATABASE_URL"
```

Kết quả mong đợi: dòng `xong` và không lỗi. Lệnh áp dụng các migration chưa có và ghi vào `schema_migrations`; chạy lại an toàn (migration đã áp dụng được bỏ qua). Đừng dán chuỗi kết nối vào lịch sử lệnh của máy dùng chung.

### 4.2 Khởi động (không có Backup DB)
```sh
cp ../.env.example .env        # rồi sửa .env
docker compose up -d --build
docker compose ps              # mọi dịch vụ ở trạng thái running
```

Thứ tự khởi động do `depends_on` với `condition: service_healthy` quyết định: `redis` và `ai-service` khỏe thì mới tới `backend`, `backend` khỏe thì mới tới `nginx`; với profile `ha`, `db-backup` khỏe trước `dbgateway`. Đã chạy thật trên Docker 29 (2026-11-15) với Postgres cục bộ: mọi dịch vụ lên `healthy` trong khoảng một phút. Lần đầu build image mất vài phút.

**Windows có tên thư mục Unicode:** `docker compose build` có thể báo "path not found" hoặc đòi `--allow=fs.read`; dựng bằng `docker build -t second-hand-platform-backend ../backend` (và `second-hand-platform-ai-service`) rồi `docker compose up -d --no-build`. Máy chủ Linux không gặp lỗi này.

### 4.3 Khởi động có Backup DB và Gateway (profile `ha`)
Cần khi muốn AI Service đọc dữ liệu giá thật và có đọc dự phòng. Không có `ha` thì AI Service không có đường tới CSDL và chỉ dùng bảng giá tham khảo đi kèm.

1. Đặt `BACKUP_DB_PASSWORD`, `GATEWAY_SERVICES`, `GATEWAY_URL=http://dbgateway:8090`, `GATEWAY_TOKEN` trong `.env`.
2. `docker compose --profile ha up -d db-backup`
3. Dựng schema trên **cả hai** DB: `docker compose run --rm --entrypoint /migrate backend "$DATABASE_URL" "postgres://postgres:$BACKUP_DB_PASSWORD@db-backup:5432/masm?sslmode=disable"   # đã nạp .env như ở 4.1`
4. Chạy `infra/db/setup-replication.sh` một lần ([BACKUP.md](BACKUP.md) mục "Backup DB"); chạy lại mỗi khi thêm bảng.
5. `docker compose --profile ha up -d --build`

### 4.4 Sinh embedding cho tin đã có (một lần, và khi cần)
Tin mới được sinh embedding tự động khi đăng hoặc sửa nội dung (cần profile `ha` để AI Service ghi qua Gateway). Với tin đăng **trước đó**, hoặc khi AI Service từng lỗi, chạy sinh bù:

```sh
docker compose exec ai-service python -c "import os,urllib.request as u;r=u.Request('http://127.0.0.1:8000/v1/embeddings/backfill?limit=50',method='POST',headers={'Authorization':'Bearer '+os.environ['AI_SERVICE_TOKEN']});print(u.urlopen(r,timeout=300).read().decode())"
# lặp lại cho đến khi "fetched" bằng 0
```
AI Service chỉ mở trong mạng Docker nên gọi từ bên trong container như trên. Kiểm tra: tin mới có mục "Sản phẩm tương tự" ở trang chi tiết.

### 4.5 Frontend trên Vercel
Tạo **hai** project Vercel từ cùng repo GitHub:

| | Web | Admin |
|---|---|---|
| Root Directory | `frontend/landing` | `frontend/admin` |
| Framework | Next.js (tự nhận) | Next.js (tự nhận) |
| Node.js | 22.x | 22.x |
| Biến môi trường | `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL` | `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_GRAFANA_URL` (tùy chọn) |

- **Bật "Include source files outside of the Root Directory in the Build Step"** (Settings > General > Root Directory). Bắt buộc: cả hai app import `../design-system` và `@masm/api-client` nằm ngoài thư mục gốc của project.
- `NEXT_PUBLIC_API_URL` là **origin** của API, không kèm `/api/v1` (mã tự thêm): ví dụ `https://api.<tên-miền>`. Nó cũng được đưa vào `connect-src` của CSP lúc build, nên **đổi giá trị thì phải build lại**.
- `NEXT_PUBLIC_SITE_URL` là tên miền công khai của web (dùng cho sitemap, robots, Open Graph).
- Thêm tên miền Vercel và tên miền chính vào `ALLOWED_ORIGINS` của backend, rồi `docker compose up -d backend`. Tên miền chính trỏ vào Vercel; tên miền API trỏ vào máy chủ Docker.
- Web và admin đã lên Next 16 (React 19). Dùng Turbopack: `next.config.mjs` đặt `turbopack.root` là `frontend/`.

## 5. Kiểm tra sau khi triển khai

### 5.1 Kiểm tra dịch vụ ngoài bằng công cụ (C22)

Công cụ `checkservices` (có sẵn trong image backend) dùng chính cấu hình của bạn để thử thật từng dịch vụ rồi dọn sạch dấu vết (khóa `masm-check/...` trong R2, `masm:check:*` trong Redis). Chạy sau khi điền `infra/.env`:

```sh
docker compose run --rm --entrypoint /checkservices backend -require postgres,redis,r2
docker compose run --rm --entrypoint /checkservices backend -only smtp -mail-to <email-của-bạn>
```

| Dịch vụ | Kiểm tra |
|---|---|
| `postgres` | Kết nối, extension `vector`, **mọi migration đã áp dụng**, **RLS bật ở mọi bảng**, số bản ghi |
| `redis` | PING; ghi/đọc/hết hạn khóa; hàng đợi LPUSH/BRPOP như hàng đợi AI; Pub/Sub như thông báo realtime; cảnh báo nếu chính sách bộ nhớ có thể xóa khóa hàng đợi |
| `r2` | Ghi, đọc, kiểm tra tồn tại, xóa; **tạo presigned URL rồi tải lên bằng HTTP như trình duyệt**; URL phải chặn khác Content-Type và khác kích thước; nhắc bật CORS |
| `smtp` | Gửi một thư thử tới địa chỉ bạn chỉ định (không gửi cho ai nếu bạn không đưa `-mail-to`) |
| `clamav` | Quét tệp sạch; phát hiện tệp thử EICAR (kiểm tra cơ sở dữ liệu virus còn mới) |
| `ai` | `/healthz`; đang dùng Gemini thật hay LLM giả; Gateway; token dịch vụ được chấp nhận |

Kết quả `PASS`, `FAIL`, `WARN`, `SKIP`; thoát mã 1 nếu có `FAIL`; dịch vụ chưa cấu hình là `SKIP` (dùng `-require` để coi đó là lỗi); `-json` để đưa vào CI. Tình trạng kiểm chứng của chính công cụ: có test với Redis giả (miniredis) và ClamAV giả; **chưa chạy với Supabase, Cloudflare R2, SMTP thật** vì cần khóa của nhóm. Lần chạy đầu tiên với khóa thật là việc của nhóm.

### 5.2 Kiểm tra bằng tay

| Bước | Lệnh | Kết quả đúng |
|---|---|---|
| Nginx sống | `curl -i http://<máy chủ>/healthz` | `200 ok` |
| Backend sống | `curl -s http://localhost:8080/healthz` | `{"status":"ok"}` |
| Backend dùng đúng kho | `docker compose logs backend \| head -30` | Có `dùng Postgres` và `dùng Redis...`; **không** có `kho RAM`, `chưa đặt REDIS_URL`, `chưa cấu hình R2` |
| AI Service sống | `docker compose exec ai-service python -c "import urllib.request;print(urllib.request.urlopen('http://127.0.0.1:8000/healthz').read())"` | JSON có `"status":"ok"`, `llm` là `gemini` (không phải `fake`) |
| Số liệu | `curl -s http://localhost:8080/metrics \| head` | Có dòng `masm_http_requests_total{...}` và `masm_http_request_seconds_sum{...}` |
| Đăng nhập Admin | Dùng `ADMIN_EMAIL` ở màn đăng nhập admin | Vào được; `SEED_DEMO` đã là `false` nên không có tài khoản demo |
| AI chạy thật | Đăng nhập người bán, tải 3 ảnh, xin gợi ý | Tiến độ chạy từng bước, có giá, độ tin cậy và nguồn; lượt còn lại giảm 1 |
| Tải ảnh thật | Tải ảnh rồi mở bằng URL CDN | Ảnh nằm trong bucket R2, không phải URL `fake-r2` |
| CORS | Gọi API từ trang Vercel | Không có lỗi CORS trong console trình duyệt |

## 6. Vận hành hằng ngày

```sh
docker compose ps                         # trạng thái
docker compose logs -f backend            # log theo dõi (thêm --since 1h để giới hạn)
docker compose logs ai-service | grep trace=<job_id>   # truy vết một job AI
docker compose restart backend            # khởi động lại một dịch vụ
docker stats --no-stream                  # CPU, RAM
```

Mọi lỗi API có `request_id` (header `X-Request-Id`); tìm `request_id` đó trong log backend. Job AI dùng `job_id` làm `trace_id` bên AI Service.

### Cập nhật phiên bản
**Cách chính (production): `infra/deploy.sh`** kéo image CI đã build trên GHCR, khởi động lại, chờ mọi dịch vụ khỏe và **tự quay về bản trước nếu bản mới không khỏe**:
```sh
cd /opt/masm && git pull
GHCR_OWNER=<chu-tai-khoan-chu-thuong> sh infra/deploy.sh <commit-sha>   # hoặc latest
GHCR_OWNER=... sh infra/deploy.sh rollback                              # về bản trước thủ công
```
Tag đang chạy lưu ở `infra/.deploy.env`, tag trước đó ở `infra/.deploy.prev` (không commit). Đã thử trên máy dev: triển khai bản mới, bản lỗi (image không tồn tại) bị từ chối và hệ thống giữ nguyên bản cũ. Chưa thử với GHCR thật.

Tự động: workflow `.github/workflows/deploy.yml` chạy `deploy.sh` qua SSH (chạy tay, hoặc sau CI xanh trên `main` khi đặt biến `DEPLOY_ENABLED=true`). Secrets cần có: `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`. Chưa chạy lần nào.

**Cách thủ công (dev):**
1. `git pull`
2. Nếu có migration mới: backend tự áp dụng khi khởi động (và trên Backup DB nếu dùng `ha`, **mỗi migration phải chạy trên cả hai DB**, mục 4.3).
3. `docker compose up -d --build` (chỉ dịch vụ đổi mới được dựng lại).
4. Chạy lại mục 5.

### Quay lui
`sh infra/deploy.sh rollback`, hoặc thủ công: `git checkout <thẻ-phiên-bản-trước>` rồi `docker compose up -d --build`. **Migration không có bước quay lui**: nếu migration mới đã chạy, bản mã cũ phải tương thích với schema mới (migration hiện chỉ thêm bảng, cột, nới ràng buộc nên thường tương thích). Muốn quay lui schema thì khôi phục từ bản sao lưu (mục 7).

### Đổi bí mật
| Bí mật | Cách đổi | Ảnh hưởng |
|---|---|---|
| `JWT_SECRET` | Sửa `.env`, `docker compose up -d backend` | Mọi người dùng phải đăng nhập lại |
| `AI_SERVICE_TOKEN` | Sửa `.env`, `docker compose up -d backend ai-service` | Không ảnh hưởng người dùng; hai dịch vụ phải đổi cùng lúc |
| Mật khẩu DB | Đổi ở Supabase, sửa `DATABASE_URL`, khởi động lại backend (và dbgateway) | Gián đoạn ngắn |
| Khóa R2, Gemini | Sửa `.env`, khởi động lại dịch vụ dùng nó | Không đáng kể |

## 7. Sao lưu và khôi phục

Chi tiết ở [BACKUP.md](BACKUP.md). Tóm tắt những gì cần làm thật sự:

- **Sao lưu theo lịch:** `docker compose --profile backup up -d db-dump` chạy `pg_dump` mỗi `BACKUP_INTERVAL_HOURS` giờ (mặc định 24), giữ `BACKUP_KEEP` bản (mặc định 7) trong volume `db_dumps`; healthcheck báo lỗi nếu quá hai chu kỳ không có bản thành công. Với Supabase đặt `BACKUP_SOURCE_URL` là kết nối **Direct hoặc Session pooler** (không dùng Transaction pooler). Bản nằm cùng máy chủ ứng dụng nên **phải kéo ra nơi khác**, ví dụ cron trên máy khác: `docker run --rm -v second-hand-platform_db_dumps:/b -v "$PWD":/o alpine cp -r /b/. /o/` rồi đẩy lên R2 hoặc Drive. Chưa có bước tự đẩy ra ngoài.
- **Sao lưu một lần:** `PRIMARY_URL=... sh infra/db/backup.sh`.
- **Khôi phục:** `sh infra/db/restore.sh <file.dump> <url-dich>` vào CSDL **rỗng** (Postgres 17 trở lên, vì `pg_dump` 17 ghi `SET transaction_timeout` mà Postgres 16 không hiểu).
- **Diễn tập:** đã làm một lần trên Postgres cục bộ ngày 2026-11-15 (xem [BACKUP.md](BACKUP.md)); **chưa làm trên Supabase thật**. Phải làm lại trên dữ liệu thật trước demo. Ảnh trong R2 không nằm trong bản dump; muốn an toàn cần bật versioning cho bucket hoặc sao chép bucket.
- Redis chỉ chứa dữ liệu tạm (hàng đợi, bộ đếm, cache); mất Redis không mất dữ liệu người dùng nhưng job AI đang chạy sẽ thất bại.

## 8. Xử lý sự cố

Với mỗi sự cố: xem trạng thái bằng `docker compose ps` và log dịch vụ liên quan trước.

| Triệu chứng | Nguyên nhân hay gặp | Kiểm tra | Xử lý |
|---|---|---|---|
| Backend thoát ngay, log `Postgres: ...` | `DATABASE_URL` sai, mật khẩu chưa mã hóa URL, project Supabase gói miễn phí bị tạm dừng do lâu không hoạt động | `docker compose logs backend` | Sửa URL; mở lại project ở bảng điều khiển Supabase; khởi động lại backend |
| Backend thoát ngay, log `Redis: ...` | Redis chưa chạy hoặc sai `REDIS_URL` | `docker compose ps redis` | `docker compose up -d redis`; backend tự khởi động lại |
| Mọi người dùng bị 401 sau khi triển khai | `JWT_SECRET` đổi | So `JWT_SECRET` trong `.env` | Bình thường; đăng nhập lại. Nếu không cố ý đổi, khôi phục giá trị cũ |
| Trình duyệt báo lỗi CORS | Thiếu origin trong `ALLOWED_ORIGINS` | Console trình duyệt, so với `.env` | Thêm origin (đúng giao thức và tên miền, không có dấu `/` cuối), khởi động lại backend |
| Người dùng gặp 429 nhiều | Nginx 20 yêu cầu/giây/IP, hoặc giới hạn đăng nhập 20 yêu cầu/phút/IP, hoặc nhiều người cùng IP (mạng trường) | Log nginx, mã `rate_limited` trong phản hồi | Cân nhắc nâng `rate` trong `infra/nginx/nginx.conf` rồi `docker compose restart nginx` |
| Tải ảnh lên báo 503 `storage_unavailable` hoặc ảnh không hiện | Khóa R2 sai/thiếu, bucket chưa bật CORS | Log backend có `chưa cấu hình R2`? | Điền đủ 4 biến `R2_*`, kiểm tra CORS của bucket cho PUT từ origin web |
| Gợi ý AI luôn `FAILED` | Thiếu hoặc sai `GEMINI_API_KEY`; hết hạn mức Gemini (429); `AI_SERVICE_TOKEN` hai bên khác nhau | `docker compose logs ai-service --tail=100`; `/healthz` của AI Service | Sửa biến rồi khởi động lại. Lượt hạn mức của người dùng được hoàn khi job lỗi do hệ thống. Người bán vẫn đăng thủ công được |
| Gợi ý AI chạy nhưng giá "chưa đủ dữ liệu" | Chạy không có profile `ha` nên không có dữ liệu giá tin tương tự | `/healthz` của AI Service: trường `gateway` | Bật profile `ha` (mục 4.3), hoặc chấp nhận dùng bảng giá tham khảo |
| Người bán báo hết lượt AI | Đúng thiết kế: `AI_DAILY_LIMIT` mỗi ngày, làm mới lúc 00:00 giờ Việt Nam | `GET /me/ai-quota` | Admin nâng hạn mức riêng ở màn Hạn mức AI |
| Email đặt lại mật khẩu không tới | `SMTP_ADDR` trống (chỉ ghi log) hoặc SMTP lỗi | `docker compose logs backend \| grep -i smtp` | Điền `SMTP_*`; trong lúc chờ, lấy liên kết đặt lại từ log |
| Thông báo realtime không tới | Nginx đệm phản hồi SSE hoặc cắt kết nối chờ | Xem mục 10 (nginx chưa cấu hình cho SSE) | Thêm `proxy_buffering off` và `proxy_read_timeout` cho `/api/v1/notifications/stream` |
| Supabase (Primary) không truy cập được | Sự cố nhà cung cấp, hết quota, project bị tạm dừng | Bảng điều khiển Supabase; log backend | Backend **lỗi** (nó nối thẳng Primary, không qua Gateway). Chỉ AI Service đọc được qua Backup. Chuyển hẳn sang Backup là bước thủ công chưa diễn tập ([BACKUP.md](BACKUP.md)) |
| Ổ đĩa đầy | Log Docker, volume Prometheus, slot replication giữ WAL | `docker system df`, `df -h` | `docker system prune` (cẩn thận), giới hạn log, xóa slot nếu đã bỏ Backup |
| Hai người cùng mua một tin | Đúng thiết kế: một người thành công, người kia nhận `skipped` | Kết quả `checkout` | Không phải lỗi |

## 9. Danh sách kiểm tra bảo mật trước khi mở ra ngoài

- [ ] `SEED_DEMO=false` (compose đã đặt sẵn); không còn `admin@masm.vn / Admin@12345`.
- [ ] `JWT_SECRET`, `AI_SERVICE_TOKEN`, `GATEWAY_SERVICES` là chuỗi ngẫu nhiên riêng, không dùng giá trị mẫu.
- [ ] `infra/.env` không nằm trong git (`git status` không thấy nó).
- [ ] Không có `service_role` hay khóa AI trong mã frontend và biến `NEXT_PUBLIC_*`.
- [ ] Chỉ cổng 80 và 443 mở ra Internet; Redis, Prometheus, Grafana, Gateway không truy cập được từ ngoài.
- [ ] TLS bật ở Cloudflare (chế độ Full strict nếu có chứng chỉ trên máy chủ); `ALLOWED_ORIGINS` chỉ chứa tên miền thật.
- [ ] Mọi bảng mới có RLS ([SUPABASE.md](SUPABASE.md) mục 4).
- [ ] Đã đổi mật khẩu Grafana; Grafana và Prometheus chỉ truy cập qua SSH tunnel hoặc VPN.

## 10. Khoảng trống đã biết

Trạng thái sau lượt G (2026-11-14). **Chưa chạy `docker compose up` trên máy nào**, nên các mục "đã sửa" mới được kiểm tra bằng `docker compose config` và đọc cấu hình, chưa bằng thực tế.

| # | Vấn đề | Trạng thái |
|---|---|---|
| 1 | `nginx.conf`, `prometheus.yml` trỏ `host.docker.internal:8080` | **Đã sửa**: trỏ `backend:8080` (nginx giải lại tên qua DNS Docker) |
| 2 | Compose publish Redis không mật khẩu và các cổng ra mọi giao diện | **Đã sửa**: Redis không publish và có `REDIS_PASSWORD`; 8080, 8090, 9090, 3001 chỉ trên `127.0.0.1` |
| 3 | Thiếu healthcheck, `depends_on` không đợi sẵn sàng | **Đã sửa**: healthcheck cho redis, backend (`/api -healthcheck`, binary tự gọi `/healthz` vì image distroless), dbgateway, nginx, prometheus, grafana; backend đợi redis healthy |
| 4 | Nginx chưa cấu hình SSE | **Đã sửa**: `location = /api/v1/notifications/stream` tắt đệm, `proxy_read_timeout 1h` |
| 5 | AI Service và Gateway chưa có `/metrics`; chưa có dashboard, cảnh báo | **Đã sửa phần mã và cấu hình**: cả hai có `/metrics`, backend thêm `masm_ai_jobs_total` và `masm_ai_queue_length`; dashboard `MASM: tổng quan hệ thống`, 8 luật cảnh báo trong `infra/prometheus/alerts.yml`. Chưa xem trên Grafana thật. **Chưa có Alertmanager** nên cảnh báo chỉ hiện ở Prometheus `:9090/alerts` |
| 6 | Chưa có lịch sao lưu tự động | **Còn mở** (G6) |
| 7 | Chưa có CI/CD build và đẩy image | **Đã viết** `.github/workflows/ci.yml` (chưa chạy trên GitHub): test, build, kiểm tra compose/nginx/Prometheus, build và đẩy image lên GHCR khi vào `main`, quét bí mật và lỗ hổng. **Chưa có bước tự triển khai lên máy chủ** (cần G3) |
| 8 | Log chưa gom tập trung | **Một phần** (G10): backend ghi log truy cập JSON có `request_id`, Nginx cũng ghi JSON với cùng `request_id` (backend nhận `X-Request-Id` từ Nginx). Chưa gom về một nơi (Loki, ELK…) |
| 9 | `API_PUBLIC_URL` thừa | **Đã sửa**: bỏ khỏi compose |
| 10 | Chưa có ClamAV | **Đã sửa**: dịch vụ `clamav` trong profile `scan` (`docker compose --profile scan up -d clamav`, rồi `CLAMAV_ADDR=clamav:3310`). Cần khoảng 2 GB RAM |

## 11. Cloudflare, giám sát, CI (G1, G4, G5)

### 11.1 Cloudflare (G4: cần tài khoản, chưa làm)
Hướng dẫn từng bước kèm biểu thức luật WAF, luật giới hạn tần suất, cache cho ảnh và CORS của R2: [infra/cloudflare/README.md](../infra/cloudflare/README.md). Phía máy chủ đã xong và đã thử:
- **TLS ở Nginx:** `cp infra/nginx/tls.conf.template infra/nginx/enabled/tls.conf` cùng chứng chỉ Origin ở `infra/nginx/certs/` (Full strict). Đã thử trong container với chứng chỉ tự ký: cổng 443 trả 200 kèm HSTS, `nginx -t` đạt (cả trong CI). Không có chứng chỉ thì Nginx vẫn chạy ở cổng 80.
- Nginx lấy IP thật từ `CF-Connecting-IP` chỉ khi gói đến từ dải Cloudflare, ghi đè `X-Forwarded-For`; giới hạn theo IP trả 429.
- Tường lửa máy chủ: `infra/server/firewall.sh`.
- Không cache `/api/*` (Cloudflare mặc định không cache JSON; giữ nguyên, backend đã trả `Cache-Control: no-store`).

### 11.2 Giám sát (G5)
- Prometheus scrape `backend:8080`, `ai-service:8000`, `dbgateway:8090` (chỉ có khi chạy profile `ha`). Grafana mở ở `http://127.0.0.1:3001` (qua SSH tunnel), dashboard nằm trong thư mục MASM.
- Số liệu mới: `masm_ai_jobs_total{status}`, `masm_ai_queue_length` (backend); `masm_ai_requests_total`, `masm_ai_request_seconds_sum` (AI Service); `masm_gateway_requests_total`, `masm_gateway_db_up{role}` (Gateway). `masm_ai_queue_length = -1` nghĩa là không đọc được Redis.
- Luật cảnh báo (`infra/prometheus/alerts.yml`, 12 luật): BackendDown, AIServiceDown, HighErrorRate (>5% lỗi 5xx), HighLatency (>1 giây trung bình), AIQueueBacklog (>100), AIJobFailureRate (>30%), AIServiceServerErrors (>10%), GatewayPrimaryDown, CircuitBreakerOpen, MarketplaceAvailabilityLow (<99,5% trong 1 giờ), MarketplaceAvailabilityBudgetSpent (<99,5% trong 7 ngày), NoMarketplaceTraffic.
- **Alertmanager** (dịch vụ `alertmanager`, `127.0.0.1:9093`, Grafana đã có nguồn dữ liệu Alertmanager) gửi cảnh báo ra: Slack hoặc Discord (`ALERT_SLACK_WEBHOOK_URL`; với Discord thêm `/slack` vào cuối URL webhook), Telegram (`ALERT_TELEGRAM_BOT_TOKEN` + `ALERT_TELEGRAM_CHAT_ID`), email (`ALERT_EMAIL_TO` + `ALERT_SMTP_HOST` host:port, tùy chọn `ALERT_SMTP_USER`, `ALERT_SMTP_PASS`, `ALERT_EMAIL_FROM`). Không đặt kênh nào thì cảnh báo chỉ xem ở Prometheus/Grafana. Cảnh báo `critical` che `warning` cùng tên. Đã thử: cấu hình sinh ra qua `amtool check-config` với cả ba kênh, Prometheus nối được Alertmanager, một cảnh báo thử đến Alertmanager. **Chưa thử gửi tới kênh thật** (cần webhook, bot hoặc SMTP của nhóm).
- **Độ sẵn sàng phần chợ (G9, QA-A3):** `infra/prometheus/rules.yml` tính `masm:marketplace_availability:ratio1h` và `ratio7d` (tỉ lệ yêu cầu không phải 5xx, trừ AI, SSE, `/healthz`, `/metrics` và đường dẫn không khớp route) và `masm:backend_uptime:ratio7d`; ô "Sẵn sàng phần chợ" trên dashboard có ngưỡng xanh từ 99,5%. Prometheus giữ 15 ngày nên cửa sổ dài nhất là 7 ngày. Con số chỉ có ý nghĩa khi hệ thống chạy thật có lưu lượng (H).
- **Log tập trung (G10):** `loki` (giữ 90 ngày) và `alloy` (đọc log mọi container qua `docker.sock` chỉ đọc) chạy cùng compose; Grafana có nguồn dữ liệu Loki. Xem ở Grafana > Explore > Loki, ví dụ `{service="backend"} |= "<request_id>"`. Nginx và backend ghi JSON một dòng mỗi yêu cầu cùng `request_id`; khi tạo job AI backend ghi `ai.job.created` kèm `request_id` và `job_id`, và AI Service dùng `job_id` làm `trace_id`, nên đi từ một lỗi người dùng thấy (có `request_id`) tới log AI Service qua hai bước tìm. Đã thử trên máy dev: một `request_id` tìm thấy dòng của cả Nginx và backend. Docker xoay vòng log 20 MB x 5 tệp cho mọi dịch vụ. Quyền đọc `docker.sock` của Alloy tương đương quyền cao trên máy chủ: chấp nhận được vì chỉ chạy image của Grafana; nếu không muốn, thay bằng logging driver của Loki.
- **Ngắt mạch:** `masm_circuit_open{name}` (1 = đang mở) cho `ai-service`, `smtp`, `expo-push`, `r2`.
- Số `masm_ai_jobs_total` là bộ đếm trong tiến trình, về 0 khi backend khởi động lại; dùng `increase()` (như dashboard) chứ không đọc giá trị tuyệt đối. Với nhiều instance backend, tổng theo `sum()`.

### 11.3 CI/CD (G1)
`.github/workflows/ci.yml` chạy khi push và pull request: backend (`vet`, `build`, `test`, thêm một lượt với Postgres pgvector thật), AI Service (`pytest`), api-client (lint OpenAPI, type sinh phải khớp spec, test), web và admin (`typecheck`, `build`), mobile (bỏ qua nếu chưa có `package.json`), kiểm tra `docker compose config`, `promtool`, `nginx -t`, build image backend và AI Service (đẩy lên `ghcr.io/<owner>/masm-backend|masm-ai-service` khi vào `main`), quét bí mật `gitleaks`, `govulncheck`, `pip-audit`, `npm audit`. Chưa chạy trên GitHub lần nào; lần chạy đầu có thể cần chỉnh nhỏ (ví dụ job `backend-postgres` chưa thử với Postgres thật vì `TEST_DATABASE_URL` cần quyền tạo extension `vector`).

