# Quy trình xử lý sự cố lộ dữ liệu cá nhân

Việc A13. Dùng khi nghi ngờ hoặc xác nhận dữ liệu người dùng bị truy cập, thay đổi, mất hoặc tiết lộ trái phép. Quy trình theo hệ thống thật ([DEPLOYMENT.md](DEPLOYMENT.md), [BACKUP.md](BACKUP.md)); phần nghĩa vụ báo cáo với cơ quan nhà nước **chưa đối chiếu bản gốc** (mục 5).

## 1. Vai trò

| Vai trò | Việc | Người |
|---|---|---|
| Người điều phối sự cố | Quyết định mức độ, giao việc, ghi nhật ký sự cố, quyết định thông báo | **[CẦN ĐIỀN]** (một người, có người dự phòng) |
| Kỹ thuật | Cô lập, thu thập bằng chứng, khắc phục | **[CẦN ĐIỀN]** |
| Liên lạc | Soạn và gửi thông báo cho người dùng và cơ quan | **[CẦN ĐIỀN]** |
| Giảng viên hướng dẫn | Được báo ngay khi sự cố mức 2 trở lên | **[CẦN ĐIỀN]** |

Ai phát hiện đầu tiên báo ngay cho người điều phối, kể cả khi chưa chắc.

## 2. Phát hiện

Nguồn dấu hiệu: báo cáo của người dùng; đăng nhập lạ hoặc nhiều lần sai (`423 login_locked` tăng đột biến); lỗi 5xx hoặc lưu lượng tăng bất thường trên Grafana (G5); thông báo của Supabase, Cloudflare, Google; nhật ký quản trị có thao tác lạ; khóa bí mật xuất hiện trong git hoặc nơi công khai; máy chủ Docker có tiến trình lạ.

## 3. Phân loại

| Mức | Ví dụ | Hành động |
|---|---|---|
| 1 Thấp | Một tài khoản bị chiếm (mật khẩu yếu), không dấu hiệu lan rộng | Khóa tài khoản, đổi mật khẩu, thông báo chủ tài khoản |
| 2 Trung bình | Lộ một khóa bí mật chưa thấy bị lạm dụng; lỗi phân quyền cho xem dữ liệu người khác (IDOR) | Cô lập, đổi khóa, rà nhật ký, báo giảng viên, **cân nhắc thông báo** |
| 3 Cao | Cơ sở dữ liệu hoặc ảnh bị tải về hàng loạt; nhiều tài khoản bị lộ; khóa `service_role`/`DATABASE_URL` bị lạm dụng | Toàn bộ quy trình, **thông báo người dùng và cơ quan** |

## 4. Các bước (theo thứ tự)

### 4.1 Cô lập (trong vài giờ đầu)

| Việc | Cách làm |
|---|---|
| Đổi bí mật bị lộ | `JWT_SECRET` đổi thì **mọi người dùng bị đăng xuất** ([DEPLOYMENT.md](DEPLOYMENT.md) mục 6). Đổi `DATABASE_URL` (đổi mật khẩu ở Supabase), `AI_SERVICE_TOKEN`, `GATEWAY_SERVICES`, khóa R2, khóa Gemini, `GRAFANA_PASSWORD`, `ADMIN_PASSWORD` |
| Thu hồi phiên | Đổi `JWT_SECRET` (hết hiệu lực access token). Thu hồi refresh token: `update refresh_tokens set revoked_at = now() where revoked_at is null;` (trong Supabase SQL Editor) |
| Khóa tài khoản bị chiếm | Admin: `POST /api/v1/admin/users/{id}/lock` |
| Gỡ tin hoặc nội dung độc hại | Admin: `POST /api/v1/admin/listings/{id}/takedown` |
| Chặn kẻ tấn công | Quy tắc Cloudflare (chặn IP, bật chế độ "Under Attack"); tạm dừng dịch vụ bị khai thác: `docker compose stop backend` |
| Giữ nguyên hiện trường | **Không xóa log hay khởi động lại bừa bãi trước khi lưu bằng chứng** (mục 4.2) |

### 4.2 Thu thập bằng chứng

- `docker compose logs --no-color --since 72h > incident-<ngày>-<dịch vụ>.log` cho backend, ai-service, nginx, dbgateway.
- Nhật ký quản trị: `GET /api/v1/admin/audit-logs?limit=500` (chỉ-ghi-thêm, trigger chặn sửa xóa). Nhật ký Gateway: bảng `gateway_audit`.
- Nhật ký của Supabase, Cloudflare, Vercel (bảng điều khiển của từng dịch vụ).
- Ghi lại thời điểm, ai làm gì ở mục 7 (nhật ký sự cố). Sao chép bằng chứng sang nơi riêng, không sửa.

### 4.3 Đánh giá phạm vi

Trả lời được các câu: dữ liệu nào (bảng nào, loại nào: email, SĐT, địa chỉ, tin nhắn, ảnh); của bao nhiêu người; trong khoảng thời gian nào; kẻ tấn công có ghi hoặc xóa dữ liệu không; có lộ mật khẩu không (mật khẩu chỉ lưu dạng băm bcrypt nên rủi ro thấp hơn nhưng vẫn nên bắt đổi). Dùng nhật ký để xác định, không đoán.

