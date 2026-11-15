# Máy trạng thái: tin đăng và đơn hàng

Tài liệu này là nguồn duy nhất cho trạng thái của **tin** và **đơn**. Các tài liệu khác (PLAN, SRS, USE-CASE-SPECIFICATION, diagram, OpenAPI) phải khớp với đây; nếu lệch thì sửa các tài liệu kia, hoặc sửa mã rồi cập nhật file này.

Mọi chuyển trạng thái dưới đây đã đối chiếu với mã nguồn Backend ngày 2026-11-10 (cột "Mã" chỉ hàm xử lý). Quyết định gốc: [ADR 0001](adr/0001-dang-tin-khong-duyet-truoc.md) (không duyệt trước), [ADR 0002](adr/0002-gio-hang-mot-don-moi-tin.md) (giỏ hàng, một đơn mỗi tin), [ADR 0004](adr/0004-thanh-toan-gia-lap.md) (thanh toán giả lập, không hủy hay hoàn tiền).

## 1. Tin đăng

### Trạng thái

| Trạng thái | Ý nghĩa | Công khai thấy | Mua được |
|---|---|---|---|
| `active` | Đang bán. Hiển thị ngay khi người bán xác nhận, không chờ Admin | Có | Có |
| `hidden` | Người bán tạm ẩn | Không (404) | Không |
| `removed` | Bị gỡ: do người bán gỡ hoặc Admin gỡ vì vi phạm | Không (404) | Không |
| `sold` | Đã có đơn. **Trạng thái cuối** | Có, đánh dấu "Đã bán" | Không |

**Nháp không phải trạng thái của tin.** Bản nháp của wizard nằm ở bảng riêng `listing_drafts` (`/drafts`), chưa phải tin nên không hiện cho ai. Khi người bán đăng, hệ thống tạo tin mới ở `active`; client nên xóa nháp tương ứng sau khi đăng (Backend không tự xóa). Giá trị `draft`, `pending_review`, `rejected` còn được CSDL chấp nhận (migration 008) nhưng **không còn được tạo mới**; chỉ có thể xuất hiện trong dữ liệu cũ.

### Sơ đồ

```mermaid
stateDiagram-v2
    [*] --> active: Người bán đăng (confirmed = true)
    active --> hidden: Người bán ẩn
    hidden --> active: Người bán hiện lại
    active --> removed: Người bán gỡ / Admin gỡ / báo cáo xử lý "gỡ tin"
    hidden --> removed: Người bán gỡ / Admin gỡ
    removed --> active: Admin khôi phục
    active --> sold: Có người thanh toán
    sold --> [*]
```

### Chuyển trạng thái

| Từ | Sang | Ai | Điều kiện | Endpoint | Tác động kèm theo | Mã |
|---|---|---|---|---|---|---|
| (chưa có) | `active` | Người bán, Admin | Tiêu đề 5 đến 120 ký tự, giá hợp lệ, `confirmed: true` | `POST /listings` | Nếu có `job_id` của chính mình thì ghi nhật ký `listing.ai_job` (lịch sử gợi ý) | `createListing` |
| `active` | `hidden` | Chủ tin | Phải đang `active` | `POST /listings/{id}/hide` | Nhật ký `listing.hidden` | `setMyListingHidden` |
| `hidden` | `active` | Chủ tin | Phải đang `hidden` | `POST /listings/{id}/unhide` | Nhật ký `listing.unhidden` | `setMyListingHidden` |
| `active`, `hidden` | `removed` | Chủ tin | Không gỡ được tin `sold` | `DELETE /listings/{id}` | Nhật ký `listing.withdrawn`; không thông báo | `withdrawMyListing` |
| `active`, `hidden` | `removed` | Admin | Lý do 5 đến 300 ký tự; không gỡ được tin `sold` hoặc đã `removed` | `POST /admin/listings/{id}/takedown` | Nhật ký `listing.removed`; thông báo `listing_removed` cho người bán kèm lý do | `adminTakedown` |
| `active` | `removed` | Admin | Báo cáo được xử lý với hành động `remove` | `POST /admin/reports/{id}/resolve` | Thông báo `listing_removed`; nhật ký `report.remove` | `adminResolveReport` |
| `removed` | `active` | Admin | Phải đang `removed` | `POST /admin/listings/{id}/restore` | Nhật ký `listing.restored`; thông báo `listing_restored` | `adminRestore` |
| `active` | `sold` | Hệ thống (khi người mua thanh toán) | Tin còn `active` và không phải của chính người mua | `POST /cart/checkout` | Tạo đơn `paid` trong **cùng giao dịch CSDL**; xem mục 3 | `Checkout` |

### Quy tắc theo trạng thái

| Việc | `active` | `hidden` | `removed` | `sold` |
|---|:-:|:-:|:-:|:-:|
| Xem chi tiết công khai (`GET /listings/{id}`) | Có | 404 | 404 | Có |
| Có trong tìm kiếm và danh sách | Có | Không | Không | Có (đánh dấu đã bán) |
| Người bán sửa (`PATCH /listings/{id}`) | Có | Có | 409 `listing_locked` | 409 `listing_locked` |
| Thêm vào giỏ | Có | 409 | 409 | 409 |
| Thanh toán | Có | Bỏ qua (`skipped`) | Bỏ qua | Bỏ qua |
| Thêm vào yêu thích | Có | 404 | 404 | Có |
| Người mua nhắn tin (`POST /conversations`) | Có | 404 | 404 | Có |
| Trong giỏ/yêu thích đã có sẵn | Bình thường | "Người bán đã ẩn" | "Đã bị gỡ" | "Đã bán" |

### Điểm cần biết

