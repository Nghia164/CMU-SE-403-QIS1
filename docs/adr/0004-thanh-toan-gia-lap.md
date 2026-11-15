# 0004. Thanh toán giả lập, không xử lý tiền thật

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-11-09
- **Liên quan:** BC-5, BC-8, US-4.6, UC.17, QA-M2, QA-SE3

## Bối cảnh
Thiết kế ban đầu tích hợp VNPay và MoMo: đơn chờ thanh toán, chuyển hướng sang cổng, nhận IPN. Muốn chạy thật cần tài khoản doanh nghiệp, hợp đồng, và kéo theo chi trả cho người bán, hoàn tiền, hủy đơn, tranh chấp, phí. Phạm vi đồ án không đủ cho các việc này và không được xử lý tiền thật.

## Quyết định
- Người mua bấm "Thanh toán" là xong; đơn sinh ra ở `paid` (phương thức `demo`).
- Đơn chỉ có ba trạng thái: `paid` → `shipping` (người bán chuyển) → `delivered` (người mua bấm "Đã nhận hàng").
- Giữ interface `PaymentProvider` với một cài đặt giả lập (`payment.Demo`), để sau này thêm cổng thật mà không sửa luồng đơn (QA-M2).
- **Ngoài phạm vi:** VNPay/MoMo, IPN, chi trả, hoàn tiền, hủy đơn, phí, tranh chấp, vận chuyển. Không có ô nhập thẻ, không lưu thông tin thanh toán.

## Hệ quả
- Bỏ được cả nhóm rủi ro pháp lý và kỹ thuật về tiền; luồng mua demo được trọn vẹn.
- Vẫn phải giữ tính nhất quán như thanh toán thật: idempotency key, giá lấy từ máy chủ, khóa tin, ghi log (QA-A3, QA-SE3).
- Diagram, Design System và các component checkout phải bỏ ô chọn VNPay/MoMo, màu `--vnpay`, `--momo`, trạng thái chờ thanh toán và hủy (A8). Báo cáo cuối kỳ phải nêu rõ giới hạn này (I3).

## Phương án đã cân nhắc
- **VNPay/MoMo sandbox:** demo được bước chuyển hướng thật, nhưng vẫn phải làm IPN, đối soát, và người xem dễ hiểu nhầm là đã xử lý tiền.
- **Thanh toán khi nhận hàng (COD):** cần luồng giao hàng và xác nhận thu tiền, kéo theo hủy đơn.