### 4.4 Khắc phục

Vá lỗi gốc (sửa mã, cấu hình, đổi quyền), kiểm tra lại bằng test phân quyền (H5), triển khai ([DEPLOYMENT.md](DEPLOYMENT.md) mục 6), khôi phục dữ liệu nếu bị sửa hoặc xóa ([BACKUP.md](BACKUP.md)), theo dõi thêm ít nhất 7 ngày.

## 5. Thông báo

| Đối tượng | Khi nào | Nội dung |
|---|---|---|
| Giảng viên | Ngay khi mức 2 trở lên | Tóm tắt sự cố, phạm vi, hành động đã làm |
| Người dùng bị ảnh hưởng | Khi dữ liệu của họ bị lộ hoặc có nguy cơ gây hại; không chờ điều tra xong nếu có thể tự bảo vệ (đổi mật khẩu) | Mẫu mục 6 |
| Cơ quan chuyên trách bảo vệ dữ liệu cá nhân | Theo luật khi sự cố đủ điều kiện | Thông báo vi phạm theo mẫu của cơ quan (tóm tắt nhắc đến "Mẫu số 08"; **chưa đối chiếu bản gốc**) |

**Thời hạn thông báo cơ quan.** Nguyên văn Nghị định 356/2025/NĐ-CP Điều 8 khoản 3 (đã xác minh) đặt **72 giờ sau khi phát hiện** nhưng chỉ cho dữ liệu nhạy cảm trong tài chính, ngân hàng, tín dụng; người có trách nhiệm phải thông báo cho cơ quan chuyên trách và chủ thể dữ liệu. Quy định chung cho mọi loại vi phạm (Điều 28, 29 nghị định, Điều 23 Luật) chỉ có bản tóm tắt nói 72 giờ, **chưa xác minh nguyên văn**. **Quy ước của nhóm: coi 72 giờ là hạn cứng**, tính từ lúc người điều phối ghi nhận sự cố ở mục 7. Mẫu thông báo là Mẫu số 08 (nội dung gồm thời gian, địa điểm, hành vi, hậu quả, biện pháp xử lý và thông tin nhân sự bảo vệ dữ liệu).

Nếu quyết định không thông báo cơ quan, ghi rõ lý do và người quyết định vào nhật ký sự cố.

## 6. Mẫu thông báo cho người dùng

> **Tiêu đề: Thông báo về sự cố an toàn tài khoản MASM**
>
> Chào bạn,
>
> Ngày `<ngày>`, chúng tôi phát hiện `<mô tả ngắn, ví dụ: một người lạ đã truy cập trái phép vào cơ sở dữ liệu của nền tảng>`. Dữ liệu của bạn có thể bị ảnh hưởng gồm: `<liệt kê: email, tên, số điện thoại, địa chỉ nhận hàng, tin nhắn...>`. Mật khẩu của bạn được lưu dưới dạng băm, không phải văn bản gốc.
>
> Chúng tôi đã: `<các việc đã làm: khóa đường truy cập, đổi khóa bí mật, đăng xuất mọi thiết bị...>`.
>
> Bạn nên: đăng nhập lại và đổi mật khẩu; nếu dùng mật khẩu này ở nơi khác thì đổi cả ở đó; cảnh giác với tin nhắn hoặc cuộc gọi tự xưng là MASM yêu cầu thông tin; không bấm liên kết lạ.
>
> Liên hệ: `<EMAIL_LIEN_HE_NHOM>`. Chúng tôi xin lỗi vì sự bất tiện.

## 7. Nhật ký sự cố (mẫu)

| Thời điểm | Ai | Việc / quyết định | Bằng chứng (đường dẫn) |
|---|---|---|---|
| `<ngày giờ phát hiện>` | `<tên>` | Phát hiện: `<mô tả>` | |
| | | Phân loại mức `<1/2/3>` | |
| | | Đã cô lập: `<việc>` | |
| | | Quyết định thông báo: `<có/không, lý do>` | |
| | | Đã thông báo: `<đối tượng, giờ>` | |
| | | Khắc phục xong | |

## 8. Sau sự cố (trong 14 ngày)

Họp rút kinh nghiệm (nguyên nhân gốc, điều gì đã hoạt động, điều gì không); sửa quy trình này nếu cần; thêm test chặn tái diễn; cập nhật [TEST-PLAN.md](TEST-PLAN.md) và các tài liệu liên quan; lưu hồ sơ sự cố ít nhất cho đến hết đồ án.

## 9. Diễn tập

Chưa từng diễn tập. Trước khi công bố, nhóm diễn tập một tình huống giả định (ví dụ "khóa `DATABASE_URL` lộ trên GitHub"): bấm giờ từ lúc phát hiện đến lúc cô lập xong, và thử thật các lệnh ở mục 4.1 trên môi trường thử.
