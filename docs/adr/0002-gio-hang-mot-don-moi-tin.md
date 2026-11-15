# 0002. Có giỏ hàng; mỗi tin một đơn khi thanh toán

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-11-09
- **Liên quan:** US-4.5 đến US-4.7, UC.16 đến UC.18, QA-A3, QA-SE3

## Bối cảnh
PLAN mô tả người mua chọn nhiều món rồi thanh toán một lần. Backend ban đầu chỉ có `POST /orders` tạo một đơn cho một tin, ở trạng thái chờ thanh toán. Đồ cũ thường chỉ có **một** chiếc mỗi tin, nên nếu giỏ "giữ hàng" thì người khác không mua được dù chủ giỏ chưa chắc mua.

## Quyết định
- Có giỏ hàng lưu theo tài khoản (`/cart`). **Giỏ không giữ hàng:** tin trong giỏ vẫn bán được cho người khác.
- `POST /cart/checkout` (kèm `Idempotency-Key`) chạy trong một giao dịch CSDL: khóa các tin còn bán, tạo **một đơn cho mỗi tin** (mỗi món đồ cũ có người bán, giao nhận và đánh giá riêng), chuyển tin sang `sold`, làm trống giỏ. Tin đã bị người khác mua được trả về trong `skipped`, không làm hỏng cả lần thanh toán.
- Gửi lại cùng khóa trả kết quả cũ (`replayed: true`), không tạo đơn thứ hai.

## Hệ quả
- Người mua gom được nhiều món trong một lần bấm; mỗi đơn có trạng thái giao nhận riêng, người bán chỉ thấy đơn của mình.
- Phải xử lý tranh chấp khi hai người thanh toán cùng một tin: khóa bản ghi trong giao dịch; có test `TestConcurrentCheckoutSellsOnce`, kiểm thử tải ở H3.
- Giao diện phải báo rõ món nào "đã bán" trong giỏ và sau khi thanh toán.

## Phương án đã cân nhắc
- **Mua ngay từng tin, không có giỏ:** đơn giản hơn nhưng lệch PLAN và bất tiện khi mua nhiều món.
- **Giỏ giữ hàng có thời hạn:** công bằng cho người đến trước nhưng thêm job hết hạn, trạng thái "đang giữ", và mở đường cho giữ hàng ác ý.
- **Một đơn chung cho nhiều người bán:** khó theo dõi giao hàng vì mỗi người bán giao riêng.
- **Một đơn cho mỗi người bán (gộp nhiều tin):** cần bảng dòng đơn và trạng thái từng dòng; đồ cũ thường mỗi lần chỉ mua một món của một người, nên lợi ích nhỏ.
