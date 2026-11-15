# Kiểm thử khả dụng (H6, QA-U3): hướng dẫn và mẫu ghi chép

**Mục tiêu (QA-U3):** ít nhất 80% người dùng chưa từng dùng hoàn thành "đăng tin đầu tiên" trong tối đa 5 phút, trên điện thoại, không cần hướng dẫn.
**Việc này cần người thật; chưa chạy.** Tài liệu này để nhóm chạy được ngay.

## 1. Chuẩn bị
- 5 người (tối thiểu) chưa từng dùng MASM, nên có cả người hay bán đồ cũ lẫn người chưa từng bán; không phải thành viên nhóm. Nên 6 đến 8 để dự phòng.
- Môi trường staging: backend và AI Service chạy Docker (không dùng Supabase production), **Gemini thật** với khóa hạn mức thấp, R2 thật, dữ liệu demo (I1). Mỗi người một tài khoản người bán mới (hoặc tự đăng ký để đo luôn bước đăng ký).
- Điện thoại của chính người tham gia (Android hoặc iOS), dùng web (hoặc app Expo nếu đã build), mạng 4G thường.
- Mỗi người chụp sẵn một món đồ thật mang theo (hoặc dùng 3 ảnh mẫu của nhóm).
- Người điều hành ngồi cạnh, **không gợi ý**, chỉ ghi chép và bấm giờ. Quay màn hình nếu người tham gia đồng ý (ghi rõ trong phiếu đồng ý; không thu thập thông tin cá nhân ngoài tên gọi).

## 2. Nhiệm vụ đọc cho người tham gia
> "Bạn muốn bán món đồ này. Hãy đăng một tin bán trên MASM bằng điện thoại. Hãy nói to điều bạn nghĩ khi làm."
Kết thúc khi tin hiển thị công khai ("Đã đăng tin!"). Dừng ở 10 phút nếu chưa xong (tính là không hoàn thành).

Nhiệm vụ phụ (nếu còn thời gian, không tính vào QA-U3): (2) tìm một món đồ bằng từ khóa không dấu; (3) mua và đánh dấu đã nhận hàng; (4) sửa giá tin vừa đăng.

## 3. Đo
Mỗi người một dòng:

| Người | Đã bán đồ online trước đây (có/không) | Hoàn thành (có/không) | Thời gian (giây) | Số lần bấm sai hoặc quay lại | Cần người điều hành giúp (số lần) | Chỗ vướng (bước, câu nói) | SUS (0 đến 100) |
|---|---|---|---|---|---|---|---|
| P1 | | | | | | | |

- **Hoàn thành** chỉ tính khi không cần người điều hành giúp.
- **Đạt QA-U3** khi số người hoàn thành trong ≤ 300 giây chia tổng số người ≥ 0,8.
- Theo dõi riêng các điểm đã biết là rủi ro: (a) nút Đăng khóa cho tới khi tick xác nhận; (b) khi AI không có giá đề xuất (thiếu dữ liệu) nút Tiếp tục khóa mà không nói lý do (phát hiện ở H2); (c) màn chờ AI (tiến độ theo bước); (d) tải ảnh trên mạng chậm.

## 4. Phiếu SUS (System Usability Scale)
Mỗi câu chấm 1 (hoàn toàn không đồng ý) đến 5 (hoàn toàn đồng ý):
1. Tôi nghĩ tôi sẽ muốn dùng hệ thống này thường xuyên.
2. Tôi thấy hệ thống phức tạp không cần thiết.
3. Tôi thấy hệ thống dễ dùng.
4. Tôi nghĩ tôi cần người kỹ thuật hỗ trợ để dùng được hệ thống này.
5. Tôi thấy các chức năng được tích hợp tốt.
6. Tôi thấy hệ thống có quá nhiều chỗ thiếu nhất quán.
7. Tôi nghĩ hầu hết mọi người sẽ học cách dùng hệ thống này rất nhanh.
8. Tôi thấy hệ thống rất rườm rà khi dùng.
9. Tôi cảm thấy tự tin khi dùng hệ thống.
10. Tôi cần học nhiều thứ trước khi dùng được hệ thống này.

Điểm SUS = ((tổng điểm câu lẻ trừ 5) + (tổng 5 trừ điểm câu chẵn)) x 2,5. Mục tiêu tham khảo: trung bình ≥ 68.

## 5. Thêm câu hỏi mở (sau nhiệm vụ)
- Bạn có tin gợi ý giá của AI không? Vì sao? (kiểm tra thiết kế "AI chỉ đề xuất, màu amber")
- Có chỗ nào bạn không biết bấm gì tiếp theo không?
- Bạn có thấy cần sửa gợi ý của AI không, và sửa bằng cách nào?

## 6. Báo cáo
Ghi vào [TEST-RESULTS.md](TEST-RESULTS.md) mục H6: số người, tỉ lệ hoàn thành, thời gian trung bình và trung vị, SUS trung bình, 5 vấn đề nghiêm trọng nhất (kèm số người gặp), và việc sẽ sửa. Lỗi dùng GitHub Issues, nhãn `usability`.
