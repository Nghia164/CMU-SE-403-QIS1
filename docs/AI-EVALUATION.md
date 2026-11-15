# Đánh giá chất lượng gợi ý giá của AI

Việc B14. Trả lời câu hỏi: **giá AI đề xuất có sát giá thực tế không, và người bán có tin nó không?** Mục tiêu sản phẩm liên quan: BG-2, BG-3, QA-U1.

## 1. Phạm vi: đo gì, không đo gì

| Đo được bây giờ | Chưa đo |
|---|---|
| Độ chính xác của **giá** (giá bán nhanh, giá tối ưu) so với giá bán thực | Độ đúng của **nhận diện** sản phẩm (danh mục, thương hiệu, tình trạng) từ ảnh: cần bộ ảnh có nhãn và Gemini thật |
| Mức người bán giữ giá AI đề xuất | Chất lượng **nội dung** (tiêu đề, mô tả): cần đánh giá bởi người |
| Độ tin cậy có phản ánh đúng không (hiệu chỉnh) | Tốc độ bán nhanh hơn nhờ giá AI: cần giá bán thực qua thời gian và có thương lượng |

## 2. Hai nguồn dữ liệu

### 2.1 Dữ liệu thật từ Backend (nguồn chính)
`GET /api/v1/admin/ai-quality` (Admin) ghép ba thứ trong CSDL: tin nào dùng gợi ý AI nào (nhật ký `listing.ai_job`), giá AI đề xuất lúc đó (`ai_jobs.result`: `price_quick`, `price_optimal`, `confidence`) và giá bán thực (số tiền của đơn đã thanh toán). Trả về tóm tắt; thêm `?format=csv` để xuất từng ca cho bộ công cụ Python.

### 2.2 Bộ ca replay (so sánh phiên bản thuật toán)
`Ai-service/evaluation/data/replay_cases.csv`: chạy lại logic định giá **hiện tại** trên bảng giá tham khảo, không cần Gemini hay ảnh, để so sánh trước và sau khi sửa công thức giá. Bộ ca hiện có (26 ca) **được tạo từ chính bảng giá tham khảo** (leave-one-out: mỗi ca bị bỏ khỏi dữ liệu khi chấm), nên nó **không phải giá bán thực**. Nó chỉ cho biết phương pháp có nhất quán với bảng tham khảo không và AI phủ được bao nhiêu mặt hàng.

## 3. Định nghĩa chỉ số

Sai số có dấu của một ca = (giá AI − giá thực) / giá thực. Dương nghĩa là AI đề xuất cao hơn thực tế. Backend và bộ công cụ Python dùng cùng định nghĩa.

| Chỉ số | Ý nghĩa | Mục tiêu đề xuất |
|---|---|---|
| Độ phủ | Tỉ lệ ca AI **có đề xuất giá** (không phải "chưa đủ dữ liệu") | ≥ 60% |
| MdAPE | Trung vị sai số tuyệt đối theo phần trăm của giá tối ưu | ≤ 15% |
| MAPE | Trung bình sai số tuyệt đối theo phần trăm (nhạy với ca lệch lớn) | theo dõi |
| Thiên lệch | Trung bình sai số có dấu; xa 0 nghĩa là AI hệ thống cao hoặc thấp | gần 0 |
| Trong ±10%, ±20% | Tỉ lệ ca có sai số không quá 10% hoặc 20% | ±20% ≥ 70% |
| Giá bán trong khoảng | Giá bán thực nằm giữa giá nhanh và giá tối ưu | theo dõi |
| Mức chấp nhận | Sai lệch giữa giá người bán niêm yết và giá tối ưu AI; và tỉ lệ trong ±5% | theo dõi |
| Hiệu chỉnh | MdAPE theo nhóm độ tin cậy (dưới 50, 50 đến 69, 70 trở lên) | nhóm cao phải có MdAPE thấp hơn nhóm thấp |

Các mục tiêu là **đề xuất của người viết**, chưa được nhóm duyệt; chỉ kết luận đạt hay chưa đạt khi có **ít nhất 20 ca có giá bán thực**, ít hơn thì kết luận là "chưa đủ mẫu".

