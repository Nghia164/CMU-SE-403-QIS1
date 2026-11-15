# 0001. Đăng tin không cần Admin duyệt trước

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-11-09
- **Liên quan:** UC-2 (drivers), US-2.6, US-5.2, UC.10, UC.21, QA-U3, BC-6

## Bối cảnh
Bản đầu thiết kế hàng đợi duyệt tin: tin mới ở `pending_review`, Admin duyệt rồi mới hiển thị. Nhóm chỉ có vài người, không thể trực duyệt tin liên tục; người bán phải chờ không biết bao lâu, đi ngược mục tiêu đăng tin trong 5 phút (QA-U3). Trong khi đó, chất lượng nội dung đã được bảo đảm một phần bởi bước người bán tự xác nhận nội dung AI gợi ý (BC-6).

## Quyết định
- Tin hiển thị ngay khi người bán tick xác nhận và bấm Đăng (`POST /listings` với `confirmed: true`).
- Trạng thái tin: `draft`, `active`, `hidden` (người bán ẩn), `removed` (bị gỡ), `sold`.
- Admin kiểm soát **sau khi đăng**: gỡ tin kèm lý do (có thông báo cho người bán) và khôi phục được. Báo cáo của người mua là đầu vào chính.
- `pending_review` và `rejected` chỉ còn trong dữ liệu cũ, không tạo mới.

## Hệ quả
- Người bán thấy tin của mình ngay; luồng đăng ngắn hơn.
- Nội dung xấu có thể hiển thị một khoảng thời gian trước khi bị gỡ. Giảm thiểu bằng: báo cáo vi phạm (chống gửi trùng), nhật ký quản trị chỉ-ghi-thêm, điều khoản quy định trách nhiệm người đăng.
- Backend đã bỏ hàng đợi duyệt (C1); Admin thay "duyệt tin" bằng "quản lý tin" (E3). Diagram và Design System phải bỏ khái niệm duyệt trước (A8).

## Phương án đã cân nhắc
- **Duyệt trước toàn bộ:** an toàn nhất nhưng tạo nút thắt và không có người trực.
- **AI kiểm duyệt tự động trước khi đăng:** tốn thêm lượt Gemini cho mọi tin, dễ chặn nhầm, vẫn cần người xem lại. Để dành làm agent mở rộng (QA-M3).
- **Chỉ duyệt trước tin bị gắn cờ:** cần cơ chế gắn cờ đủ tốt; chưa có dữ liệu để làm.
