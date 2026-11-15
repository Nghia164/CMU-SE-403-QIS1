# Nguồn giá tham khảo: lựa chọn và kiểm tra điều khoản

Việc B13, ràng buộc BC-7 ([ARCHITECTURAL-DRIVERS.md](ARCHITECTURAL-DRIVERS.md)). Tài liệu này quyết định **AI lấy giá tham khảo từ đâu**, và vì sao không lấy từ chỗ khác.

> **Không phải tư vấn pháp lý.** Mình đọc điều khoản công khai của từng nguồn ngày **2026-11-10** và ghi lại đúng nội dung đọc được. Điều khoản đổi theo thời gian; trước khi thêm bất kỳ nguồn ngoài nào phải đọc lại bản mới nhất. Những chỗ đánh dấu **chưa xác minh** nghĩa là không đọc được văn bản gốc, không được coi là "được phép".

## 1. Quy tắc

1. **Ưu tiên theo thứ tự:** dữ liệu của chính nền tảng → khảo sát thủ công của nhóm → API chính thức → nguồn có văn bản cho phép.
2. **Không cào trang web (scraping).** Không có "loại truy cập" nào như vậy trong mã: `PriceResearchAgent` chỉ đăng ký nguồn khai báo `access` thuộc `own_data`, `manual_survey`, `official_api`, `written_permission` (xem `Ai-service/app/agents.py`, `SOURCE_ACCESS`). Nguồn thiếu khai báo bị từ chối khi khởi động.
3. Nguồn ngoài (`official_api`, `written_permission`) **bắt buộc có giới hạn tần suất** (`min_interval` lớn hơn 0), do mã ép giãn cách giữa các lần gọi.
4. Mỗi nguồn phải dẫn chiếu (`terms_ref`) tới mục của tài liệu này nêu căn cứ.
5. Không lưu dữ liệu cá nhân của người bán trên nguồn ngoài (tên, số điện thoại, đường dẫn trang cá nhân). Chỉ giữ giá, tình trạng, tiêu đề chung.
6. Nguồn lỗi hoặc không truy cập được thì bỏ qua và báo `source_unavailable`, không bịa số (QA-A2).

## 2. Quyết định

