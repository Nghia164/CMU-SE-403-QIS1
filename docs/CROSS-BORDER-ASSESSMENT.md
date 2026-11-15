# Hồ sơ đánh giá tác động chuyển dữ liệu cá nhân ra nước ngoài (bản nháp)

Việc A13. Tài liệu này **điền sẵn mọi thông tin kỹ thuật có thật của hệ thống** để khi cần nộp hồ sơ thì chỉ phải chuyển sang đúng mẫu của cơ quan có thẩm quyền và bổ sung phần pháp lý.

> **Chưa phải hồ sơ nộp được.** (1) Cấu trúc dưới đây là đề xuất theo nội dung thường có của loại hồ sơ này; khi nộp phải dùng **Mẫu số 09** do cơ quan ban hành (mẫu có mục khai thông tin bộ phận hoặc nhân sự bảo vệ dữ liệu cá nhân). (2) Chưa xác nhận dự án học tập, không thương mại có phải nộp hay không ([LEGAL-REVIEW.md](LEGAL-REVIEW.md) mục 5). (3) Các chỗ **[CẦN ĐIỀN]** là thông tin nhóm phải cung cấp.

## 1. Căn cứ (đã đối chiếu nguyên văn Nghị định 356/2025/NĐ-CP, Điều 17, 18, 20)

