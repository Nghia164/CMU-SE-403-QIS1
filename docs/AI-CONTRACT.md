# Hợp đồng AI Service

Tài liệu này là hợp đồng giữa **Backend (Go)**, **AI Service (Python)** và **Database Access Gateway**. Phiên bản hợp đồng: **v1**. Mọi thay đổi không tương thích phải tăng phiên bản đường dẫn (`/v2/...`).

Nguyên tắc (xem [PLAN.md](PLAN.md), [ARCHITECTURAL-DRIVERS.md](ARCHITECTURAL-DRIVERS.md)):
- AI chỉ **đề xuất**; người bán duyệt và sửa trước khi đăng.
- Backend không chạy AI nặng: tạo job, trả `job_id`, AI Service xử lý.
- AI Service **không có chuỗi kết nối CSDL**; chỉ đọc/ghi qua Database Access Gateway ([BACKUP.md](BACKUP.md)).
- Không bịa số: thiếu dữ liệu giá thì trả độ tin cậy thấp kèm cảnh báo, hoặc không đề xuất giá.

## 1. Xác thực và header

| Header | Bắt buộc | Ý nghĩa |
|---|---|---|
| `Authorization: Bearer <AI_SERVICE_TOKEN>` | Có (trừ `/healthz`) | Token dịch vụ Backend dùng gọi AI Service (>= 32 ký tự). |
| `X-Trace-Id` | Không | Mã truy vết xuyên Backend, AI Service, Gateway (CN-5). AI Service tạo mới nếu thiếu và trả lại trong response. |
| `X-Job-Id` | Không | Mã job của Backend; AI Service dùng khi lưu giá tham khảo qua Gateway. |

## 2. Endpoint

### `GET /healthz`
Không cần token. `200 {"status":"ok","version":"v1","llm":"gemini|fake","gateway":"ok|down|disabled"}`.

### `POST /v1/suggest` (đồng bộ)
Chạy cả pipeline và trả kết quả. Dùng cho Backend hiện tại (`ai.HTTPClient`). Thời gian mục tiêu p90 <= 30 giây (QA-P1); timeout phía Backend 60 giây.

**Request**
```json
{
  "image_keys": ["uploads/<user_id>/abc.jpg"],
  "hint": "iPhone 12 64GB",
  "category": "dien-tu",
  "condition": "Tốt"
}
```
- `image_keys`: 1 đến 5 key ảnh trên kho tệp (R2). Backend đã kiểm tra ảnh thuộc người bán.
- `hint`, `category`, `condition`: tùy chọn; nếu người bán đã sửa thông tin nhận diện (UC.09) thì Backend truyền vào đây và AI dùng thay cho kết quả nhận diện.
- `category` thuộc: `dien-tu`, `xe`, `nha`, `thoi-trang`, `sach`, `khac`.
- `condition` thuộc: `Mới`, `Như mới`, `Tốt`, `Khá`, `Cũ`.

**Response 200**
```json
{
  "titles": ["iPhone 12 64GB, tình trạng tốt", "iPhone 12 64GB giá tốt"],
  "descriptions": ["..."],
  "hashtags": ["#iphone12", "#thanhly"],
  "price_quick": 9800000,
  "price_optimal": 10800000,
  "confidence": 82,
  "basis": "Dựa trên 14 tin tương tự trong 180 ngày gần nhất (trung vị 10.500.000 ₫).",
  "sources": [{"source": "MASM", "title": "iPhone 12 64GB", "price": 10500000, "condition": "Tốt"}],
  "product": {"name": "iPhone 12", "category": "dien-tu", "brand": "Apple", "wear": "Tốt", "confidence": 88},
  "post_time": "Tối 19:00 đến 21:30, thứ Sáu hoặc cuối tuần",
  "warnings": [],
  "trace_id": "..."
}
```
- Bốn trường đầu cộng `price_*`, `confidence`, `basis`, `sources` tương thích `store.AIResult` của Backend; Backend bỏ qua trường lạ (`product`, `post_time`, `warnings`, `trace_id`) cho tới khi mở rộng struct.
- `confidence`: 0 đến 100; phản ánh số mẫu, độ phân tán, số nguồn.
- `price_quick`, `price_optimal` (đơn vị VND, số nguyên). **Bằng 0 nghĩa là không đề xuất giá** (không đủ dữ liệu); `confidence` bằng 0 và `warnings` có `insufficient_data`.
- `warnings` có thể gồm: `low_confidence`, `few_samples`, `insufficient_data`, `source_unavailable:<tên>`, `vision_low_confidence`.
- `sources` tối đa 10 mục, là bằng chứng giá đã dùng (BG-2).