| # | Nguồn | Loại truy cập | Trạng thái |
|---|---|---|---|
| 1 | [Tin trong MASM qua Gateway](#1-tin-trong-masm) | `own_data` | **Đang dùng**, nguồn chính |
| 2 | [Bảng khảo sát của nhóm](#2-bảng-khảo-sát-của-nhóm) | `manual_survey` | **Đang dùng**, bổ sung (số liệu hiện tại là số khởi tạo, cần khảo sát thật) |
| 3 | Chợ Tốt | Chưa có | **Không tích hợp tự động.** Xin phép bằng văn bản nếu muốn (mục 4) |
| 4 | Shopee | | **Loại**: điều khoản cấm công cụ tự động |
| 5 | Facebook Marketplace | | **Loại**: điều khoản cấm thu thập tự động nếu chưa có văn bản cho phép |
| 6 | Gemini kèm Google Search (grounding) | `official_api` | **Không dùng làm nguồn số liệu giá**: điều khoản không cho phân tích kết quả |
| 7 | eBay Browse API | `official_api` | **Không dùng**: không đọc được điều khoản; thị trường ngoài Việt Nam |
| 8 | Bộ dữ liệu công khai (Kaggle, Hugging Face) | | **Chưa khảo sát**; chỉ dùng nếu giấy phép cho phép |

Hệ quả: giá đề xuất chỉ dựa trên (1) và (2). Khi nền tảng còn ít tin, độ tin cậy sẽ thấp và AI cảnh báo `few_samples` hoặc không đề xuất giá (đúng thiết kế, không bịa số). Cần nạp dữ liệu demo thực tế (việc I1) và khảo sát thật cho (2).

## 3. Chi tiết từng nguồn

### 1. Tin trong MASM
Thống kê giá các tin `active` và `sold` trong 180 ngày qua danh mục và từ khóa (`GET /v1/price-stats` của Gateway). Dữ liệu do chính người dùng nền tảng đăng, thuộc phạm vi [Điều khoản sử dụng](TERMS-OF-SERVICE.md) mục 7 (người dùng cho phép dùng nội dung để vận hành dịch vụ). Không có bên thứ ba. Đây là nguồn tốt nhất vì ngày càng đúng với chính thị trường của nền tảng và tự cập nhật.

Giới hạn: chỉ có giá **niêm yết**, không phải giá **bán thực**. Giá bán thực (đơn `paid`) là tín hiệu tốt hơn; B14 dùng nó để đánh giá, và có thể đưa vào thống kê sau này.

### 2. Bảng khảo sát của nhóm
File `Ai-service/data/reference_prices.csv`, nạp bởi `CsvReferenceSource`.

- **Cột:** `category`, `keywords`, `condition`, `price` (bắt buộc); `source` (ví dụ "Khảo sát nhóm: cửa hàng A, 10/2026") và `collected_on` (YYYY-MM-DD) (nên có). Dòng có `collected_on` cũ hơn 365 ngày bị bỏ qua; dòng ngày sai định dạng bị bỏ qua.
- **Cách khảo sát:** nhóm tự xem giá công khai (tin đăng, cửa hàng đồ cũ) **bằng tay**, ghi lại giá điển hình theo mặt hàng và tình trạng, tối thiểu 3 mẫu mỗi mặt hàng rồi lấy giá điển hình. Không sao chép nguyên văn tin, ảnh, tên người bán. Không dùng công cụ tự động.
- **Hiện trạng:** 26 dòng ban đầu **chưa có `source` và `collected_on`**, nên chưa kiểm chứng được nguồn và độ mới. Khi tải, AI Service ghi log cảnh báo. **Việc của nhóm:** khảo sát lại, điền hai cột này (hoặc xóa dòng không chứng minh được nguồn).

### 3. Chợ Tốt (không tích hợp tự động)
Đã đọc (2026-11-10):
- `robots.txt`: nhóm `User-agent: *` có `Allow: /` và `Content-Signal: search=yes, ai-input=yes, ai-train=no`; chặn các đường dẫn có `price=`, `page=`, `sort=`, `q=`, `/user/`, `/feed`; chặn riêng nhiều bot huấn luyện AI (GPTBot, Google-Extended, CCBot, ClaudeBot, Bytespider...). Không có `Crawl-delay`.
- **Không tìm được văn bản Thỏa thuận sử dụng hay Quy chế hoạt động** (trang `quy-che-hoat-dong` trả 404; trang chủ và trang trợ giúp đọc được không có liên kết điều khoản). **Chưa xác minh** điều khoản về truy cập tự động.
- Không tìm thấy API công khai có tài liệu cho bên thứ ba. Các lời gọi mà trang web dùng nội bộ không phải API được phép dùng.

Kết luận: `robots.txt` cho phép đọc nhiều trang nhưng **không thay thế điều khoản sử dụng**, và các tham số tìm kiếm theo giá bị chặn đúng thứ ta cần. Vì chưa có văn bản điều khoản và không có API chính thức, **không tích hợp tự động**. Cách hợp lệ: khảo sát tay vào mục 3.2, hoặc xin phép bằng văn bản (mục 4). Nếu được cấp phép, đăng ký với `access="written_permission"` kèm `terms_ref` dẫn tới văn bản.

### 4. Shopee (loại)
Điều khoản dịch vụ (help.shopee.vn, mục 3.1), nguyên văn: người dùng "sẽ không sử dụng bất kỳ robot, chương trình do thám (spider) hay bất kỳ thiết bị tự động" khi chưa có "sự đồng ý trước bằng văn bản của Shopee"; không được "nhân bản hoặc chỉnh sửa bất kỳ phần nào hoặc toàn bộ nội dung của Trang Shopee". Quy chế hoạt động mục VI cấm dùng "chương trình, công cụ" can thiệp vào hệ thống. `robots.txt` chỉ chặn một số đường dẫn, nhưng **điều khoản cấm rõ ràng** nên robots.txt không cứu được. (Hai văn bản đọc được khoảng nửa đầu; các điều còn lại **chưa xác minh**.) Shopee Open Platform dành cho đối tác bán hàng, chưa xác minh có cho phép lấy giá thị trường.

### 5. Facebook Marketplace (loại)
Điều khoản thu thập dữ liệu tự động của Meta (hiệu lực 07/10/2024): "You will not engage in Automated Data Collection without first obtaining Meta's express written permission"; chỉ chấp nhận điều khoản thì chưa đủ làm văn bản cho phép; dữ liệu thu thập chỉ dùng cho kết quả của công cụ tìm kiếm của chính bên được cấp phép, "all other Uses are prohibited". Không có API công khai cho Marketplace. Một phán quyết tòa năm 2024 (Meta kiện Bright Data) thu hẹp phạm vi áp dụng điều khoản với người **chưa đăng nhập**, nhưng không nói thu thập tự động nói chung là hợp lệ; dự án không dựa vào đó.

### 6. Gemini kèm Google Search (không dùng làm nguồn số liệu)
Có API chính thức (Gemini API, tính phí riêng), nhưng điều khoản Gemini API (hiệu lực 23/03/2026) mục "Grounding with Google Search" đặt các hạn chế phù hợp với việc **hiển thị** nguồn chứ không phải trích số liệu: chỉ dùng trong ứng dụng do bạn sở hữu và vận hành, chỉ hiển thị kết quả kèm Search Suggestions, và cấm "cache, frame, syndicate, resell, analyze, train on, or otherwise learn from Grounded Results". Tính thống kê giá từ kết quả grounding là **phân tích**. Giá theo trang tài liệu: 14 USD cho 1.000 yêu cầu tìm kiếm sau 5.000 yêu cầu miễn phí mỗi tháng (mô hình Gemini 3 trở lên), nên cũng tốn kém. **Không dùng** cho mục đích này.

### 7. eBay Browse API
Có API chính thức nhưng đây là thị trường quốc tế (giá USD, vận chuyển xuyên biên giới), ít liên quan đến đồ cũ trong nước. Trang điều khoản và tài liệu **không đọc được** (lỗi DNS và 403) nên **chưa xác minh** điều khoản và việc có trả giá đã bán hay không. Không dùng.

### 8. Bộ dữ liệu công khai
Chưa khảo sát. Nếu có bộ dữ liệu giá đồ cũ Việt Nam công khai, chỉ dùng khi giấy phép cho phép dùng thương mại hoặc dùng cho nghiên cứu phù hợp, ghi nguồn và giữ phiên bản, và nạp như một nguồn `manual_survey` (đã chuẩn hóa vào CSV) kèm `source`.

## 4. Thư xin phép (mẫu, nếu muốn dùng dữ liệu Chợ Tốt)

> Kính gửi bộ phận quan hệ đối tác của Chợ Tốt,
>
> Nhóm sinh viên đồ án môn CMU-SE 403 đang xây dựng nền tảng chợ đồ cũ có AI gợi ý giá. Chúng tôi muốn tham khảo giá niêm yết công khai theo danh mục và từ khóa (không lấy thông tin người bán, không lưu ảnh) để làm căn cứ gợi ý giá cho người bán, với tần suất thấp (không quá một yêu cầu mỗi vài giây).
>
> Chúng tôi xin được biết: (1) có API chính thức hoặc kênh dữ liệu dành cho đối tác không; (2) điều kiện sử dụng và giới hạn tần suất; (3) có cho phép chúng tôi lưu giá tổng hợp (không lưu tin gốc) để tính giá trung vị không. Chúng tôi chỉ bắt đầu sau khi có văn bản chấp thuận.
>
> Trân trọng, `<tên nhóm>`, `<EMAIL_LIEN_HE_NHOM>`

Lưu văn bản trả lời vào `docs/permissions/` (nếu có) và dẫn trong `terms_ref`.

## 5. Quy trình thêm một nguồn mới

1. Tìm **API chính thức** trước. Có thì đọc điều khoản API.
2. Không có API: tìm điều khoản sử dụng và `robots.txt` của nguồn. Điều khoản cấm truy cập tự động hoặc không đọc được thì **dừng**, chuyển sang xin phép bằng văn bản.
3. Ghi vào mục 3 của tài liệu này: URL điều khoản, ngày đọc, trích nguyên văn các câu về truy cập tự động, dữ liệu được lưu và cách dùng.
4. Cài `PriceSourceAdapter` với `access`, `terms_ref` (dẫn tới mục vừa viết), `min_interval` lớn hơn 0, xử lý lỗi bằng cách trả danh sách rỗng hoặc ném lỗi (agent bỏ qua nguồn lỗi).
5. Viết test (tham khảo `tests/test_sources.py`): nguồn lỗi không làm hỏng gợi ý, tuân thủ giới hạn tần suất, không lưu dữ liệu cá nhân.
6. Cập nhật bảng quyết định ở mục 2 và PRIVACY-POLICY nếu nguồn có xử lý dữ liệu cá nhân.
7. Đăng ký nguồn trong `orchestrator.build_orchestrator`. Có người trong nhóm rà soát trước khi bật ở môi trường thật.

## 6. Việc còn lại

| Việc | Ai |
|---|---|
| Khảo sát thật và điền `source`, `collected_on` cho 26 dòng giá hiện có (hoặc thay bằng số liệu khảo sát mới) | Nhóm |
| Quyết định có gửi thư xin phép Chợ Tốt không (mục 4) | Nhóm |
| Điều tra bộ dữ liệu công khai (mục 3.8) | Nhóm |
| Dùng giá bán thực (đơn `paid`) trong thống kê giá của Gateway | B14 và backend |
