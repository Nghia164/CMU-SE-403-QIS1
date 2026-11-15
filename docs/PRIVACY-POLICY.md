# Chính sách quyền riêng tư

**Phiên bản:** 0.1 (bản nháp, đã rà kỹ thuật ngày 2026-11-10, chờ nhóm và người có chuyên môn pháp lý duyệt) · **Có hiệu lực từ:** chưa áp dụng
**Nền tảng:** MASM, chợ đồ cũ có AI hỗ trợ (đồ án môn CMU-SE 403)

> Đây là bản nháp phục vụ đồ án, chưa phải tư vấn pháp lý. Căn cứ cần đối chiếu: Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và Nghị định 356/2025/NĐ-CP, cùng có hiệu lực từ 01/01/2026 (Nghị định này thay thế Nghị định 13/2023/NĐ-CP). Xem [LEGAL-REVIEW.md](LEGAL-REVIEW.md) về những gì đã kiểm tra, những gì còn thiếu và những điểm cần người có chuyên môn xác nhận trước khi công bố (BC-7).

## Về nền tảng này

MASM là sản phẩm của đồ án môn CMU-SE 403 do một nhóm sinh viên thực hiện, **không phải dịch vụ thương mại**. Nhóm thực hiện vận hành nền tảng và quyết định mục đích, cách thức xử lý dữ liệu cá nhân trên đó. Dữ liệu có thể bị xóa khi đồ án kết thúc.

## 1. Dữ liệu chúng tôi thu thập

| Nhóm dữ liệu | Ví dụ | Mục đích |
|---|---|---|
| Tài khoản | Email, mật khẩu (chỉ lưu dạng băm), vai trò, trạng thái | Đăng nhập, phân quyền, an toàn tài khoản |
| Hồ sơ | Tên hiển thị, ảnh đại diện, giới thiệu, số điện thoại, khu vực hoặc địa chỉ nhận hàng | Hiển thị hồ sơ, giao nhận hàng |
| Nội dung đăng bán | Ảnh sản phẩm, giá, tiêu đề, mô tả, lịch sử gợi ý và bản bạn đã sửa | Vận hành chợ, xem lại lịch sử, cải thiện chất lượng gợi ý |
| Giao dịch | Giỏ hàng, đơn hàng (kèm tên, số điện thoại, địa chỉ nhận hàng bạn nhập khi thanh toán), trạng thái đơn, đánh giá, yêu thích | Vận hành mua bán |
| Gợi ý AI | Bản nháp đang soạn, kết quả gợi ý, số lượt dùng AI mỗi ngày | Cho bạn tiếp tục công việc, giới hạn lượt dùng, đo chất lượng gợi ý |
| Thông báo | Nội dung thông báo gửi cho bạn (đơn, tin nhắn, đánh giá, tin bị gỡ) | Cho bạn biết diễn biến mới |
| Tin nhắn | Nội dung tin nhắn giữa người mua và người bán | Trao đổi về sản phẩm, xử lý báo cáo vi phạm |
| Kỹ thuật | Địa chỉ IP, thiết bị, nhật ký truy cập, mã truy vết (`request_id`) | Bảo mật, chống bot, tìm lỗi |
| Nhật ký quản trị | Mã người thao tác, hành động, đối tượng, thời điểm (chỉ ghi thêm, không sửa hay xóa) | Truy trách nhiệm khi Admin gỡ tin, khóa tài khoản |
| Đồng ý điều khoản | Phiên bản và thời điểm đồng ý | Chứng minh sự đồng ý |

Chúng tôi **không** lưu số thẻ hay thông tin tài chính (thanh toán là giả lập), không thu thập dữ liệu cá nhân từ các nguồn giá bên ngoài, và không dùng cookie quảng cáo. Ứng dụng lưu mã đăng nhập trong bộ nhớ của trình duyệt hoặc thiết bị để giữ phiên của bạn.

## 2. Cách chúng tôi dùng dữ liệu

- Cung cấp và vận hành nền tảng: đăng ký, đăng bán, tìm kiếm, mua, nhắn tin, thông báo.
- Tạo gợi ý bằng AI (mục 3).
- Bảo mật: chống bot và spam, khóa tạm khi đăng nhập sai nhiều lần, ghi nhật ký thao tác quản trị, xử lý báo cáo vi phạm.
- Quan sát hệ thống: số liệu và nhật ký kỹ thuật, không dùng để quảng cáo.

