# MASM AI Service (Python)

Multi-agent AI cho gợi ý giá và nội dung bán hàng. **AI chỉ đề xuất**, người bán duyệt và sửa trước khi đăng. Hợp đồng API: [../docs/AI-CONTRACT.md](../docs/AI-CONTRACT.md).

```
Orchestrator -> VisionAgent -> PriceResearchAgent -> PricingAgent -> ContentAgent
                    |                 |                                  |
                LLMProvider      Gateway + nguồn giá              LLMProvider
```

- AI Service **không có chuỗi kết nối CSDL**. Dữ liệu qua Database Access Gateway (`GATEWAY_URL`, `GATEWAY_TOKEN`).
- Đổi model: chỉ sửa adapter trong `app/llm.py` (interface `LLMProvider`).
- Thêm agent: cài interface `Agent` (`app/agents.py`) rồi `orchestrator.register(agent)`.
- Thiếu dữ liệu giá thì **không bịa số**: trả giá 0, độ tin cậy 0 và cảnh báo `insufficient_data`.

## Chạy

```
cd Ai-service
docker build -t masm-ai .
docker run --rm -p 8000:8000 -e AI_SERVICE_TOKEN=<32+ ký tự> masm-ai          # LLM giả, dùng để dev
docker run --rm -p 8000:8000 -e AI_SERVICE_TOKEN=... -e GEMINI_API_KEY=... masm-ai
```
Hoặc cùng cả hệ thống: `docker compose -f infra/docker-compose.yml up --build` (xem `infra/`).

## Biến môi trường

| Biến | Ý nghĩa |
|---|---|
| `AI_SERVICE_TOKEN` | Bắt buộc, >= 32 ký tự. Backend gửi `Authorization: Bearer`. (`AI_ALLOW_NO_AUTH=true` chỉ khi dev.) |
| `LLM_PROVIDER` | `gemini` hoặc `fake` (mặc định `gemini` nếu có `GEMINI_API_KEY`) |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Khóa và phiên bản model (mặc định `gemini-2.5-flash`; kiểm tra hạn mức khi bắt đầu dùng) |
| `GATEWAY_URL`, `GATEWAY_TOKEN` | Database Access Gateway; rỗng thì bỏ qua dữ liệu nội bộ |
| `EMBEDDING_MODEL` | Mô hình embedding (mặc định `gemini-embedding-001`, 768 chiều); không có khóa Gemini thì dùng embedding giả xác định |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `S3_ENDPOINT` | Kho ảnh (R2 hoặc S3 tương thích) |
| `REDIS_URL` | Cache kết quả 24 giờ (rỗng = cache trong bộ nhớ) |
| `PRICE_SEED_FILE` | CSV giá tham khảo (`data/reference_prices.csv`) |
| `DEADLINE_SECONDS`, `LLM_RETRIES`, `LLM_BACKOFF_SECONDS`, `MAX_IMAGE_BYTES`, `JOB_WORKERS` | Tinh chỉnh |

## Kiểm thử

```
docker run --rm -v "%cd%:/srv" -w /srv python:3.12-slim sh -c "pip install -q -r requirements.txt pytest && python -m pytest -q"
```
Test dùng LLM giả và Gateway giả; không gọi dịch vụ thật.

## Embedding cho tin đăng (B10)

`app/embedding.py`: tin → văn bản → vector 768 chiều (`Embedder`: `GeminiEmbedder`, `FakeEmbedder`) → `PUT /v1/listings/:id/embedding` của Gateway. Endpoint `POST /v1/embeddings/listing` (Backend gọi sau khi đăng hoặc sửa tin) và `POST /v1/embeddings/backfill` (sinh bù, vận hành gọi tay). Hợp đồng ở [../docs/AI-CONTRACT.md](../docs/AI-CONTRACT.md).

## Đánh giá chất lượng (B14)

`python -m evaluation.run recorded ai-quality.csv --check` (dữ liệu thật xuất từ Backend) hoặc `python -m evaluation.run replay evaluation/data/replay_cases.csv` (chạy lại logic định giá trên bảng tham khảo). Định nghĩa chỉ số, mục tiêu và hạn chế ở [../docs/AI-EVALUATION.md](../docs/AI-EVALUATION.md).

## Nguồn giá và pháp lý (B13)

Không cào dữ liệu. `PriceResearchAgent` **chỉ đăng ký nguồn khai báo `access`** thuộc `own_data`, `manual_survey`, `official_api`, `written_permission`, có `terms_ref` và `min_interval` (nguồn ngoài bắt buộc lớn hơn 0); thiếu thì từ chối khởi động (`SourcePolicyError`). Giá tham khảo hiện lấy từ (1) thống kê tin trong nền tảng qua Gateway, (2) bảng khảo sát của nhóm `data/reference_prices.csv` (cột `source`, `collected_on` nên có; dòng cũ hơn 365 ngày bị bỏ). Lý do chọn và loại từng nguồn, quy trình thêm nguồn mới: [../docs/PRICE-SOURCES.md](../docs/PRICE-SOURCES.md).