### `POST /v1/jobs` và `GET /v1/jobs/{id}` (bất đồng bộ, có tiến độ)
Cùng request như `/v1/suggest`. `POST` trả `202 {"id": "...", "status": "QUEUED"}`. `GET` trả:
```json
{
  "id": "...", "status": "RUNNING", "progress": 50,
  "steps": [
    {"label": "Nhận diện sản phẩm", "status": "done"},
    {"label": "Tìm giá tham khảo", "status": "running"},
    {"label": "Định giá", "status": "pending"},
    {"label": "Soạn nội dung tin", "status": "pending"}
  ],
  "result": null, "error": null
}
```
`status`: `QUEUED | RUNNING | SUCCEEDED | FAILED`. Khi `SUCCEEDED`, `result` là response của `/v1/suggest`. Trạng thái job giữ trong bộ nhớ AI Service (hoặc Redis nếu cấu hình), tồn tại 1 giờ. Backend có thể chuyển sang dùng cặp endpoint này để hiển thị tiến độ thật thay cho bước giả lập hiện tại.

### `POST /v1/content/regenerate`
"Tạo lại" chỉ phần nội dung (UC.09, US-2.5). Request:
```json
{"product": {"name": "iPhone 12", "category": "dien-tu", "brand": "Apple", "wear": "Tốt"},
 "price_optimal": 10800000, "variant": 2}
```
Response: `titles`, `descriptions`, `hashtags`, `post_time`, `trace_id`.

### `POST /v1/embeddings/listing`
Sinh embedding 768 chiều cho một tin và lưu qua Gateway (B10). Backend gọi **ở nền** sau khi người bán đăng hoặc sửa tiêu đề, mô tả, tình trạng, hashtag; lỗi không làm hỏng việc đăng tin.
```json
{"listing_id": "l_1", "title": "Xe đạp Asama 26 inch", "description": "Mới thay lốp", "category": "xe", "condition": "Tốt", "hashtags": ["#xedap"]}
```
Response `200`: `{"listing_id": "l_1", "dim": 768, "model": "gemini"}`. Lỗi: `404 not_found` (tin không có ở CSDL, không thử lại), `503 not_ready` (chưa cấu hình Gateway) hoặc `503 gateway_unavailable` (có thử lại), `502 embedding_failed`, `429 llm_rate_limited`. Vector được chuẩn hóa độ dài 1. Mô hình đặt bằng `EMBEDDING_MODEL` (mặc định `gemini-embedding-001`, ép `outputDimensionality` 768); không có khóa Gemini thì dùng embedding giả xác định để dev.

### `POST /v1/embeddings/backfill?limit=50`
Sinh bù cho các tin chưa có embedding (tin đăng trước khi có pipeline hoặc lần trước thất bại); `limit` từ 1 đến 100. Do vận hành gọi tay (xem [DEPLOYMENT.md](DEPLOYMENT.md) mục 4.4). Response: `{"processed": 48, "failed": 2, "failed_ids": ["l_9", "l_12"], "fetched": 50}`. Chạy lặp lại đến khi `fetched` bằng 0.

## 3. Lỗi

Mọi lỗi trả dạng thống nhất (US-7.4):
```json
{"error": {"code": "invalid_images", "message": "Cần từ 1 đến 5 ảnh.", "retryable": false, "request_id": "..."}}
```