### Cơ sở xử lý và sự đồng ý

Chúng tôi xử lý dữ liệu của bạn dựa trên sự đồng ý của bạn khi đăng ký (tick xác nhận đã đọc Điều khoản và Chính sách này). Hệ thống lưu **phiên bản** và **thời điểm** bạn đồng ý để chứng minh khi cần. Khi chính sách đổi, bạn cần đồng ý lại ở lần đăng nhập kế tiếp. Bạn có thể rút lại sự đồng ý bất kỳ lúc nào bằng cách liên hệ chúng tôi (mục 9); việc rút lại không ảnh hưởng đến xử lý đã thực hiện trước đó, nhưng chúng tôi sẽ không thể tiếp tục cung cấp các chức năng cần dữ liệu đó (thường là đóng tài khoản).

## 3. Dịch vụ AI

Khi bạn bấm "Nhờ AI gợi ý", **ảnh bạn tải lên và các thông tin sản phẩm liên quan được gửi tới dịch vụ AI của bên thứ ba (Google Gemini)** để nhận diện sản phẩm và soạn nội dung. Vui lòng không chụp hoặc tải ảnh có thông tin cá nhân nhạy cảm (giấy tờ, khuôn mặt người khác, địa chỉ). Trước khi dùng, chúng tôi tự động xóa siêu dữ liệu của ảnh JPEG và PNG (ví dụ vị trí chụp); ảnh WebP chỉ được kiểm tra, siêu dữ liệu không bị xóa. AI Service của chúng tôi không truy cập cơ sở dữ liệu trực tiếp mà chỉ qua cổng truy cập dữ liệu có kiểm soát. Kết quả AI chỉ là đề xuất; bạn quyết định nội dung cuối cùng.

## 4. Chia sẻ dữ liệu

- **Công khai:** tin đăng, tên hiển thị, ảnh đại diện, điểm và nội dung đánh giá, số liệu hồ sơ người bán. Email, số điện thoại và địa chỉ **không** hiển thị công khai.
- **Giữa người mua và người bán:** tin nhắn của hội thoại; thông tin cần thiết cho đơn hàng.
- **Nhà cung cấp dịch vụ:** lưu trữ cơ sở dữ liệu (Supabase), lưu trữ ảnh và CDN (Cloudflare R2), bảo vệ truy cập (Cloudflare), AI (Google Gemini), gửi email (máy chủ SMTP), phục vụ giao diện web (Vercel). Họ chỉ nhận dữ liệu cần thiết để cung cấp dịch vụ.
- **Chuyển dữ liệu ra ngoài lãnh thổ Việt Nam:** các nhà cung cấp trên đặt máy chủ ở nước ngoài (cơ sở dữ liệu dự kiến đặt tại Singapore; Google, Cloudflare, Vercel phân tán nhiều nơi). Việc gửi ảnh tới Gemini, lưu dữ liệu ở Supabase và R2 là chuyển dữ liệu cá nhân ra nước ngoài. Chúng tôi chỉ gửi phần dữ liệu cần thiết và thực hiện các thủ tục đánh giá, thông báo theo quy định trước khi công bố nền tảng.
- Chúng tôi không bán dữ liệu cá nhân. Chúng tôi có thể cung cấp dữ liệu khi cơ quan nhà nước có thẩm quyền yêu cầu theo quy định pháp luật.

## 5. Lưu trữ và bảo mật

- Mật khẩu được băm; truyền tải qua TLS; khóa và bí mật không nằm trong mã frontend.
- Dữ liệu được sao lưu sang cơ sở dữ liệu dự phòng để khôi phục khi có sự cố.
- Phân quyền theo vai trò và quyền sở hữu: bạn chỉ xem và sửa được dữ liệu của mình.
- Sự cố lộ dữ liệu: nếu xảy ra, chúng tôi sẽ thông báo cho bạn và cơ quan có thẩm quyền theo quy định pháp luật.

### Thời gian lưu