- **Tin do người bán tự gỡ cũng là `removed`**, nên Admin khôi phục được (về `active`), còn người bán không tự đăng lại được tin đã gỡ. Nếu muốn tách "người bán gỡ" khỏi "Admin gỡ" thì cần thêm một trạng thái và migration (chưa làm).
- Admin gỡ tin đang `hidden` được; xử lý báo cáo bằng hành động `remove` chỉ gỡ tin đang `active`.
- `sold` là trạng thái cuối: không sửa, không gỡ, không khôi phục.

## 2. Đơn hàng

### Trạng thái

| Trạng thái | Ý nghĩa | Mốc thời gian lưu ở `events` |
|---|---|---|
| `paid` | Đã thanh toán (giả lập). **Mọi đơn sinh ra ở đây** | `placed`, `paid` |
| `shipping` | Người bán đã chuyển sang đang giao | `shipping` |
| `delivered` | Người mua xác nhận đã nhận hàng. **Trạng thái cuối** | `delivered` |

Không có: chờ thanh toán, giữ hàng, hết hạn giữ hàng, hủy đơn, hoàn tiền, tranh chấp (ngoài phạm vi, ADR 0004). Các giá trị cũ `pending_payment`, `cancelled`, `refunded` vẫn được ràng buộc CSDL cho phép (để không phá dữ liệu đã có, migration 001 và 008) nhưng **Backend không bao giờ tạo hay chuyển sang** chúng. Khi dọn dữ liệu cũ xong có thể siết ràng buộc lại.

### Sơ đồ

```mermaid
stateDiagram-v2
    [*] --> paid: Người mua bấm Thanh toán
    paid --> shipping: Người bán chuyển đang giao
    shipping --> delivered: Người mua bấm Đã nhận hàng
    delivered --> [*]
```

### Chuyển trạng thái

| Từ | Sang | Ai | Điều kiện | Endpoint | Thông báo | Mã |
|---|---|---|---|---|---|---|
| (chưa có) | `paid` | Người mua | Giỏ có tin còn bán; có `Idempotency-Key` thì gửi lại không tạo đơn mới | `POST /cart/checkout` | `order_paid` cho cả người bán và người mua | `checkout` |
| `paid` | `shipping` | **Chỉ người bán của đơn** (Admin không làm thay) | Đơn đang `paid` | `POST /orders/{id}/ship` | `order_shipped` cho người mua | `shipOrder` |
| `shipping` | `delivered` | **Chỉ người mua của đơn** | Đơn đang `shipping` | `POST /orders/{id}/confirm-received` | `order_delivered` cho người bán | `confirmReceived` |

Gọi sai người hoặc sai trạng thái trả 409 `invalid_state`. Người không liên quan (không phải người mua, người bán của đơn, hay Admin) nhận 404 để không lộ đơn tồn tại.

### Việc đi kèm trạng thái đơn

| Việc | Điều kiện |
|---|---|
| Người mua đánh giá người bán (`POST /orders/{id}/review`) | Đơn `delivered`, đúng người mua, mỗi đơn một lần; ngoài ra 409 |
| Người bán đánh dấu đang giao | Chỉ khi `paid` |
| Admin xem mọi đơn (`GET /admin/orders`) | Chỉ xem, không đổi trạng thái |

## 3. Quan hệ giữa tin và đơn

Một lần bấm **Thanh toán** làm, trong **một giao dịch CSDL** (`Checkout`):

1. Khóa các tin trong giỏ, giữ lại tin đang `active` và không phải của chính người mua; các tin còn lại vào danh sách `skipped`.
2. Với **mỗi tin còn bán**, tạo một đơn `paid` (tức một đơn cho mỗi tin, kể cả khi cùng một người bán).
3. Chuyển các tin đó sang `sold`.
4. Xóa giỏ và lưu kết quả theo `Idempotency-Key`.

Hệ quả:

- **Mỗi tin có tối đa một đơn đang hiệu lực** (ràng buộc duy nhất ở CSDL), nên hai người cùng mua một tin thì chỉ một người thành công, người kia nhận `skipped`.
- Tin `sold` không bao giờ quay lại `active`; đơn không có hủy nên không có đường ngược.
- Nếu mọi tin trong giỏ đều không còn bán, trả 409 `nothing_available` và không tạo gì.

## 4. Ma trận trạng thái đi kèm (tham khảo)

| Thực thể | Trạng thái | Tài liệu chi tiết |
|---|---|---|
| Job AI | `QUEUED` → `RUNNING` → `SUCCEEDED` hoặc `FAILED`; từng bước `pending` → `running` → `done` hoặc `error` | [AI-CONTRACT.md](AI-CONTRACT.md) mục 2 |
| Báo cáo | `new` → `progress` → `done` (hành động: bỏ qua, cảnh báo, gỡ tin, khóa người dùng) | [USE-CASE-SPECIFICATION.md](USE-CASE-SPECIFICATION.md) UC.22 |
| Tài khoản | `active`, `locked` (Admin khóa, hoặc khóa tạm 15 phút khi đăng nhập sai nhiều lần) | [SRS.md](SRS.md) mục 4.1 |

## 5. Kiểm thử

Các chuyển trạng thái trên đã có test trong `backend/internal/httpapi/api_test.go`: `TestPublishImmediatelyAndAdminTakedownRestore`, `TestMyListingsEditHideWithdraw`, `TestCartAndFakePaymentFlow`, `TestCheckoutSkipsSoldItems`, `TestConcurrentCheckoutSellsOnce`, `TestReviewAfterDeliveredOnce`. Đã chạy và qua (kho RAM, 2026-11-10); trên Postgres chưa chạy (xem [TEST-PLAN.md](TEST-PLAN.md)).

Khi đổi máy trạng thái: sửa mã, sửa test, sửa file này, rồi cập nhật diagram 05 (trang 07 và 11) và 07 nếu cần.