| HTTP | `code` | Khi nào | Backend nên |
|---|---|---|---|
| 400 | `bad_request` | JSON sai hoặc thiếu trường | Không thử lại |
| 401 | `unauthorized` | Thiếu hoặc sai token | Không thử lại, báo vận hành |
| 422 | `invalid_images` | Số ảnh sai, ảnh không đọc được, sai loại tệp, quá lớn | Báo người bán chọn lại ảnh |
| 429 | `llm_rate_limited` | Hết hạn mức Gemini | Thử lại có giãn cách |
| 502 | `llm_failed` | Gemini lỗi hoặc đầu ra sai schema sau 3 lần thử | Thử lại, rồi cho đăng thủ công (QA-A1) |
| 503 | `not_ready` | Thiếu cấu hình (ví dụ khóa Gemini) | Thử lại sau |
| 504 | `timeout` | Quá thời hạn xử lý | Thử lại, rồi cho đăng thủ công |

Trường `retryable` cho biết có nên thử lại hay không. Backend thử lại tối đa 3 lần với giãn cách tăng dần.

## 4. Database Access Gateway

AI Service gọi Gateway (`GATEWAY_URL`) bằng token dịch vụ (`GATEWAY_TOKEN`, quyền `read,write`). Danh sách thao tác đã có tại [BACKUP.md](BACKUP.md):

| Dùng cho | Gateway |
|---|---|
| Thống kê giá (min, p25, trung vị, p75, max, số tin) | `GET /v1/price-stats?category=&q=` |
| Tin tương tự theo vector (768 chiều) | `POST /v1/listings/similar` |
| Lưu giá tham khảo đã dùng cho job | `POST /v1/comparables` (tối đa 50 mục) |
| Lưu gợi ý đã đưa cho người bán (lịch sử) | `POST /v1/suggestions` |
| Lưu vector của tin đăng | `PUT /v1/listings/{id}/embedding` |
| Liệt kê tin đang bán chưa có vector (để sinh bù) | `GET /v1/listings/pending-embedding?limit=` (quyền read) |

Khi Gateway không khả dụng, AI Service **vẫn chạy**: bỏ qua dữ liệu nội bộ, thêm cảnh báo `source_unavailable:gateway`, hạ độ tin cậy (QA-A2). Ghi `comparables` và `suggestions` là best-effort và không làm hỏng kết quả.

## 5. Pipeline và agent

```
Orchestrator
  1. Vision Agent          ảnh -> sản phẩm (tên, danh mục, thương hiệu, độ hao mòn, độ tin cậy)
  2. Price Research Agent  sản phẩm -> mẫu giá (Gateway, nguồn bổ sung) kèm nguồn
  3. Pricing Agent         mẫu giá + hao mòn -> khoảng giá nhanh/tối ưu + độ tin cậy
  4. Content Agent         sản phẩm + giá -> tiêu đề, mô tả, hashtag, giờ đăng
```
- Mỗi agent cài interface `Agent` và đăng ký vào Orchestrator; thêm agent mới (ví dụ kiểm tra hàng giả) không sửa agent cũ (QA-M3).
- Gọi mô hình qua interface `LLMProvider` (adapter Gemini); đổi model chỉ sửa adapter (QA-M1).
- Đầu ra LLM luôn kiểm tra theo schema; sai định dạng thì thử lại (tối đa 3 lần, giãn cách tăng dần) rồi báo lỗi, không dùng dữ liệu hỏng.
- Kết quả được cache theo bộ ảnh và gợi ý trong 24 giờ để tiết kiệm hạn mức (CN-6).

## 6. Quyền riêng tư

Ảnh và thông tin sản phẩm được gửi tới Google Gemini (xem [PRIVACY-POLICY.md](PRIVACY-POLICY.md)). Không ghi nội dung ảnh vào log; log chỉ có `trace_id`, số ảnh, thời gian và mã kết quả.