| Dữ liệu | Thời gian lưu | Khi hết hạn |
|---|---|---|
| Tài khoản, hồ sơ, tin đăng, đơn, đánh giá, tin nhắn, yêu thích | Trong thời gian tài khoản còn hoạt động | Khi bạn yêu cầu xóa tài khoản, chúng tôi xóa hoặc ẩn danh trong vòng 30 ngày. Đơn và đánh giá có thể được giữ ở dạng ẩn danh để bảo toàn lịch sử giao dịch của người còn lại |
| Bản nháp chưa đăng | 30 ngày kể từ lần sửa cuối | Xóa |
| Kết quả gợi ý AI và lịch sử gợi ý | 180 ngày | Xóa |
| Token đặt lại mật khẩu | Hết hạn sau 30 phút; dọn sau 7 ngày | Xóa |
| Nhật ký kỹ thuật (truy cập, lỗi) | Tối đa 90 ngày | Xóa |
| Nhật ký quản trị | Không xóa (chỉ chứa mã người dùng, không chứa nội dung cá nhân) | |
| Bản sao lưu cơ sở dữ liệu | 7 bản gần nhất | Ghi đè |

Ảnh bạn gửi tới Gemini được xử lý theo điều khoản của Google; chúng tôi không lưu thêm bản sao nào ngoài ảnh trong kho lưu trữ của bạn.

## 6. Quyền của bạn

Bạn có quyền được biết về việc xử lý dữ liệu, truy cập và nhận bản sao dữ liệu của mình, chỉnh sửa, rút lại sự đồng ý, yêu cầu xóa, yêu cầu hạn chế hoặc phản đối việc xử lý, và khiếu nại, tố cáo theo quy định pháp luật.

- **Tự làm trong ứng dụng:** xem và sửa hồ sơ ("Hồ sơ của tôi"), đổi mật khẩu, xóa bản nháp, ẩn hoặc gỡ tin của mình, tắt thông báo đẩy, **tải bản sao dữ liệu** của mình (tệp JSON) và **xóa tài khoản** (mục "Dữ liệu và quyền riêng tư"; cần nhập lại mật khẩu).
- **Khi bạn xóa tài khoản:** hồ sơ, giỏ hàng, yêu thích, bản nháp, thông báo, thiết bị nhận thông báo đẩy, các phiên đăng nhập và lịch sử gợi ý AI của bạn bị xóa; tin đang bán hoặc đang ẩn bị gỡ và ảnh của tin bị xóa khỏi kho lưu trữ; tên, số điện thoại, địa chỉ của bạn trên đơn hàng, tên và nhận xét trong đánh giá, nội dung tin nhắn bạn đã gửi được ẩn danh hoặc xóa. Đơn hàng (đã ẩn danh phần của bạn) và nhật ký quản trị được giữ lại để bảo vệ người dùng khác và đối chiếu khi có khiếu nại. Nếu bạn còn đơn đã thanh toán hoặc đang giao, bạn cần hoàn tất đơn đó trước khi xóa.
- **Rút lại sự đồng ý:** vì Điều khoản và Chính sách này là điều kiện để dùng dịch vụ, rút lại đồng ý tương đương xóa tài khoản (như trên). Riêng thông báo đẩy, bạn tắt được bất kỳ lúc nào trong ứng dụng di động.
- **Gửi yêu cầu tới chúng tôi (mục 9):** xóa tài khoản, nhận bản sao dữ liệu, rút lại sự đồng ý, hạn chế hoặc phản đối xử lý. Chúng tôi phản hồi trong 02 ngày làm việc kể từ khi nhận yêu cầu hợp lệ và thực hiện trong thời hạn pháp luật quy định (thường từ 10 đến 20 ngày tùy loại yêu cầu).
- Một số dữ liệu có thể được giữ lại khi pháp luật yêu cầu hoặc để giải quyết khiếu nại.

## 7. Trẻ em

Nền tảng dành cho người từ đủ 16 tuổi; khi đăng ký bạn phải tự xác nhận mình đủ 16 tuổi (hệ thống lưu thời điểm xác nhận, không kiểm tra giấy tờ). Người dưới 16 tuổi cần sự đồng ý của người giám hộ. Nếu chúng tôi phát hiện dữ liệu của người dưới độ tuổi này mà không có sự đồng ý của người giám hộ, chúng tôi sẽ xóa dữ liệu đó.

## 8. Thay đổi chính sách

Khi có phiên bản mới, chúng tôi thông báo và yêu cầu bạn đồng ý lại ở lần đăng nhập kế tiếp. Phiên bản và thời điểm đồng ý của bạn được lưu lại.

## 9. Liên hệ

**[CẦN ĐIỀN]** Email liên hệ về dữ liệu cá nhân: `<EMAIL_LIEN_HE_NHOM>`. Nhóm phải điền địa chỉ thật (và nên dùng một hộp thư chung của nhóm, không dùng email cá nhân) trước khi công bố.