Nguồn đọc được nguyên văn: [luatvietnam.vn, nguyên văn Điều 1 đến 23](https://luatvietnam.vn/dan-su/nghi-dinh-356-2025-nd-cp-quy-dinh-chi-tiet-luat-bao-ve-du-lieu-ca-nhan-422896-d1.html). Các điều dưới đây **đã xác minh**; phần còn lại của nghị định chưa đọc được.

| Nội dung | Quy định đã xác minh |
|---|---|
| Ai phải lập | Điều 18 khoản 1: phải lập hồ sơ đánh giá tác động chuyển dữ liệu cá nhân xuyên biên giới. Bộ phận hoặc nhân sự bảo vệ dữ liệu cá nhân được giao việc lập hồ sơ (Điều 14) |
| **Thời hạn nộp** | Điều 18 khoản 4: nộp **trong 60 ngày kể từ ngày tiến hành chuyển** dữ liệu (tức tính từ khi bắt đầu chuyển, không phải trước khi chuyển) |
| Nộp cho ai, cách nộp | Cơ quan chuyên trách bảo vệ dữ liệu cá nhân; 01 bản chính, nộp trực tuyến, trực tiếp hoặc qua bưu chính. Nghị định không nêu tên cơ quan (một ghi chú của trang nguồn nói là Bộ Công an, **chưa xác minh**) |
| Mẫu | Mẫu số 09 (báo cáo đánh giá tác động), Mẫu số 01a hoặc 01b (thông báo gửi hồ sơ) |
| Xử lý | Cơ quan đánh giá và trả kết quả trong 15 ngày; hồ sơ thiếu thì yêu cầu hoàn thiện trong 30 ngày (Điều 18 khoản 5, 6) |
| Cập nhật | Định kỳ **6 tháng** kể từ lần nộp đầu; khi có thay đổi về tổ chức hoặc nhà cung cấp dịch vụ thì cập nhật **trong 10 ngày** (Điều 20); dùng Mẫu 03a hoặc 03b |
| Ngoại lệ không phải lập | Điều 17 khoản 3: báo chí, dữ liệu đã công khai, tình huống khẩn cấp, quản lý nhân sự xuyên biên giới, ký hợp đồng, vận chuyển, chuyển tiền, thị thực, học bổng. **Không có ngoại lệ cho dự án nhỏ hay học tập** trong phần đã đọc |

**Chưa xác minh:** có miễn trừ hoặc giảm nghĩa vụ cho doanh nghiệp nhỏ, khởi nghiệp, tổ chức phi thương mại, dự án học tập hay không (Điều 41 nghị định và Điều 38 Luật chưa đọc được nguyên văn; một bản tóm tắt nói doanh nghiệp nhỏ và khởi nghiệp được chọn không thực hiện một số nghĩa vụ trong 5 năm). Dự án học tập khác doanh nghiệp nên vẫn phải hỏi giảng viên.

## 2. Bên chuyển dữ liệu

| Mục | Nội dung |
|---|---|
| Tên | Nhóm thực hiện đồ án CMU-SE 403, nền tảng MASM (chợ đồ cũ có AI hỗ trợ) |
| Tư cách pháp lý | **[CẦN ĐIỀN]** nhóm sinh viên, chưa phải pháp nhân; hỏi giảng viên đứng tên đơn vị nào |
| Đầu mối liên hệ | **[CẦN ĐIỀN]** `<EMAIL_LIEN_HE_NHOM>` |

## 3. Các bên nhận và dữ liệu chuyển

Đối chiếu với cấu hình thật ở [DEPLOYMENT.md](DEPLOYMENT.md) và [SUPABASE.md](SUPABASE.md).

| Bên nhận | Dịch vụ | Dữ liệu cá nhân có thể có | Vị trí máy chủ | Mục đích |
|---|---|---|---|---|
| Google (Gemini API) | Nhận diện sản phẩm từ ảnh, soạn nội dung | Ảnh sản phẩm người bán tải lên (có thể vô tình chứa khuôn mặt, địa chỉ, biển số), gợi ý chữ do người bán nhập | Nhà cung cấp quyết định; **[CẦN ĐIỀN]** kiểm tra | Tạo gợi ý giá và nội dung |
| Supabase (Postgres) | Cơ sở dữ liệu chính | Toàn bộ dữ liệu tài khoản, hồ sơ, tin, đơn (kèm tên, SĐT, địa chỉ nhận hàng), tin nhắn, đánh giá | Singapore (theo SUPABASE.md); **[CẦN ĐIỀN]** xác nhận region thật của project | Vận hành nền tảng |
| Cloudflare R2 | Lưu ảnh | Ảnh sản phẩm, ảnh đại diện | **[CẦN ĐIỀN]** (vùng của bucket) | Lưu và phục vụ ảnh |
| Cloudflare (WAF, CDN) | Chống bot, chuyển tiếp truy cập | Địa chỉ IP, thiết bị, nội dung yêu cầu đi qua (kể cả bị mã hóa phía Cloudflare) | Mạng phân tán toàn cầu | Bảo mật, hiệu năng |
| Vercel | Phục vụ giao diện web và admin | Địa chỉ IP, thiết bị, log truy cập | Mạng phân tán toàn cầu | Phục vụ giao diện |
| Nhà cung cấp SMTP | Gửi email đặt lại mật khẩu | Địa chỉ email, nội dung thư (liên kết đặt lại) | **[CẦN ĐIỀN]** | Khôi phục tài khoản |
| Dự phòng (profile `ha`) | Postgres dự phòng trên máy chủ Docker | Bản sao toàn bộ cơ sở dữ liệu | **[CẦN ĐIỀN]** vị trí máy chủ Docker (G3) | Sao lưu, đọc dự phòng |

**Dữ liệu nhạy cảm:** hệ thống không chủ động thu thập dữ liệu nhạy cảm. Rủi ro chính là ảnh sản phẩm chứa thông tin cá nhân ngoài ý muốn (mục 6).

## 4. Căn cứ và sự đồng ý của chủ thể dữ liệu

- Người dùng đồng ý khi đăng ký; phiên bản và thời điểm đồng ý được lưu (`users.terms_version`, `terms_accepted_at`).
- [PRIVACY-POLICY.md](PRIVACY-POLICY.md) mục "Dịch vụ AI" và "Chia sẻ dữ liệu" nêu rõ ảnh được gửi tới Google Gemini và dữ liệu được lưu ở nước ngoài.
- **Còn thiếu:** màn đồng ý ở frontend (D3) và đồng ý riêng cho việc gửi ảnh tới bên thứ ba nếu luật yêu cầu hình thức đồng ý tách riêng (hỏi, mục 5 của LEGAL-REVIEW).

## 5. Biện pháp bảo vệ đã có

| Biện pháp | Chi tiết |
|---|---|
| Mã hóa khi truyền | TLS (Cloudflare, Supabase, Google, R2) |
| Kiểm soát truy cập | RBAC theo vai trò và quyền sở hữu; RLS bật ở mọi bảng, không tạo policy cho khóa công khai; AI Service **không có chuỗi kết nối CSDL**, chỉ qua Gateway với token dịch vụ và quyền tối thiểu (role `gateway`) |
| Giảm dữ liệu gửi đi | Gemini chỉ nhận ảnh và gợi ý chữ của job; không gửi email, tên, địa chỉ, lịch sử mua |
| Quản lý bí mật | Khóa trong biến môi trường, không có trong mã frontend ([DEPLOYMENT.md](DEPLOYMENT.md) mục 9) |
| Nhật ký | Nhật ký quản trị chỉ-ghi-thêm; nhật ký truy cập Gateway (`gateway_audit`) |
| Sao lưu | `infra/db/backup.sh`, bản sao dự phòng ([BACKUP.md](BACKUP.md)) |

**Cần quyết định và ghi vào hợp đồng:**

- **Gemini: dùng gói trả phí.** Điều khoản Gemini API (hiệu lực 23/03/2026, đọc ngày 2026-11-10) nói rõ với *Paid Services* "Google doesn't use your prompts" hoặc responses "to improve our products", còn với *Unpaid Services* thì khuyến cáo "Do not submit sensitive, confidential, or personal information". Ảnh của người dùng thật chỉ nên gửi qua gói trả phí. Hiện tại khóa dùng để chạy thử (miễn phí) **không nên dùng cho dữ liệu người dùng thật**.
- Các điều khoản xử lý dữ liệu (DPA) với Google, Supabase, Cloudflare, Vercel: **[CẦN ĐIỀN]** đã chấp nhận phiên bản nào, ngày nào.

## 6. Đánh giá rủi ro

| Rủi ro | Khả năng | Mức ảnh hưởng | Giảm thiểu | Còn lại |
|---|---|---|---|---|
| Ảnh chứa thông tin cá nhân (khuôn mặt, giấy tờ, địa chỉ) bị gửi tới Gemini | Trung bình | Trung bình | Nhắc người dùng trước khi tải ảnh (đã có ở PRIVACY); dùng gói trả phí không huấn luyện; thêm cảnh báo trên giao diện tải ảnh (D2) | Thấp nếu làm đủ |
| Lộ dữ liệu ở nhà cung cấp | Thấp | Cao | Chọn nhà cung cấp lớn có chứng nhận bảo mật; lưu tối thiểu; quy trình sự cố ([DATA-BREACH-RESPONSE.md](DATA-BREACH-RESPONSE.md)) | Trung bình |
| Dữ liệu bị yêu cầu cung cấp bởi cơ quan nước ngoài | Thấp | Trung bình | Chọn vùng gần Việt Nam; hạn chế dữ liệu nhạy cảm | Thấp |
| Không thực thi được quyền xóa, xuất dữ liệu | Cao hiện tại | Trung bình | Làm C28 trước khi công bố | Thấp sau C28 |
| Ảnh bị lưu quá hạn | Cao hiện tại | Thấp | Làm C29 | Thấp sau C29 |

## 7. Việc phải làm trước khi nộp

| # | Việc | Ai |
|---|---|---|
| 1 | Xác nhận với giảng viên có phải nộp không (điều 41 chưa xác minh). Nếu có: tải Mẫu 09 và 01a hoặc 01b, hỏi cơ quan nào tiếp nhận, và **nộp trong 60 ngày kể từ ngày bắt đầu chuyển dữ liệu** (tức từ lúc có người dùng thật gửi ảnh cho Gemini hoặc lưu dữ liệu ở Supabase). Chưa có người dùng thật thì chưa bắt đầu chuyển, nên chưa đến hạn | Nhóm |
| 2 | Điền các chỗ **[CẦN ĐIỀN]** | Nhóm |
| 3 | Chuyển Gemini sang gói trả phí, xác nhận không dùng dữ liệu để huấn luyện | Nhóm |
| 4 | Lưu bản sao các điều khoản xử lý dữ liệu đã chấp nhận | Nhóm |
| 5 | Chuyển nội dung sang đúng mẫu, nộp trước hoặc trong hạn luật định | Nhóm |
| 6 | Đặt lịch cập nhật hồ sơ mỗi 6 tháng và cập nhật trong 10 ngày khi đổi nhà cung cấp (Điều 20) | Nhóm |