## 4. Cách chạy

```sh
# Dữ liệu thật: tải CSV từ Backend bằng tài khoản Admin, rồi chấm
curl -s -H "Authorization: Bearer <token-admin>" "https://<api>/api/v1/admin/ai-quality?format=csv" > ai-quality.csv
cd Ai-service
python -m evaluation.run recorded ai-quality.csv --out reports/ --check

# Replay: so sánh thuật toán trên bảng giá tham khảo
python -m evaluation.make_cases data/reference_prices.csv evaluation/data/replay_cases.csv   # tạo lại bộ ca nếu bảng đổi
python -m evaluation.run replay evaluation/data/replay_cases.csv --reference data/reference_prices.csv
```
`--check` làm lệnh thoát mã 1 khi **chưa đạt** mục tiêu (dùng được trong CI); "chưa đủ mẫu" không làm thất bại. Báo cáo ghi ra `report.md` và `report.json`.

## 5. Kết quả hiện có

| Lần chạy | Kết quả |
|---|---|
| Replay trên bảng tham khảo hiện tại (2026-11-10) | **Độ phủ 7,7% (2 trên 26 ca).** Khi bỏ chính dòng giá của ca đang xét, hầu hết mặt hàng không còn mẫu nào để so, nên AI không đề xuất giá. Hai ca còn lại sai số 2,8%, nhưng quá ít để kết luận |
| Dữ liệu thật | **Chưa có**: chưa có tin đăng và đơn thật |

**Kết luận thực tế:** vấn đề lớn nhất hiện tại không phải độ chính xác mà là **độ phủ**. Bảng giá tham khảo quá thưa (26 dòng, mỗi mặt hàng 1 đến 2 dòng) và chưa có dữ liệu trong nền tảng. Cần nạp dữ liệu demo thực tế (I1) và khảo sát thật ([PRICE-SOURCES.md](PRICE-SOURCES.md) mục 3.2) trước khi đo lại.

## 6. Hạn chế cần hiểu khi đọc số liệu

1. **Thanh toán giả lập, không có thương lượng.** Giá bán thực của đơn bằng giá người bán niêm yết lúc mua. Nên "độ chính xác so với giá bán" gần như bằng "độ gần với giá người bán chọn". Đây là tín hiệu **yếu** về giá thị trường; đừng kết luận AI "đúng" chỉ vì người bán nghe theo.
2. **Chỉ đo tin đã bán.** Tin không bán được (có thể vì giá quá cao) bị loại, dẫn tới thiên lệch sống sót.
3. **Mẫu nhỏ** trong bản demo; MdAPE trên vài ca không có ý nghĩa thống kê.
4. **Người bán sửa giá sau khi đăng** nên giá niêm yết cuối khác giá lúc đăng; Backend chưa lưu giá lúc đăng (chỉ có nhật ký thay đổi dạng chữ).
5. **Mốc so sánh:** báo cáo có cột "giá người bán niêm yết so với giá bán" để biết AI có đáng tin hơn người bán hay không trên cùng ca.

## 7. Cải tiến nên làm khi có dữ liệu

| Việc | Lý do |
|---|---|
| Lưu giá đề xuất AI và giá lúc đăng ở bảng riêng khi đăng tin | Bỏ ràng buộc số 4 |
| Đưa giá bán thực (đơn `paid`) vào thống kê giá của Gateway | Giá bán thực là tín hiệu tốt hơn giá niêm yết |
| Nếu có thương lượng giá hoặc đánh giá thật từ người dùng | Làm số liệu ở mục 6.1 có nghĩa |
| Chấm nhận diện bằng bộ ảnh có nhãn | Mở rộng phạm vi ở mục 1 |
| Chỉnh `WEAR_FACTOR` và công thức `confidence` theo báo cáo hiệu chỉnh và theo danh mục | Hiện là hệ số khởi tạo chưa được kiểm chứng bằng dữ liệu |
