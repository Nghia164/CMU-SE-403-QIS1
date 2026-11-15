# 0005. Thêm hồ sơ, đánh giá, nhắn tin, yêu thích, thông báo, hạn mức AI, điều khoản

- **Trạng thái:** Chấp nhận
- **Ngày:** 2026-11-09
- **Liên quan:** US-2.10, US-5.7, E8, E9; UC.24 đến UC.30; QA-SE2; CN-6

## Bối cảnh
Bản đầu chỉ có luồng đăng, tìm, mua. Một chợ đồ cũ cần niềm tin giữa người lạ (hồ sơ, đánh giá), kênh hỏi trước khi mua (nhắn tin), và cách quay lại món đang cân nhắc (yêu thích). Gemini tính phí theo lượt gọi, nên cần giới hạn để một người dùng hoặc bot không làm cạn hạn mức chung. Thu thập dữ liệu cá nhân cần điều khoản và sự đồng ý có lưu vết (căn cứ hiện hành: Luật 91/2025/QH15 và Nghị định 356/2025/NĐ-CP, hiệu lực từ 01/01/2026, thay thế Nghị định 13/2023/NĐ-CP mà bản đầu của ADR này dẫn).

## Quyết định
- **Hồ sơ:** sửa tên, SĐT, địa chỉ, giới thiệu, ảnh đại diện; hồ sơ công khai không có email, SĐT, địa chỉ.
- **Đánh giá:** chỉ người mua có đơn hoàn tất, mỗi đơn một lần, 1 đến 5 sao; Admin ẩn được.
- **Nhắn tin:** một hội thoại cho mỗi cặp (tin, người mua); chỉ hai bên đọc được; tin mới đẩy qua thông báo SSE.
- **Yêu thích:** lưu theo tài khoản; tin đã bán hoặc gỡ vẫn giữ trong danh sách.
- **Thông báo:** dùng chung cơ chế hiện có cho các loại mới.
- **Hạn mức AI theo người dùng:** mặc định 10 lượt mỗi ngày, reset 00:00 giờ Việt Nam; trừ khi tạo job, hoàn lượt khi lỗi do hệ thống; Admin đặt mức mặc định và mức riêng.
- **Điều khoản:** lưu phiên bản và thời điểm đồng ý; đổi phiên bản thì buộc đồng ý lại.
- Các tính năng tương tác là **Should**: nếu thiếu thời gian, cắt theo thứ tự yêu thích, đánh giá, nhắn tin.

## Hệ quả
- Nhiều endpoint và bảng mới (migration 009 đến 015); mỗi endpoint phải kiểm tra quyền sở hữu (QA-SE2, H5).
- Ba giao diện (web, admin, mobile) đều phải làm thêm; dùng chung `frontend/api-client` để giảm công.
- Nội dung pháp lý mới là bản nháp, cần nhóm rà trước khi công bố (A10).

## Phương án đã cân nhắc
- **Chỉ hiện SĐT người bán để liên hệ ngoài nền tảng:** đơn giản nhưng trái mô hình chợ khép kín (BC-4) và lộ dữ liệu cá nhân.
- **Hạn mức AI toàn hệ thống thay vì theo người dùng:** một người có thể dùng hết phần của mọi người.
- **WebSocket cho nhắn tin:** hai chiều nhưng thêm hạ tầng; SSE đủ cho tần suất của chợ đồ cũ.
