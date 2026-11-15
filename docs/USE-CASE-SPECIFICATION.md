# Use Case Specification

**Dự án:** Multi-Agent Platform for Automated Pricing and Sales Content Generation for the Second-hand Market
**Môn:** CMU-SE 403, đồ án nhóm

Tài liệu đặc tả chi tiết các use case, bám theo [diagram 01 use case](../diagrams/01-use-case.drawio) và [USER-STORIES.md](USER-STORIES.md). Quy tắc chung của dự án: AI chỉ đề xuất, người bán phải duyệt và có thể sửa trước khi đăng; Backend không chạy tác vụ AI nặng (tạo job, trả `job_id`, AI Service xử lý bất đồng bộ); đăng bán, mua và thanh toán diễn ra trên chính nền tảng.

## Danh mục use case

| Mã | Tên | Actor chính | Nhóm | Ưu tiên | Story liên quan |
|---|---|---|---|---|---|
| UC.01 | Đăng ký tài khoản | Người bán, Người mua | Tài khoản | High | US-1.1, US-9.1 |
| UC.02 | Đăng nhập | Người bán, Người mua, Admin | Tài khoản | High | US-1.2, 1.3, 1.4 |
| UC.03 | Đăng xuất | Người bán, Người mua, Admin | Tài khoản | Medium | US-1.5 |
| UC.04 | Tải ảnh và yêu cầu gợi ý | Người bán | Người bán | High | US-2.1, 2.2, 2.7, 2.10 |
| UC.05 | Nhận diện sản phẩm từ ảnh | AI Agents | AI | High | US-6.1 |
| UC.06 | Thu thập giá sản phẩm tương tự | AI Agents | AI | High | US-6.2 |
| UC.07 | Đề xuất khoảng giá nhanh và tối ưu | AI Agents | AI | High | US-6.3 |
| UC.08 | Sinh tiêu đề, mô tả, hashtag, giờ đăng | AI Agents | AI | High | US-6.4 |
| UC.09 | Duyệt và chỉnh sửa gợi ý | Người bán | Người bán | High | US-2.3, 2.4, 2.5 |
| UC.10 | Đăng bán sản phẩm | Người bán | Người bán | High | US-2.6, 2.7, 2.9 |
| UC.11 | Quản lý tin đăng | Người bán | Người bán | Medium | US-3.1, 3.2 |
| UC.12 | Xem lịch sử gợi ý | Người bán | Người bán | Medium | US-2.8 |
| UC.13 | Quản lý đơn bán hàng | Người bán | Người bán | Medium | US-3.3, 3.4 |
| UC.14 | Tìm kiếm và lọc sản phẩm | Người mua | Người mua | High | US-4.1, 4.2 |
| UC.15 | Xem chi tiết sản phẩm | Người mua | Người mua | High | US-4.3, 4.4 |
| UC.16 | Quản lý giỏ hàng | Người mua | Người mua | High | US-4.5 |
| UC.17 | Thanh toán đơn hàng (giả lập) | Người mua | Người mua | High | US-4.6 |
| UC.18 | Theo dõi đơn hàng và xác nhận nhận hàng | Người mua | Người mua | High | US-4.7 |
| UC.19 | Báo cáo tin vi phạm | Người mua | Người mua | Medium | US-4.8 |
| UC.20 | Quản lý tài khoản | Admin | Quản trị | High | US-5.1 |
| UC.21 | Gỡ và khôi phục tin đăng | Admin | Quản trị | High | US-5.2 |
| UC.22 | Xử lý báo cáo vi phạm | Admin | Quản trị | High | US-5.3 |
| UC.23 | Giám sát hệ thống | Admin | Quản trị | Medium | US-5.4, 5.5, 5.6 |
| UC.24 | Quản lý hồ sơ cá nhân | Người dùng | Tương tác | Medium | US-8.1 |
| UC.25 | Xem hồ sơ và đánh giá người bán | Người mua | Tương tác | Medium | US-8.2, 8.3 |
| UC.26 | Nhắn tin mua bán | Người mua, Người bán | Tương tác | Medium | US-8.4 |
| UC.27 | Quản lý yêu thích | Người mua | Tương tác | Medium | US-8.5 |
| UC.28 | Quản lý hạn mức AI | Admin | Quản trị | Medium | US-5.7, 2.10 |
| UC.29 | Xem và đồng ý điều khoản, quyền riêng tư | Người dùng | Pháp lý | High | US-9.1 |
| UC.30 | Xem thông báo | Người dùng | Tương tác | Medium | US-8.6 |

Quan hệ chính: UC.04 «include» UC.05 đến UC.08 (chạy bất đồng bộ qua job) và kiểm tra hạn mức AI (UC.28 cấu hình); UC.10 «include» UC.09; UC.17 «include» UC.16 (thanh toán giỏ hàng); UC.01 «include» UC.29; UC.02 «extend» bởi khóa tạm tài khoản; UC.25 «extend» UC.15 (từ chi tiết sản phẩm); UC.26 và UC.27 «extend» UC.15.

**Quyết định phạm vi (2026-11-09):** tin hiển thị ngay sau khi người bán xác nhận, Admin không duyệt trước mà chỉ gỡ sau; thanh toán là giả lập (bấm "Thanh toán" tạo đơn "đã thanh toán"); không có hủy đơn, hoàn tiền, chi trả, phí, tranh chấp, cổng thanh toán thật. Chi tiết trong [PLAN.md](PLAN.md).

---

# Nhóm 1. Tài khoản và xác thực

## UC.01. Đăng ký tài khoản

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.01 |
| Use Case Name | Đăng ký tài khoản |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người mua, Người bán (người dùng mới) |
| Brief Description | Người dùng mới tạo tài khoản bằng email và mật khẩu, chọn vai trò Người bán hoặc Người mua, và đồng ý Điều khoản sử dụng, Chính sách quyền riêng tư. |
| Goal | Cho phép người dùng mới có tài khoản để dùng nền tảng. |
| Trigger | Người dùng chọn "Đăng ký" trên màn hình đăng nhập hoặc trang chủ. |
| Pre-conditions | Người dùng chưa đăng nhập. Hệ thống hoạt động và kết nối được cơ sở dữ liệu. |
| Post-conditions | Tài khoản được tạo với trạng thái ACTIVE; mật khẩu được lưu dạng băm; người dùng được chuyển đến màn hình đăng nhập (hoặc đăng nhập luôn). |
| Priority | High |
| Business Rule | Mật khẩu dài ít nhất 8 ký tự, gồm chữ hoa, chữ thường và ít nhất một số. Email là duy nhất. Không được tự đăng ký vai trò Admin. Phải đồng ý điều khoản (UC.29); hệ thống lưu phiên bản và thời điểm đồng ý. Không bao giờ lưu hay trả về mật khẩu gốc. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở màn hình Đăng ký. | Hiển thị biểu mẫu: email, mật khẩu, nhập lại mật khẩu, chọn vai trò (Người bán / Người mua), ô đồng ý điều khoản kèm liên kết đọc (UC.29). |
| 2 | Nhập email, mật khẩu, chọn vai trò và tick đồng ý điều khoản. | |
| 3 | Nhấp "Đăng ký". | Kiểm tra định dạng email, độ mạnh mật khẩu, vai trò hợp lệ. |
| 4 | | Kiểm tra email chưa tồn tại, băm mật khẩu, tạo tài khoản ACTIVE, lưu phiên bản và thời điểm đồng ý điều khoản. |
| 5 | | Hiển thị thông báo thành công và chuyển đến màn hình đăng nhập. |

**Alternative Flow**

*Luồng phụ 1: Email đã tồn tại.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Thực hiện bước 1 đến 3 của luồng chính với email đã đăng ký. | Phát hiện email trùng. |
| 2 | | Hiển thị lỗi: "Email này đã được sử dụng." Không tạo tài khoản mới. |
| 3 | Nhập email khác hoặc chuyển sang Đăng nhập. | Quay lại bước 3 của luồng chính. |

*Luồng phụ 2: Mật khẩu hoặc dữ liệu không hợp lệ.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhập mật khẩu không đạt quy tắc hoặc hai mật khẩu không khớp, nhấp "Đăng ký". | Hiển thị lỗi cạnh trường tương ứng: "Mật khẩu phải có ít nhất 8 ký tự, gồm chữ hoa, chữ thường và số." |
| 2 | Sửa lại thông tin. | Quay lại bước 3 của luồng chính. |

*Luồng phụ 3: Chưa đồng ý điều khoản.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Đăng ký" khi chưa tick đồng ý. | Hiển thị lỗi: "Bạn cần đồng ý Điều khoản sử dụng và Chính sách quyền riêng tư." Không tạo tài khoản. |
| 2 | Tick đồng ý rồi nhấp "Đăng ký". | Quay lại bước 3 của luồng chính. |

**Exception Flow**

*Luồng ngoại lệ 1: Mất kết nối cơ sở dữ liệu.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Đăng ký" với thông tin hợp lệ. | Không truy cập được cơ sở dữ liệu. |
| 2 | | Hiển thị lỗi: "Lỗi kết nối với máy chủ. Vui lòng thử lại sau." Không tạo tài khoản. |

*Luồng ngoại lệ 2: Cố tình chọn vai trò Admin.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Gửi yêu cầu đăng ký với vai trò Admin (qua API). | Từ chối với lỗi 403, ghi log, không tạo tài khoản. |

## UC.02. Đăng nhập

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.02 |
| Use Case Name | Đăng nhập |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người bán, Người mua, Admin |
| Brief Description | Người dùng đăng nhập bằng email và mật khẩu hợp lệ để dùng các chức năng theo vai trò. |
| Goal | Xác thực người dùng và cấp quyền truy cập theo vai trò (RBAC). |
| Trigger | Người dùng mở ứng dụng và yêu cầu quyền truy cập. |
| Pre-conditions | Người dùng có tài khoản hợp lệ, trạng thái ACTIVE. Hệ thống hoạt động và kết nối được cơ sở dữ liệu. |
| Post-conditions | Người dùng được xác thực, nhận access token và refresh token, được chuyển đến giao diện chính theo vai trò. |
| Priority | High |
| Business Rule | Thông tin sai chỉ trả lỗi chung, không tiết lộ email có tồn tại hay không. Sau 5 lần sai liên tiếp, khóa tạm tài khoản (thời gian khóa do nhóm chốt); đăng nhập đúng sẽ xóa bộ đếm. Tài khoản bị Admin khóa không đăng nhập được. Access token hết hạn thì tự làm mới bằng refresh token đúng một lần. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Khởi chạy ứng dụng. | Hiển thị màn hình đăng nhập: email và mật khẩu. |
| 2 | Nhập email và mật khẩu chính xác. | |
| 3 | Nhấp "Đăng nhập". | Kiểm tra dữ liệu nhập; gửi yêu cầu xác thực đến Backend. |
| 4 | | Đối chiếu mật khẩu với bản băm, tạo access token và refresh token. |
| 5 | Truy cập trang chủ và dùng các chức năng khác. | Chuyển người dùng đến giao diện chính theo vai trò. |

**Alternative Flow**

*Luồng phụ 1: Thông tin đăng nhập không chính xác.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Thực hiện bước 1 đến 3 của luồng chính với thông tin sai. | Xác thực thất bại, tăng bộ đếm đăng nhập sai. |
| 2 | | Hiển thị lỗi: "Email hoặc mật khẩu không chính xác. Xin hãy thử lại." |
| 3 | Nhập lại và nhấp "Đăng nhập". | Quay lại bước 3 của luồng chính. |

*Luồng phụ 2: Tài khoản bị khóa tạm do sai 5 lần liên tiếp.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Đăng nhập lần thứ 6 sau 5 lần sai. | Từ chối, ghi log khóa tạm. |
| 2 | | Hiển thị: "Tài khoản tạm khóa, vui lòng thử lại sau <thời gian>." |
| 3 | Chờ hết thời gian khóa rồi đăng nhập lại. | Đăng nhập đúng thì xóa bộ đếm, tiếp tục từ bước 4 luồng chính. |

*Luồng phụ 3: Access token hết hạn khi đang dùng.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Đang thao tác thì access token hết hạn. | Ứng dụng tự dùng refresh token để lấy token mới và gửi lại request đúng một lần. |
| 2 | | Nếu refresh token hết hạn hoặc bị thu hồi, chuyển về màn hình đăng nhập và giữ nguyên bản nháp chưa lưu. |

**Exception Flow**

*Luồng ngoại lệ 1: Mất kết nối với máy chủ hoặc cơ sở dữ liệu.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Đăng nhập" với thông tin đúng. | Không thể truy cập cơ sở dữ liệu. |
| 2 | | Hiển thị lỗi: "Lỗi kết nối với máy chủ. Vui lòng thử lại sau." |
| 3 | Thử lại sau hoặc liên hệ Admin. | |

*Luồng ngoại lệ 2: Bỏ trống email hoặc mật khẩu.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Đăng nhập" khi còn trống trường. | Hiển thị cảnh báo: "Vui lòng nhập email và mật khẩu." Không gửi yêu cầu. |
| 2 | Nhập đủ rồi nhấp "Đăng nhập". | Quay lại bước 3 của luồng chính. |

*Luồng ngoại lệ 3: Tài khoản bị Admin khóa.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Đăng nhập bằng tài khoản bị khóa. | Từ chối và hiển thị: "Tài khoản của bạn đã bị khóa. Liên hệ quản trị viên." |

## UC.03. Đăng xuất

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.03 |
| Use Case Name | Đăng xuất |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người bán, Người mua, Admin |
| Brief Description | Người dùng kết thúc phiên đăng nhập để người khác dùng chung thiết bị không truy cập được tài khoản. |
| Goal | Thu hồi phiên và xóa token trên thiết bị. |
| Trigger | Người dùng chọn "Đăng xuất". |
| Pre-conditions | Người dùng đang đăng nhập. |
| Post-conditions | Refresh token bị thu hồi; token cục bộ bị xóa; người dùng ở màn hình đăng nhập. |
| Priority | Medium |
| Business Rule | Trên mobile, token lưu bằng Keychain/Keystore và phải bị xóa khi đăng xuất. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Chọn "Đăng xuất". | Gửi yêu cầu thu hồi refresh token tới Backend. |
| 2 | | Backend thu hồi refresh token. |
| 3 | | Ứng dụng xóa token cục bộ và chuyển về màn hình đăng nhập. |

**Alternative Flow**

*Luồng phụ 1: Có bản nháp chưa lưu.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Chọn "Đăng xuất" khi wizard đăng tin còn dang dở. | Hỏi: "Bạn có muốn lưu nháp trước khi đăng xuất?" |
| 2 | Chọn "Lưu nháp" hoặc "Không lưu". | Lưu nháp (nếu chọn) rồi tiếp tục từ bước 1 luồng chính. |

**Exception Flow**

*Luồng ngoại lệ 1: Không gọi được Backend (mất mạng).*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Chọn "Đăng xuất" khi mất kết nối. | Vẫn xóa token cục bộ và đăng xuất ở thiết bị; đánh dấu để thu hồi refresh token ở lần kết nối kế tiếp (token cũng tự hết hạn). |

---

# Nhóm 2. Chức năng của Người bán

## UC.04. Tải ảnh và yêu cầu gợi ý

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.04 |
| Use Case Name | Tải ảnh và yêu cầu gợi ý |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người bán; AI Agents (thứ cấp) |
| Brief Description | Người bán tải 1 đến 5 ảnh sản phẩm rồi nhờ AI gợi ý giá và nội dung. Backend tạo job, trả `job_id`, AI Service xử lý bất đồng bộ và giao diện hiển thị tiến độ. |
| Goal | Khởi tạo job AI từ ảnh và theo dõi tiến độ đến khi có kết quả. |
| Trigger | Người bán chọn "Đăng bán mới" rồi "Nhờ AI gợi ý". |
| Pre-conditions | Người bán đã đăng nhập (UC.02). Kho tệp (Cloudflare R2) và hàng đợi job hoạt động. |
| Post-conditions | Ảnh được lưu; job AI được tạo; khi hoàn tất, kết quả gợi ý được lưu và người bán được chuyển sang UC.09. |
| Priority | High |
| Business Rule | Chỉ nhận JPEG, PNG, WEBP, kiểm tra theo nội dung thật; từ 1 đến 5 ảnh; kích thước tối đa theo chính sách. Trả `job_id` trong tối đa 1 giây. Gợi ý hoàn tất trong tối đa 30 giây ở phân vị 90 (mục tiêu đề xuất). Backend không chạy tác vụ AI nặng. Người bán có thể rời trang, job vẫn chạy và kết quả vẫn được giữ. Khi AI lỗi: tự thử lại tối đa 3 lần rồi báo người bán. Hạn mức mặc định 10 lượt mỗi người bán mỗi ngày (đề xuất, Admin chỉnh ở UC.28); mỗi job kể cả "Tạo lại" trừ 1 lượt; job lỗi do hệ thống không trừ lượt; cùng bộ ảnh trong 24 giờ dùng kết quả đã lưu và không trừ lượt. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Chọn "Đăng bán mới". | Hiển thị bước tải ảnh và số lượt gợi ý AI còn lại hôm nay. |
| 2 | Chọn ảnh từ máy hoặc chụp trực tiếp (1 đến 5 ảnh). | Kiểm tra loại tệp và kích thước; hiển thị bản xem trước. |
| 3 | Sắp xếp lại thứ tự hoặc xóa ảnh nếu cần. | Cập nhật danh sách ảnh. |
| 4 | Nhấp "Nhờ AI gợi ý". | Kiểm tra hạn mức AI còn lại (đếm nguyên tử); nếu còn, lưu ảnh vào kho tệp, tạo job AI, trừ 1 lượt, trả `job_id` (tối đa 1 giây). |
| 5 | | Hiển thị tiến độ theo bước: nhận diện, tìm giá, định giá, soạn nội dung (UC.05 đến UC.08). |
| 6 | | Khi job hoàn tất, lưu kết quả và chuyển người bán sang màn hình duyệt gợi ý (UC.09). |

**Alternative Flow**

*Luồng phụ 1: Người bán rời trang khi job đang chạy.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Thoát khỏi màn hình tiến độ. | Job vẫn chạy ở AI Service. |
| 2 | Quay lại tin nháp sau đó. | Hiển thị tiến độ hiện tại hoặc kết quả đã hoàn tất. |

*Luồng phụ 2: Người bán chọn đăng thủ công.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Chọn "Đăng thủ công" thay vì nhờ AI. | Bỏ qua job AI, mở biểu mẫu nhập giá và nội dung bằng tay (tiếp tục ở UC.10). |

**Exception Flow**

*Luồng ngoại lệ 1: Ảnh không hợp lệ.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Chọn tệp sai định dạng, quá lớn hoặc quá 5 ảnh. | Từ chối tệp đó và báo lỗi rõ: "Chỉ nhận ảnh JPEG, PNG, WEBP, tối đa 5 ảnh." |
| 2 | Chọn lại ảnh hợp lệ. | Quay lại bước 2. |

*Luồng ngoại lệ 2: AI Service lỗi hoặc quá chậm.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Chờ kết quả. | Job thất bại hoặc quá hạn; hệ thống tự thử lại tối đa 3 lần. |
| 2 | | Nếu vẫn lỗi, hiển thị: "AI hiện chưa khả dụng." kèm nút "Thử lại" và "Đăng thủ công". Tìm kiếm, mua bán không bị ảnh hưởng. |
| 3 | Chọn "Đăng thủ công". | Chuyển sang luồng phụ 2. |

*Luồng ngoại lệ 3: Quá hạn mức yêu cầu AI.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Gửi quá nhiều yêu cầu trong thời gian ngắn. | Trả mã 429, hiển thị: "Bạn thao tác quá nhanh, vui lòng thử lại sau." |

*Luồng ngoại lệ 4: Hết hạn mức AI trong ngày.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Nhờ AI gợi ý" khi đã dùng hết lượt. | Từ chối với mã 429, không tạo job, không trừ lượt. |
| 2 | | Hiển thị: "Bạn đã dùng hết lượt gợi ý hôm nay. Lượt được làm mới lúc 00:00." kèm nút "Đăng thủ công". |
| 3 | Chọn "Đăng thủ công" hoặc quay lại vào ngày hôm sau. | Chuyển sang luồng phụ 2 hoặc bắt đầu lại từ bước 1. |

## UC.05. Nhận diện sản phẩm từ ảnh

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.05 |
| Use Case Name | Nhận diện sản phẩm từ ảnh |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | AI Agents (Agent nhận diện) |
| Brief Description | Agent nhận diện phân tích ảnh để xác định danh mục, thương hiệu và mức độ hao mòn kèm độ tin cậy. |
| Goal | Cung cấp đầu vào có cấu trúc cho bước thu thập giá và định giá. |
| Trigger | Job AI được tạo từ UC.04 và AI Service nhận job. |
| Pre-conditions | Job tồn tại với danh sách ảnh hợp lệ. Dịch vụ LLM/vision khả dụng. |
| Post-conditions | Kết quả nhận diện (danh mục, thương hiệu, hao mòn, độ tin cậy) được lưu vào job qua Database Access Gateway. |
| Priority | High |
| Business Rule | Đầu ra phải qua kiểm tra schema; sai định dạng thì thử lại hoặc báo lỗi, không dùng dữ liệu hỏng. AI Service không truy cập CSDL trực tiếp, chỉ qua Database Access Gateway. Kết quả chỉ là đề xuất. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | AI Service nhận job từ hàng đợi. | Cập nhật tiến độ: "Nhận diện". |
| 2 | Agent nhận diện lấy ảnh từ kho tệp. | |
| 3 | Agent gọi mô hình vision qua interface LLMProvider. | |
| 4 | Agent kiểm tra đầu ra theo schema. | Đầu ra hợp lệ. |
| 5 | | Ghi kết quả và độ tin cậy vào job qua Database Access Gateway, chuyển sang UC.06. |

**Alternative Flow**

*Luồng phụ 1: Độ tin cậy thấp.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Agent nhận độ tin cậy dưới ngưỡng. | Vẫn trả kết quả kèm cờ "độ tin cậy thấp" để người bán kiểm tra và sửa ở UC.09. |

**Exception Flow**

*Luồng ngoại lệ 1: Đầu ra sai schema.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Agent nhận đầu ra sai định dạng. | Thử lại (tối đa 3 lần). |
| 2 | | Nếu vẫn sai, đánh dấu job lỗi và báo UC.04 để người bán thử lại hoặc đăng thủ công. |

*Luồng ngoại lệ 2: Nhà cung cấp LLM không phản hồi.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Gọi mô hình bị timeout hoặc lỗi. | Thử lại theo chính sách; nếu hết lượt, đánh dấu job lỗi. |

## UC.06. Thu thập giá sản phẩm tương tự

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.06 |
| Use Case Name | Thu thập giá sản phẩm tương tự |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | AI Agents (Agent thu thập giá) |
| Brief Description | Agent thu thập giá các sản phẩm tương tự từ nhiều nguồn để làm căn cứ đề xuất giá. |
| Goal | Có tập giá so sánh đã chuẩn hóa, kèm nguồn. |
| Trigger | UC.05 hoàn tất và có kết quả nhận diện. |
| Pre-conditions | Có kết quả nhận diện hợp lệ. Có ít nhất một nguồn dữ liệu cấu hình. |
| Post-conditions | Danh sách giá so sánh (giá, tình trạng, nguồn, liên kết) đã chuẩn hóa, loại trùng và được lưu. |
| Priority | High |
| Business Rule | Giới hạn tần suất theo từng nguồn và tuân điều khoản của nguồn. Chuẩn hóa tiền tệ (VND) và tình trạng; loại tin trùng; lưu kèm nguồn. Nguồn lỗi hoặc đổi cấu trúc thì bỏ qua, dùng các nguồn còn lại. Có thể tìm tin tương tự bằng vector (pgvector). |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Agent tạo truy vấn từ danh mục, thương hiệu, mô tả. | Cập nhật tiến độ: "Tìm giá". |
| 2 | Agent truy vấn dữ liệu tương tự trong nền tảng (qua Gateway) và các nguồn bên ngoài. | |
| 3 | Agent chuẩn hóa giá, tình trạng; loại tin trùng. | |
| 4 | | Lưu tập giá so sánh kèm nguồn qua Database Access Gateway, chuyển sang UC.07. |

**Alternative Flow**

*Luồng phụ 1: Một số nguồn lỗi.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Một nguồn bị lỗi hoặc đổi cấu trúc. | Bỏ qua nguồn đó, ghi log, tiếp tục với các nguồn còn lại. |

**Exception Flow**

*Luồng ngoại lệ 1: Không đủ dữ liệu so sánh.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Số mẫu thu được dưới ngưỡng tối thiểu. | Vẫn chuyển tiếp nhưng đánh dấu "ít dữ liệu"; UC.07 sẽ hạ độ tin cậy. Không tự bịa số. |

*Luồng ngoại lệ 2: Bị giới hạn tần suất.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nguồn trả mã giới hạn tần suất. | Chờ theo chính sách rồi thử lại; nếu vẫn bị chặn thì bỏ qua nguồn. |

## UC.07. Đề xuất khoảng giá nhanh và tối ưu

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.07 |
| Use Case Name | Đề xuất khoảng giá nhanh và tối ưu |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | AI Agents (Agent định giá) |
| Brief Description | Agent tính hai khoảng giá (bán nhanh, tối ưu) kèm độ tin cậy từ dữ liệu so sánh và mức độ hao mòn. |
| Goal | Đưa ra khoảng giá có căn cứ để người bán chọn. |
| Trigger | UC.06 hoàn tất. |
| Pre-conditions | Có kết quả nhận diện và tập giá so sánh (có thể ít). |
| Post-conditions | Khoảng giá bán nhanh, khoảng giá tối ưu, độ tin cậy và nguồn so sánh được lưu vào job. |
| Priority | High |
| Business Rule | Loại giá bất thường trước khi tính; điều chỉnh theo mức độ hao mòn. Độ tin cậy phản ánh số mẫu, độ phân tán, số nguồn; mẫu quá ít thì độ tin cậy thấp. Kết quả chỉ là đề xuất; người bán quyết định giá cuối. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Agent nhận tập giá so sánh. | Cập nhật tiến độ: "Định giá". |
| 2 | Agent loại giá bất thường. | |
| 3 | Agent điều chỉnh theo mức độ hao mòn. | |
| 4 | Agent tính khoảng giá bán nhanh và khoảng giá tối ưu, tính độ tin cậy. | |
| 5 | | Lưu kết quả qua Database Access Gateway, chuyển sang UC.08. |

**Alternative Flow**

*Luồng phụ 1: Mẫu ít.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Số mẫu dưới ngưỡng. | Vẫn trả khoảng giá, ghi độ tin cậy thấp và kèm cảnh báo. |

**Exception Flow**

*Luồng ngoại lệ 1: Không có dữ liệu so sánh nào.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Tập giá rỗng. | Không đề xuất giá; trả trạng thái "không đủ dữ liệu" để người bán tự nhập giá ở UC.09. |

## UC.08. Sinh tiêu đề, mô tả, hashtag, giờ đăng

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.08 |
| Use Case Name | Sinh tiêu đề, mô tả, hashtag, giờ đăng |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | AI Agents (Agent nội dung) |
| Brief Description | Agent soạn tiêu đề, mô tả, hashtag và gợi ý giờ đăng bằng tiếng Việt từ thông tin đã nhận diện. |
| Goal | Giúp người bán tiết kiệm thời gian soạn nội dung. |
| Trigger | UC.07 hoàn tất hoặc người bán chọn "Tạo lại" ở UC.09. |
| Pre-conditions | Có kết quả nhận diện (và khoảng giá nếu có). |
| Post-conditions | Nội dung đề xuất được lưu vào job; job chuyển sang trạng thái hoàn tất. |
| Priority | High |
| Business Rule | Nội dung bằng tiếng Việt, dùng đúng thông tin đã nhận diện, không bịa thuộc tính. Kết quả chỉ là đề xuất, không tự đăng. Lưu cả bản AI để so sánh với bản người bán sửa. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Agent nhận thông tin sản phẩm và khoảng giá. | Cập nhật tiến độ: "Soạn nội dung". |
| 2 | Agent soạn tiêu đề, mô tả, hashtag và đề xuất giờ đăng. | |
| 3 | Agent kiểm tra đầu ra theo schema. | |
| 4 | | Lưu nội dung qua Database Access Gateway, đánh dấu job hoàn tất và thông báo cho người bán. |

**Alternative Flow**

*Luồng phụ 1: Người bán yêu cầu tạo lại.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Chọn "Tạo lại" ở UC.09. | Tạo job con chỉ soạn lại nội dung; bản đang sửa của người bán không bị mất. |

**Exception Flow**

*Luồng ngoại lệ 1: Đầu ra sai schema hoặc LLM lỗi.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Agent nhận đầu ra không hợp lệ. | Thử lại tối đa 3 lần; nếu vẫn lỗi, báo người bán nhập nội dung bằng tay. |

## UC.09. Duyệt và chỉnh sửa gợi ý

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.09 |
| Use Case Name | Duyệt và chỉnh sửa gợi ý (giá, nội dung) |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người bán |
| Brief Description | Người bán xem kết quả nhận diện, khoảng giá kèm độ tin cậy và nguồn, nội dung do AI soạn; sửa từng phần, chọn giá cuối hoặc yêu cầu AI tạo lại. |
| Goal | Bảo đảm người bán kiểm soát hoàn toàn giá và nội dung trước khi đăng. |
| Trigger | Job AI hoàn tất (UC.04) hoặc người bán mở lại tin nháp. |
| Pre-conditions | Người bán đăng nhập, là chủ của tin nháp. Có kết quả gợi ý (hoặc người bán chọn nhập thủ công). |
| Post-conditions | Bản người bán sửa được lưu cùng bản AI; tin nháp ở bước sẵn sàng xác nhận (UC.10). |
| Priority | High |
| Business Rule | Gợi ý AI hiển thị kiểu amber, người bán sửa xong thì mất kiểu amber. Mọi gợi ý AI có nút Sửa và Tạo lại. Hiển thị hai khoảng giá, độ tin cậy và nguồn so sánh; độ tin cậy thấp có cảnh báo. Sửa thông tin nhận diện thì giá được tính lại. Tiền định dạng `1.450.000 ₫`. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở màn hình kết quả gợi ý. | Hiển thị danh mục, thương hiệu, hao mòn kèm độ tin cậy; hai khoảng giá, độ tin cậy, nguồn so sánh; tiêu đề, mô tả, hashtag, giờ đăng. |
| 2 | Kiểm tra và sửa thông tin nhận diện nếu sai. | Đề nghị tính lại giá theo thông tin đã sửa. |
| 3 | Chọn giá cuối (một thao tác) hoặc nhập giá khác. | Cập nhật giá cuối. |
| 4 | Sửa tiêu đề, mô tả, hashtag, giờ đăng. | Lưu bản người bán sửa, giữ bản AI; trường đã sửa mất kiểu amber. |
| 5 | Nhấp "Tiếp tục". | Chuyển sang bước xác nhận và đăng (UC.10). |

**Alternative Flow**

*Luồng phụ 1: Tạo lại nội dung.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Tạo lại" ở một phần nội dung. | Gọi UC.08 để tạo bản khác; hiển thị bản mới, không mất bản đang sửa. |

*Luồng phụ 2: Lưu nháp rồi thoát.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Rời wizard giữa chừng. | Lưu tin ở trạng thái nháp; mở lại thì khôi phục đúng bước. |

**Exception Flow**

*Luồng ngoại lệ 1: Độ tin cậy giá thấp hoặc không có giá đề xuất.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở kết quả khi dữ liệu so sánh quá ít. | Hiển thị cảnh báo "Độ tin cậy thấp"; nếu không có giá, yêu cầu người bán tự nhập giá. |

*Luồng ngoại lệ 2: Không phải chủ tin.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Truy cập tin nháp của người khác (đổi mã trong URL). | Trả 403 và ghi log. |

## UC.10. Đăng bán sản phẩm

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.10 |
| Use Case Name | Đăng bán sản phẩm |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người bán |
| Brief Description | Người bán xác nhận đã xem lại giá và nội dung rồi đăng tin để hiển thị công khai trên nền tảng. |
| Goal | Đưa sản phẩm lên nền tảng sau khi người bán chủ động xác nhận. |
| Trigger | Người bán hoàn tất UC.09 và chọn đăng. |
| Pre-conditions | Người bán đăng nhập; tin nháp có đủ giá, tiêu đề, mô tả, ảnh. |
| Post-conditions | Tin ở trạng thái đã đăng, xuất hiện trong tìm kiếm; thao tác đăng được ghi lại. |
| Priority | High |
| Business Rule | Nút "Đăng bán" khóa cho đến khi người bán tick ô xác nhận đã xem lại giá và nội dung. 100% tin đăng đi qua bước xác nhận này; AI hay hệ thống không được tự đăng. Cho phép đăng thủ công khi AI không khả dụng. Không có bước Admin duyệt trước: tin hiển thị công khai ngay; Admin chỉ gỡ sau nếu vi phạm (UC.21). |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở bước xác nhận. | Hiển thị bản xem trước tin, nút "Đăng bán" đang khóa. |
| 2 | Tick ô xác nhận đã xem lại giá và nội dung. | Mở khóa nút "Đăng bán". |
| 3 | Nhấp "Đăng bán". | Kiểm tra dữ liệu bắt buộc và quyền sở hữu. |
| 4 | | Chuyển tin sang trạng thái đã đăng, lập chỉ mục tìm kiếm, ghi lịch sử. |
| 5 | | Hiển thị thông báo thành công và liên kết tới tin công khai. |

**Alternative Flow**

*Luồng phụ 1: Đăng thủ công (không dùng AI).*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhập tay ảnh, giá, tiêu đề, mô tả. | Kiểm tra dữ liệu. |
| 2 | Tick xác nhận và nhấp "Đăng bán". | Tiếp tục từ bước 4 luồng chính. |

*Luồng phụ 2: Quay lại sửa.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Quay lại" ở bước xác nhận. | Về UC.09, giữ nguyên dữ liệu. |

**Exception Flow**

*Luồng ngoại lệ 1: Thiếu dữ liệu bắt buộc.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Đăng bán" khi thiếu giá hoặc tiêu đề. | Báo lỗi cạnh trường thiếu, không đăng. |

*Luồng ngoại lệ 2: Lỗi hệ thống khi đăng.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Đăng bán" nhưng Backend hoặc CSDL lỗi. | Báo lỗi và giữ tin ở trạng thái nháp, không mất dữ liệu. |

## UC.11. Quản lý tin đăng

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.11 |
| Use Case Name | Quản lý tin đăng |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người bán |
| Brief Description | Người bán xem danh sách tin của mình, sửa nội dung, ẩn hoặc gỡ tin. |
| Goal | Cập nhật giá, mô tả hoặc ngừng bán khi cần. |
| Trigger | Người bán chọn "Tin của tôi". |
| Pre-conditions | Người bán đăng nhập và có ít nhất một tin. |
| Post-conditions | Tin được cập nhật, ẩn hoặc gỡ; thay đổi ghi vào lịch sử. |
| Priority | Medium |
| Business Rule | Chỉ chủ tin được sửa, ẩn, gỡ tin của mình; người khác nhận 403. Tin bị gỡ không còn trong tìm kiếm. Tin đã bán (đã có đơn) không được sửa hay gỡ. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở "Tin của tôi". | Hiển thị danh sách tin kèm trạng thái, giá, số đơn. |
| 2 | Chọn một tin và nhấp "Sửa". | Hiển thị biểu mẫu sửa với dữ liệu hiện tại. |
| 3 | Sửa giá, tiêu đề, mô tả rồi nhấp "Lưu". | Kiểm tra dữ liệu, cập nhật tin, ghi lịch sử. |
| 4 | | Hiển thị thông báo thành công. |

**Alternative Flow**

*Luồng phụ 1: Ẩn hoặc gỡ tin.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Chọn "Ẩn" hoặc "Gỡ" cho một tin. | Hiển thị hộp xác nhận. |
| 2 | Xác nhận. | Đổi trạng thái tin, loại khỏi kết quả tìm kiếm, ghi lịch sử. |

**Exception Flow**

*Luồng ngoại lệ 1: Tin đã bán.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Chọn "Sửa" hoặc "Gỡ" tin đã bán. | Từ chối và báo: "Tin đã bán, không thể sửa hoặc gỡ." |

*Luồng ngoại lệ 2: Không phải chủ tin.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Gọi sửa/ẩn tin của người khác. | Trả 403 và ghi log. |

## UC.12. Xem lịch sử gợi ý

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.12 |
| Use Case Name | Xem lịch sử gợi ý |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người bán |
| Brief Description | Người bán xem lại các lần AI gợi ý cho tin của mình: thời gian, bản AI đề xuất và bản mình đã sửa. |
| Goal | So sánh và học cách định giá. |
| Trigger | Người bán chọn "Lịch sử gợi ý" của một tin. |
| Pre-conditions | Người bán đăng nhập, là chủ tin, tin có ít nhất một lần gợi ý. |
| Post-conditions | Không thay đổi dữ liệu. |
| Priority | Medium |
| Business Rule | Chỉ chủ tin xem được lịch sử của tin đó. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở chi tiết tin của tôi và chọn "Lịch sử gợi ý". | Hiển thị danh sách các lần gợi ý theo thời gian. |
| 2 | Chọn một lần gợi ý. | Hiển thị bản AI đề xuất (giá, nội dung) cạnh bản người bán đã sửa. |

**Alternative Flow**

*Luồng phụ 1: Chưa có lịch sử.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở lịch sử của tin đăng thủ công. | Hiển thị: "Tin này chưa có gợi ý từ AI." |

**Exception Flow**

*Luồng ngoại lệ 1: Truy cập lịch sử tin của người khác.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Đổi mã tin trong URL. | Trả 403 và ghi log. |

## UC.13. Quản lý đơn bán hàng

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.13 |
| Use Case Name | Quản lý đơn bán hàng |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người bán |
| Brief Description | Người bán xem các đơn mua tin của mình và đánh dấu đơn đang giao. |
| Goal | Chuẩn bị và theo dõi việc giao hàng. |
| Trigger | Người bán chọn "Đơn bán". |
| Pre-conditions | Người bán đăng nhập. |
| Post-conditions | Trạng thái đơn được cập nhật và ghi lại. |
| Priority | Medium |
| Business Rule | Người bán chỉ xem đơn thuộc tin của mình. Người bán chỉ chuyển đơn từ "đã thanh toán" sang "đang giao"; chuyển sang "hoàn tất" do người mua xác nhận đã nhận hàng (UC.18). Mỗi lần đổi trạng thái được ghi lại. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở "Đơn bán". | Hiển thị danh sách đơn: người mua, sản phẩm, số tiền, trạng thái. |
| 2 | Chọn một đơn đã thanh toán. | Hiển thị chi tiết đơn. |
| 3 | Nhấp "Đánh dấu đang giao". | Kiểm tra đơn đang "đã thanh toán", cập nhật, ghi lại. |
| 4 | | Thông báo cho người mua; người mua thấy "đang giao" ở UC.18 và xác nhận đã nhận để hoàn tất. |

**Alternative Flow**

*Luồng phụ 1: Lọc đơn theo trạng thái.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Chọn bộ lọc trạng thái. | Hiển thị các đơn khớp. |

**Exception Flow**

*Luồng ngoại lệ 1: Chuyển trạng thái sai thứ tự.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Cố đánh dấu đang giao với đơn không ở trạng thái "đã thanh toán". | Từ chối và báo lỗi trạng thái không hợp lệ. |

*Luồng ngoại lệ 2: Xem đơn của người khác.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Đổi mã đơn trong URL. | Trả 403 và ghi log. |

---

# Nhóm 3. Chức năng của Người mua

## UC.14. Tìm kiếm và lọc sản phẩm

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.14 |
| Use Case Name | Tìm kiếm và lọc sản phẩm |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người mua (có thể là khách chưa đăng nhập) |
| Brief Description | Người mua tìm sản phẩm theo từ khóa và lọc theo danh mục, khoảng giá, tình trạng. |
| Goal | Nhanh chóng thấy món cần mua. |
| Trigger | Người mua nhập từ khóa hoặc chọn danh mục. |
| Pre-conditions | Hệ thống hoạt động; có tin đã đăng. |
| Post-conditions | Hiển thị danh sách kết quả phân trang. |
| Priority | High |
| Business Rule | Kết quả trong tối đa 500 ms ở phân vị 95 với truy vấn phổ biến (mục tiêu đề xuất). Hỗ trợ phân trang. Chỉ hiển thị tin đã đăng, không gồm tin ẩn, đã gỡ. Có thể kết hợp nhiều bộ lọc; bộ lọc giữ khi chuyển trang. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhập từ khóa vào ô tìm kiếm. | Gửi truy vấn tới Backend. |
| 2 | | Hiển thị danh sách tin: ảnh thu nhỏ, tiêu đề, giá, tình trạng. |
| 3 | Chọn bộ lọc danh mục, khoảng giá, tình trạng. | Áp dụng đồng thời các bộ lọc, cập nhật kết quả. |
| 4 | Cuộn hoặc chuyển trang. | Tải trang kế tiếp, giữ nguyên bộ lọc. |

**Alternative Flow**

*Luồng phụ 1: Không có kết quả.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Tìm từ khóa không có tin khớp. | Hiển thị: "Không tìm thấy sản phẩm." kèm gợi ý đổi từ khóa hoặc bỏ bớt bộ lọc. |

**Exception Flow**

*Luồng ngoại lệ 1: Lỗi máy chủ hoặc quá hạn mức.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Gửi truy vấn khi hệ thống lỗi hoặc bị giới hạn tần suất (429). | Hiển thị thông báo lỗi chuẩn kèm nút thử lại. |

## UC.15. Xem chi tiết sản phẩm

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.15 |
| Use Case Name | Xem chi tiết sản phẩm |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người mua |
| Brief Description | Người mua xem ảnh, giá, mô tả, tình trạng, thông tin người bán và sản phẩm tương tự. |
| Goal | Có đủ thông tin để quyết định mua. |
| Trigger | Người mua chọn một tin trong kết quả tìm kiếm. |
| Pre-conditions | Tin đang ở trạng thái đã đăng. |
| Post-conditions | Không thay đổi dữ liệu. |
| Priority | High |
| Business Rule | Nội dung chính hiện trong tối đa 2 giây trên mạng 4G (mục tiêu đề xuất). Ảnh phục vụ qua CDN, có bản thu nhỏ. Hiển thị nút "Thêm vào giỏ", "Yêu thích", "Nhắn tin", "Báo cáo" và liên kết tới hồ sơ người bán. Mục sản phẩm tương tự dựa trên độ giống về nội dung. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Chọn một tin. | Tải chi tiết tin. |
| 2 | | Hiển thị ảnh, giá, mô tả, tình trạng, thông tin người bán (liên kết hồ sơ), nút "Thêm vào giỏ", "Yêu thích", "Nhắn tin", "Báo cáo". |
| 3 | Xem mục sản phẩm tương tự. | Hiển thị danh sách tin tương tự để so sánh giá. |

**Alternative Flow**

*Luồng phụ 1: Chuyển sang chức năng khác.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Thêm vào giỏ", "Yêu thích", "Nhắn tin", "Báo cáo" hoặc vào hồ sơ người bán. | Chuyển sang UC.16, UC.27, UC.26, UC.19 hoặc UC.25 (yêu cầu đăng nhập nếu chưa). |

**Exception Flow**

*Luồng ngoại lệ 1: Tin không còn tồn tại hoặc đã gỡ.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở liên kết tới tin đã gỡ hoặc đã bán. | Hiển thị: "Tin không còn khả dụng." kèm liên kết quay lại tìm kiếm. |

## UC.16. Quản lý giỏ hàng

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.16 |
| Use Case Name | Quản lý giỏ hàng |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người mua |
| Brief Description | Người mua thêm tin vào giỏ hàng, xem lại và xóa tin khỏi giỏ trước khi thanh toán. |
| Goal | Chọn một hoặc nhiều sản phẩm để mua cùng lúc. |
| Trigger | Người mua nhấp "Thêm vào giỏ" ở trang chi tiết hoặc mở "Giỏ hàng". |
| Pre-conditions | Người mua đã đăng nhập (UC.02); tin đang ở trạng thái đã đăng. |
| Post-conditions | Giỏ hàng của người mua được cập nhật (lưu theo tài khoản). |
| Priority | High |
| Business Rule | Giỏ không giữ hàng: tin có thể bị người khác mua trước. Không thêm tin của chính mình, tin đã bán hoặc đã gỡ; mỗi tin chỉ xuất hiện một lần trong giỏ. Khi mở giỏ, tin không còn khả dụng được đánh dấu và loại. Tổng tiền tính theo giá hiện tại của máy chủ. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Thêm vào giỏ" ở trang chi tiết. | Kiểm tra tin còn khả dụng và không phải tin của chính mình. |
| 2 |  | Thêm tin vào giỏ, cập nhật số lượng trên biểu tượng giỏ. |
| 3 | Mở "Giỏ hàng". | Hiển thị các tin trong giỏ (ảnh, tiêu đề, người bán, giá) và tổng tiền. |
| 4 | Nhấp "Thanh toán" để tiếp tục. | Chuyển sang thanh toán (UC.17). |

**Alternative Flow**

**Luồng phụ 1: Xóa tin khỏi giỏ.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Xóa" ở một tin. | Bỏ tin khỏi giỏ, cập nhật tổng tiền. |

**Luồng phụ 2: Chưa đăng nhập.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Thêm vào giỏ" khi chưa đăng nhập. | Chuyển đến UC.02; đăng nhập xong quay lại đúng tin và thêm vào giỏ. |

**Exception Flow**

**Luồng ngoại lệ 1: Tin đã bán hoặc đã gỡ.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Thêm vào giỏ hoặc mở giỏ có tin không còn khả dụng. | Từ chối thêm và báo "Sản phẩm không còn khả dụng"; với tin đã có trong giỏ thì đánh dấu và loại khỏi giỏ. |

**Luồng ngoại lệ 2: Tin của chính mình.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Chủ tin cố thêm tin của mình vào giỏ. | Từ chối với lỗi 403. |

## UC.17. Thanh toán đơn hàng (giả lập)

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.17 |
| Use Case Name | Thanh toán đơn hàng (giả lập) |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người mua |
| Brief Description | Người mua bấm "Thanh toán" ở giỏ hàng; hệ thống tạo một đơn "đã thanh toán" cho mỗi tin còn bán trong giỏ và đánh dấu các tin đã bán. Không có cổng thanh toán và không xử lý tiền thật. |
| Goal | Hoàn tất việc mua ngay trên nền tảng. |
| Trigger | Người mua nhấp "Thanh toán" tại giỏ hàng (UC.16). |
| Pre-conditions | Người mua đã đăng nhập; giỏ có ít nhất một tin còn khả dụng. |
| Post-conditions | Mỗi tin còn bán trong giỏ có một đơn ở trạng thái "đã thanh toán"; các tin chuyển sang "đã bán"; giỏ được làm trống; người bán nhận thông báo đơn mới. |
| Priority | High |
| Business Rule | Thao tác idempotent: yêu cầu lặp với cùng idempotency key chỉ tạo một bộ đơn. Hai người cùng mua một tin thì chỉ một người thành công (khóa bản ghi), người còn lại nhận "đã bán". Giá lấy từ máy chủ; chỉ thanh toán giỏ của chính mình; người bán không mua tin của mình. Không có hủy đơn, hoàn tiền, phí, chi trả (ngoài phạm vi). Cài đặt sau interface `PaymentProvider` để sau này nối cổng thật. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở giỏ hàng và nhấp "Thanh toán". | Hiển thị tóm tắt đơn: các tin, người bán, tổng tiền, nút xác nhận. |
| 2 | Nhấp "Xác nhận thanh toán". | Gửi yêu cầu kèm idempotency key; kiểm tra giỏ thuộc người mua. |
| 3 |  | Trong một giao dịch CSDL: khóa các tin, kiểm tra còn khả dụng, tạo đơn "đã thanh toán" cho từng tin, đổi tin sang "đã bán", làm trống giỏ. |
| 4 |  | Gửi thông báo đơn mới cho từng người bán. |
| 5 | Xem trang kết quả. | Hiển thị "Thanh toán thành công" và liên kết tới "Đơn của tôi" (UC.18). |

**Alternative Flow**

**Luồng phụ 1: Một số tin đã bán trước khi thanh toán.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Xác nhận thanh toán khi có tin đã bán. | Loại các tin đó khỏi giỏ, tạo đơn cho các tin còn lại và báo "Một số sản phẩm đã bán, đã loại khỏi giỏ". |

**Luồng phụ 2: Bấm hai lần hoặc gửi lặp yêu cầu.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Gửi lại cùng yêu cầu thanh toán. | Nhận ra idempotency key, trả lại kết quả của lần đầu, không tạo đơn thứ hai. |

**Exception Flow**

**Luồng ngoại lệ 1: Tất cả tin trong giỏ đã bán.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Xác nhận thanh toán. | Không tạo đơn; báo "Không còn sản phẩm khả dụng trong giỏ" và làm trống giỏ. |

**Luồng ngoại lệ 2: Thanh toán giỏ của người khác hoặc sửa giá.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Gọi API thanh toán với giỏ không thuộc mình hoặc giá tự sửa. | Từ chối 403, bỏ qua giá từ client, ghi log. |

**Luồng ngoại lệ 3: Lỗi hệ thống khi thanh toán.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Xác nhận thanh toán khi CSDL lỗi. | Hoàn tác giao dịch, giữ nguyên giỏ, báo "Lỗi hệ thống, vui lòng thử lại". Thử lại an toàn nhờ idempotency key. |

## UC.18. Theo dõi đơn hàng và xác nhận nhận hàng

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.18 |
| Use Case Name | Theo dõi đơn hàng và xác nhận nhận hàng |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người mua |
| Brief Description | Người mua xem danh sách "Đơn của tôi" và trạng thái từng đơn, xác nhận đã nhận hàng để hoàn tất đơn. |
| Goal | Biết tiến độ giao hàng và hoàn tất giao dịch. |
| Trigger | Người mua được chuyển về sau thanh toán hoặc chọn "Đơn của tôi". |
| Pre-conditions | Người mua đăng nhập. |
| Post-conditions | Khi người mua xác nhận đã nhận, đơn chuyển "hoàn tất" và người mua có thể đánh giá người bán (UC.25). |
| Priority | High |
| Business Rule | Người mua chỉ xem đơn của mình. Trạng thái: đã thanh toán, đang giao, hoàn tất; không có hủy hay hoàn. Chỉ xác nhận nhận hàng khi đơn "đang giao". |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở "Đơn của tôi". | Hiển thị danh sách đơn kèm trạng thái: đã thanh toán, đang giao, hoàn tất. |
| 2 | Chọn một đơn. | Hiển thị chi tiết: sản phẩm, người bán, số tiền, lịch sử trạng thái. |
| 3 | Khi đơn "đang giao" và đã nhận hàng, nhấp "Đã nhận hàng". | Kiểm tra quyền sở hữu và trạng thái, đổi sang "hoàn tất", ghi lại. |
| 4 |  | Thông báo cho người bán; hiển thị lời mời đánh giá người bán (UC.25). |

**Alternative Flow**

**Luồng phụ 1: Đơn chưa giao.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở đơn "đã thanh toán". | Hiển thị "Đang chờ người bán giao hàng"; chưa có nút "Đã nhận hàng". |

**Exception Flow**

**Luồng ngoại lệ 1: Xem hoặc xác nhận đơn của người khác.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Đổi mã đơn trong URL. | Trả 403 và ghi log. |

**Luồng ngoại lệ 2: Xác nhận khi đơn chưa "đang giao".**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Gọi xác nhận nhận hàng với đơn "đã thanh toán" hoặc đã hoàn tất. | Từ chối với lỗi trạng thái không hợp lệ. |

## UC.19. Báo cáo tin vi phạm

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.19 |
| Use Case Name | Báo cáo tin vi phạm |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người mua |
| Brief Description | Người mua báo cáo tin có dấu hiệu lừa đảo hoặc vi phạm để Admin xử lý. |
| Goal | Giúp nền tảng an toàn hơn. |
| Trigger | Người mua nhấp "Báo cáo" ở trang chi tiết. |
| Pre-conditions | Người mua đăng nhập; tin tồn tại. |
| Post-conditions | Báo cáo được tạo ở trạng thái "mở" và vào hàng đợi của Admin (UC.22). |
| Priority | Medium |
| Business Rule | Phải chọn lý do và có mô tả ngắn. Một người dùng không gửi trùng nhiều báo cáo cho cùng một tin trong thời gian ngắn. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Báo cáo". | Hiển thị biểu mẫu: lý do, mô tả ngắn. |
| 2 | Chọn lý do, nhập mô tả, nhấp "Gửi". | Kiểm tra dữ liệu và chống gửi trùng. |
| 3 | | Tạo báo cáo trạng thái "mở", hiển thị: "Cảm ơn bạn, chúng tôi sẽ xem xét." |

**Alternative Flow**

*Luồng phụ 1: Hủy báo cáo.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Hủy". | Đóng biểu mẫu, không tạo báo cáo. |

**Exception Flow**

*Luồng ngoại lệ 1: Gửi trùng trong thời gian ngắn.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Gửi lại báo cáo cho cùng tin. | Từ chối: "Bạn đã báo cáo tin này gần đây." |

*Luồng ngoại lệ 2: Thiếu lý do.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Gửi" khi chưa chọn lý do. | Báo lỗi cạnh trường lý do, không gửi. |

---

# Nhóm 4. Chức năng của Admin

## UC.20. Quản lý tài khoản

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.20 |
| Use Case Name | Quản lý tài khoản |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Admin |
| Brief Description | Admin xem danh sách người dùng, tìm kiếm, khóa hoặc mở khóa tài khoản. |
| Goal | Kiểm soát người dùng vi phạm. |
| Trigger | Admin chọn "Tài khoản" trong trang quản trị. |
| Pre-conditions | Admin đã đăng nhập. |
| Post-conditions | Trạng thái tài khoản được cập nhật; thao tác ghi vào nhật ký quản trị. |
| Priority | High |
| Business Rule | Tìm kiếm theo email, vai trò, trạng thái. Khóa tài khoản phải ghi lý do; người bị khóa không đăng nhập được. Mọi thao tác ghi vào nhật ký chỉ-ghi-thêm. Chỉ Admin được dùng chức năng này. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở "Tài khoản". | Hiển thị danh sách người dùng: email, vai trò, trạng thái. |
| 2 | Tìm kiếm theo email, vai trò hoặc trạng thái. | Hiển thị kết quả khớp. |
| 3 | Chọn người dùng và nhấp "Khóa". | Yêu cầu nhập lý do. |
| 4 | Nhập lý do và xác nhận. | Đổi trạng thái sang bị khóa, thu hồi phiên, ghi nhật ký. |

**Alternative Flow**

*Luồng phụ 1: Mở khóa tài khoản.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Chọn tài khoản bị khóa và nhấp "Mở khóa". | Đổi trạng thái về ACTIVE, ghi nhật ký. |

**Exception Flow**

*Luồng ngoại lệ 1: Không phải Admin.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Người dùng thường gọi API quản trị. | Trả 403 và ghi log. |

*Luồng ngoại lệ 2: Khóa không có lý do hoặc khóa chính mình.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Xác nhận khóa khi chưa nhập lý do hoặc chọn chính tài khoản đang dùng. | Từ chối và báo lỗi. |

## UC.21. Gỡ và khôi phục tin đăng

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.21 |
| Use Case Name | Gỡ và khôi phục tin đăng |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Admin |
| Brief Description | Admin xem nội dung tin, bản AI đề xuất và bản người bán sửa; gỡ tin vi phạm (sau khi tin đã đăng) hoặc khôi phục tin đã gỡ. |
| Goal | Nền tảng không có nội dung xấu. |
| Trigger | Admin chọn "Quản lý tin" hoặc mở tin từ một báo cáo. |
| Pre-conditions | Admin đã đăng nhập. |
| Post-conditions | Tin được gỡ hoặc khôi phục; thao tác ghi vào nhật ký quản trị. |
| Priority | High |
| Business Rule | Admin **không duyệt trước**: tin hiển thị ngay khi người bán đăng (UC.10), Admin chỉ gỡ sau. Gỡ tin phải kèm lý do; tin bị gỡ biến mất khỏi tìm kiếm và người bán nhận thông báo. Tin đã bán không gỡ được (đơn đã tạo). Có thể khôi phục tin đã gỡ. Mọi thao tác ghi nhật ký. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở "Quản lý tin". | Hiển thị danh sách tin, lọc theo trạng thái. |
| 2 | Chọn một tin. | Hiển thị nội dung tin, bản AI đề xuất, bản người bán sửa, lịch sử. |
| 3 | Nhấp "Gỡ tin" và nhập lý do. | Đổi trạng thái tin sang đã gỡ, loại khỏi tìm kiếm, ghi nhật ký. |

**Alternative Flow**

*Luồng phụ 1: Khôi phục tin.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Chọn tin đã gỡ và nhấp "Khôi phục". | Đưa tin về trạng thái đã đăng, lập lại chỉ mục, ghi nhật ký. |

**Exception Flow**

*Luồng ngoại lệ 1: Tin đã được gỡ trước đó.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Gỡ tin mà Admin khác vừa gỡ. | Báo "Tin đã được gỡ" và làm mới danh sách. |

*Luồng ngoại lệ 2: Gỡ không có lý do.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Xác nhận gỡ khi chưa nhập lý do. | Từ chối và báo lỗi. |

## UC.22. Xử lý báo cáo vi phạm

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.22 |
| Use Case Name | Xử lý báo cáo vi phạm |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Admin |
| Brief Description | Admin xem hàng đợi báo cáo và xử lý từng báo cáo: bỏ qua, cảnh báo, gỡ tin hoặc khóa người dùng. |
| Goal | Phản hồi người dùng kịp thời và giữ nền tảng an toàn. |
| Trigger | Có báo cáo mới từ UC.19 hoặc Admin mở hàng đợi báo cáo. |
| Pre-conditions | Admin đã đăng nhập; có báo cáo ở trạng thái "mở". |
| Post-conditions | Báo cáo chuyển sang "đã xử lý" kèm hành động; thao tác ghi vào nhật ký. |
| Priority | High |
| Business Rule | Danh sách lọc theo thời gian và loại. Hành động hợp lệ: bỏ qua, cảnh báo, gỡ tin (UC.21), khóa người dùng (UC.20). Mọi xử lý ghi nhật ký chỉ-ghi-thêm. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở "Báo cáo vi phạm". | Hiển thị các báo cáo "mở", sắp xếp theo thời gian. |
| 2 | Chọn một báo cáo. | Hiển thị chi tiết: lý do, mô tả, tin bị báo cáo, người báo cáo, người bán. |
| 3 | Chọn hành động (bỏ qua, cảnh báo, gỡ tin, khóa người dùng) và ghi chú. | Thực hiện hành động (gọi UC.21 hoặc UC.20 nếu cần). |
| 4 | | Chuyển báo cáo sang "đã xử lý", ghi nhật ký. |

**Alternative Flow**

*Luồng phụ 1: Lọc báo cáo.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Chọn bộ lọc theo thời gian hoặc loại. | Hiển thị các báo cáo khớp. |

**Exception Flow**

*Luồng ngoại lệ 1: Báo cáo đã được xử lý bởi Admin khác.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Chọn hành động cho báo cáo đã xử lý. | Báo: "Báo cáo này đã được xử lý." và làm mới danh sách. |

## UC.23. Giám sát hệ thống

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.23 |
| Use Case Name | Giám sát hệ thống |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Admin |
| Brief Description | Admin xem bảng điều khiển số liệu hệ thống (số tin, đơn, tỉ lệ lỗi AI, độ trễ), nhật ký thao tác quản trị và thống kê chất lượng gợi ý AI. |
| Goal | Phát hiện sự cố sớm và đánh giá chất lượng AI. |
| Trigger | Admin mở "Tổng quan hệ thống". |
| Pre-conditions | Admin đã đăng nhập; Prometheus/Grafana hoạt động. |
| Post-conditions | Không thay đổi dữ liệu. |
| Priority | Medium |
| Business Rule | Bảng điều khiển hiển thị số liệu tổng quan và liên kết sang Grafana; xác định thành phần gây chậm trong tối đa 10 phút (mục tiêu đề xuất). Nhật ký quản trị chỉ ghi thêm, không sửa hoặc xóa, mỗi bản ghi có người thực hiện, hành động, đối tượng, thời gian. Thống kê AI gồm tỉ lệ sửa giá, tiêu đề, mô tả. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở "Tổng quan hệ thống". | Hiển thị số tin, số đơn, tỉ lệ lỗi AI, độ trễ, độ dài hàng đợi. |
| 2 | Nhấp liên kết sang Grafana. | Mở bảng Grafana chi tiết để tìm thành phần gây chậm. |
| 3 | Mở "Nhật ký quản trị". | Hiển thị bản ghi: người thực hiện, hành động, đối tượng, thời gian. |
| 4 | Mở "Chất lượng AI". | Hiển thị tỉ lệ người bán sửa giá, tiêu đề, mô tả so với bản AI. |

**Alternative Flow**

*Luồng phụ 1: Lọc nhật ký.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Lọc theo người thực hiện, hành động hoặc thời gian. | Hiển thị các bản ghi khớp. |

**Exception Flow**

*Luồng ngoại lệ 1: Nguồn số liệu không khả dụng.*

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở bảng điều khiển khi Prometheus/Grafana lỗi. | Hiển thị cảnh báo "Không lấy được số liệu" cho mục bị lỗi; các mục khác vẫn hiển thị. |

---

# Nhóm 5. Hồ sơ, tương tác và pháp lý

## UC.24. Quản lý hồ sơ cá nhân

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.24 |
| Use Case Name | Quản lý hồ sơ cá nhân |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người bán, Người mua, Admin |
| Brief Description | Người dùng xem và cập nhật hồ sơ: tên hiển thị, ảnh đại diện, giới thiệu, số điện thoại, khu vực hoặc địa chỉ nhận hàng; đổi mật khẩu. |
| Goal | Để người khác tin tưởng và có thông tin nhận hàng đúng. |
| Trigger | Người dùng chọn "Hồ sơ của tôi". |
| Pre-conditions | Người dùng đã đăng nhập. |
| Post-conditions | Hồ sơ được cập nhật; ảnh đại diện mới được lưu ở kho tệp. |
| Priority | Medium |
| Business Rule | Email không đổi được. Đổi mật khẩu cần mật khẩu hiện tại và đạt quy tắc mật khẩu (UC.01); đổi xong vô hiệu mọi phiên cũ. Ảnh đại diện chỉ JPEG, PNG, WEBP và được kiểm tra như ảnh sản phẩm. Chỉ chủ tài khoản sửa được hồ sơ của mình. Số điện thoại và địa chỉ không hiển thị công khai. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở "Hồ sơ của tôi". | Hiển thị thông tin hồ sơ hiện tại. |
| 2 | Sửa tên hiển thị, giới thiệu, số điện thoại, khu vực/địa chỉ, chọn ảnh đại diện. | Kiểm tra dữ liệu và ảnh (loại tệp, kích thước). |
| 3 | Nhấp "Lưu". | Lưu ảnh lên kho tệp, cập nhật hồ sơ. |
| 4 |  | Hiển thị thông báo thành công và hồ sơ mới. |

**Alternative Flow**

**Luồng phụ 1: Đổi mật khẩu.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Chọn "Đổi mật khẩu", nhập mật khẩu hiện tại và mật khẩu mới. | Kiểm tra mật khẩu hiện tại và quy tắc mật khẩu mới. |
| 2 | Nhấp "Xác nhận". | Cập nhật mật khẩu băm, vô hiệu các phiên cũ, yêu cầu đăng nhập lại. |

**Exception Flow**

**Luồng ngoại lệ 1: Dữ liệu hoặc ảnh không hợp lệ.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Lưu hồ sơ với số điện thoại sai định dạng hoặc ảnh sai loại. | Báo lỗi cạnh trường tương ứng, không lưu. |

**Luồng ngoại lệ 2: Sai mật khẩu hiện tại.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhập sai mật khẩu hiện tại khi đổi mật khẩu. | Báo "Mật khẩu hiện tại không đúng", không đổi. |

## UC.25. Xem hồ sơ và đánh giá người bán

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.25 |
| Use Case Name | Xem hồ sơ và đánh giá người bán |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người mua |
| Brief Description | Người mua xem hồ sơ công khai của người bán (điểm đánh giá, số đơn hoàn tất, tin đang bán) và đánh giá người bán sau khi đơn hoàn tất. |
| Goal | Giúp người mua tin tưởng người bán và khuyến khích bán uy tín. |
| Trigger | Người mua nhấp vào tên người bán ở trang chi tiết, hoặc nhấp "Đánh giá" ở đơn đã hoàn tất. |
| Pre-conditions | Xem hồ sơ: không cần đăng nhập. Đánh giá: người mua đã đăng nhập và có đơn "hoàn tất" với người bán đó chưa đánh giá. |
| Post-conditions | Đánh giá được lưu; điểm trung bình của người bán được cập nhật; người bán nhận thông báo. |
| Priority | Medium |
| Business Rule | Hồ sơ công khai không lộ email, số điện thoại, địa chỉ. Chỉ người mua có đơn hoàn tất mới đánh giá, mỗi đơn một đánh giá. Đánh giá gồm 1 đến 5 sao và nhận xét tối đa 500 ký tự. Admin ẩn được đánh giá vi phạm. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp vào tên người bán. | Hiển thị hồ sơ: tên, ảnh, ngày tham gia, số tin đang bán, số đơn hoàn tất, điểm trung bình, các đánh giá gần đây, danh sách tin đang bán. |
| 2 | Mở một đơn đã hoàn tất, nhấp "Đánh giá người bán". | Kiểm tra đơn hoàn tất, của người mua và chưa được đánh giá. |
| 3 | Chọn số sao (1 đến 5), nhập nhận xét, nhấp "Gửi". | Kiểm tra dữ liệu và lưu đánh giá. |
| 4 |  | Cập nhật điểm trung bình, thông báo cho người bán, hiển thị cảm ơn. |

**Alternative Flow**

**Luồng phụ 1: Chỉ xem hồ sơ.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Xem hồ sơ rồi chọn một tin của người bán. | Chuyển tới chi tiết tin (UC.15). |

**Exception Flow**

**Luồng ngoại lệ 1: Chưa đủ điều kiện hoặc đã đánh giá.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Cố đánh giá khi đơn chưa hoàn tất, không phải đơn của mình hoặc đã đánh giá. | Từ chối: "Bạn chỉ đánh giá được đơn đã hoàn tất, một lần cho mỗi đơn." |

**Luồng ngoại lệ 2: Nhận xét quá dài hoặc thiếu số sao.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Gửi đánh giá không hợp lệ. | Báo lỗi cạnh trường tương ứng, không lưu. |

## UC.26. Nhắn tin mua bán

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.26 |
| Use Case Name | Nhắn tin mua bán |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người mua, Người bán |
| Brief Description | Người mua nhắn tin hỏi người bán về một tin đăng; người bán trả lời trong cùng hội thoại. Tin mới hiện gần thời gian thực. |
| Goal | Giúp người mua hiểu rõ sản phẩm trước khi mua. |
| Trigger | Người mua nhấp "Nhắn tin" ở trang chi tiết, hoặc người dùng mở "Tin nhắn". |
| Pre-conditions | Người dùng đã đăng nhập; tài khoản không bị khóa. |
| Post-conditions | Tin nhắn được lưu; bên nhận có thông báo và số tin chưa đọc tăng. |
| Priority | Medium |
| Business Rule | Mỗi cặp (tin, người mua) có một hội thoại riêng. Chỉ hai người trong hội thoại đọc được; truy cập hội thoại của người khác trả 403 và ghi log. Văn bản tối đa 1.000 ký tự, chưa gửi tệp. Giới hạn tần suất gửi. Không nhắn tin với chính mình. Tin nhắn mới đẩy qua SSE. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Nhắn tin" ở trang chi tiết. | Mở (hoặc tạo) hội thoại giữa người mua và người bán của tin đó, hiển thị lịch sử. |
| 2 | Nhập nội dung và nhấp "Gửi". | Kiểm tra độ dài và tần suất; lưu tin nhắn. |
| 3 |  | Đẩy tin nhắn tới bên nhận qua SSE, tạo thông báo, tăng số chưa đọc. |
| 4 | Bên nhận mở hội thoại và trả lời. | Đánh dấu đã đọc, hiển thị tin nhắn của hai bên theo thời gian. |

**Alternative Flow**

**Luồng phụ 1: Xem danh sách hội thoại.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở "Tin nhắn". | Hiển thị các hội thoại, tin gần nhất và số chưa đọc; chọn một hội thoại để mở. |

**Exception Flow**

**Luồng ngoại lệ 1: Truy cập hội thoại của người khác.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Đổi mã hội thoại trong URL. | Trả 403 và ghi log. |

**Luồng ngoại lệ 2: Gửi quá nhanh hoặc quá dài.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Gửi nhiều tin liên tiếp hoặc nội dung vượt 1.000 ký tự. | Từ chối với 429 hoặc lỗi độ dài, giữ nội dung đang soạn. |

**Luồng ngoại lệ 3: Nhắn tin cho chính mình hoặc tài khoản bị khóa.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Chủ tin nhắn tin về tin của mình, hoặc tài khoản đã bị khóa. | Từ chối với 403. |

## UC.27. Quản lý yêu thích

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.27 |
| Use Case Name | Quản lý yêu thích |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người mua |
| Brief Description | Người mua thêm hoặc bỏ một tin khỏi danh sách yêu thích và xem lại danh sách. |
| Goal | Lưu tin để xem lại và so sánh sau. |
| Trigger | Người mua nhấp biểu tượng "Yêu thích" hoặc mở "Yêu thích". |
| Pre-conditions | Người mua đã đăng nhập. |
| Post-conditions | Danh sách yêu thích của người mua được cập nhật. |
| Priority | Medium |
| Business Rule | Danh sách lưu theo tài khoản, đồng bộ giữa thiết bị. Tin đã bán hoặc đã gỡ vẫn nằm trong danh sách nhưng đánh dấu "không còn khả dụng". Mỗi tin chỉ một lần trong danh sách. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Yêu thích" ở một tin. | Thêm tin vào danh sách yêu thích (hoặc bỏ nếu đã có), cập nhật biểu tượng. |
| 2 | Mở "Yêu thích". | Hiển thị danh sách tin yêu thích; tin không còn khả dụng được đánh dấu. |
| 3 | Chọn một tin. | Chuyển tới chi tiết tin (UC.15). |

**Alternative Flow**

**Luồng phụ 1: Thêm vào giỏ từ danh sách yêu thích.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Thêm vào giỏ" ở một tin còn khả dụng. | Thực hiện như UC.16. |

**Luồng phụ 2: Chưa đăng nhập.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Yêu thích" khi chưa đăng nhập. | Chuyển đến UC.02 rồi quay lại và thêm tin. |

**Exception Flow**

**Luồng ngoại lệ 1: Tin không tồn tại.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Thêm một tin đã bị xóa hoặc mã không đúng. | Báo "Tin không còn khả dụng", không thêm. |

## UC.28. Quản lý hạn mức AI

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.28 |
| Use Case Name | Quản lý hạn mức AI |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Admin |
| Brief Description | Admin xem mức dùng AI, đổi hạn mức mặc định và đặt hạn mức riêng cho từng người bán. |
| Goal | Kiểm soát chi phí và hạn mức Gemini, hỗ trợ người dùng cụ thể. |
| Trigger | Admin chọn "Hạn mức AI" trong trang quản trị. |
| Pre-conditions | Admin đã đăng nhập. |
| Post-conditions | Hạn mức được cập nhật và áp dụng cho các lần gợi ý sau (UC.04); thao tác ghi vào nhật ký quản trị. |
| Priority | Medium |
| Business Rule | Hạn mức mặc định đề xuất 10 lượt mỗi người bán mỗi ngày, tính lại lúc 00:00 giờ Việt Nam. Hạn mức riêng ghi đè hạn mức mặc định. Giá trị hạn mức là số nguyên không âm. Chỉ Admin được thao tác; mọi thay đổi ghi nhật ký. |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Mở "Hạn mức AI". | Hiển thị hạn mức mặc định, tổng lượt gọi AI theo ngày và bảng người bán kèm số lượt đã dùng hôm nay. |
| 2 | Nhập hạn mức mặc định mới và nhấp "Lưu". | Kiểm tra giá trị, cập nhật, ghi nhật ký quản trị. |
| 3 |  | Hiển thị hạn mức mới. |

**Alternative Flow**

**Luồng phụ 1: Đặt hạn mức riêng cho một người bán.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Tìm người bán, nhập hạn mức riêng, nhấp "Lưu". | Lưu hạn mức riêng, ghi nhật ký; có thể xóa để quay về mặc định. |

**Exception Flow**

**Luồng ngoại lệ 1: Giá trị không hợp lệ.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhập số âm hoặc không phải số. | Báo lỗi, không lưu. |

**Luồng ngoại lệ 2: Không phải Admin.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Người dùng thường gọi API. | Trả 403 và ghi log. |

## UC.29. Xem và đồng ý điều khoản, quyền riêng tư

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.29 |
| Use Case Name | Xem và đồng ý điều khoản, quyền riêng tư |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Mọi người dùng (kể cả khách chưa đăng nhập) |
| Brief Description | Người dùng đọc Điều khoản sử dụng và Chính sách quyền riêng tư, và đồng ý khi đăng ký hoặc khi có phiên bản mới. |
| Goal | Người dùng biết dữ liệu của mình được dùng thế nào và chấp nhận quy định của nền tảng. |
| Trigger | Người dùng nhấp liên kết ở chân trang hoặc ở màn hình đăng ký; hoặc đăng nhập khi có phiên bản điều khoản mới. |
| Pre-conditions | Có phiên bản điều khoản và chính sách đang hiệu lực. |
| Post-conditions | Với người dùng đã đăng nhập: hệ thống lưu phiên bản và thời điểm đồng ý. |
| Priority | High |
| Business Rule | Nội dung tại [TERMS-OF-SERVICE.md](TERMS-OF-SERVICE.md) và [PRIVACY-POLICY.md](PRIVACY-POLICY.md). Trang xem được công khai, không cần đăng nhập. Đăng ký bắt buộc đồng ý (UC.01). Có phiên bản mới thì phải đồng ý lại ở lần đăng nhập kế tiếp. Chính sách nêu rõ ảnh gửi tới dịch vụ AI (Gemini). |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Điều khoản sử dụng" hoặc "Chính sách quyền riêng tư". | Hiển thị nội dung phiên bản hiện hành, ngày hiệu lực. |
| 2 | Đọc và quay lại. | Giữ nguyên trạng thái màn hình trước đó (ví dụ biểu mẫu đăng ký đang nhập). |

**Alternative Flow**

**Luồng phụ 1: Đồng ý khi đăng ký.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Tick ô đồng ý ở màn hình đăng ký. | Cho phép gửi biểu mẫu; lưu phiên bản và thời điểm đồng ý khi tạo tài khoản (UC.01). |

**Luồng phụ 2: Có phiên bản mới.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Đăng nhập khi người dùng chưa đồng ý phiên bản mới. | Hiển thị màn hình tóm tắt thay đổi và yêu cầu đồng ý. |
| 2 | Nhấp "Đồng ý và tiếp tục". | Lưu phiên bản và thời điểm đồng ý, vào giao diện chính. |

**Exception Flow**

**Luồng ngoại lệ 1: Không đồng ý phiên bản mới.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Không đồng ý". | Đăng xuất, không cho dùng chức năng cần đăng nhập cho đến khi đồng ý. |

## UC.30. Xem thông báo

| Mục | Nội dung |
|---|---|
| Use Case ID | UC.30 |
| Use Case Name | Xem thông báo |
| Created by | Nhóm dự án |
| Date Created | 2026-11-09 |
| Actors | Người bán, Người mua, Admin |
| Brief Description | Người dùng nhận và xem thông báo trong ứng dụng: đơn mới, đơn đang giao, tin nhắn mới, tin bị gỡ, gợi ý AI hoàn tất, đánh giá mới. |
| Goal | Không bỏ lỡ việc liên quan đến mình. |
| Trigger | Có sự kiện phát sinh thông báo, hoặc người dùng nhấp biểu tượng chuông. |
| Pre-conditions | Người dùng đã đăng nhập. |
| Post-conditions | Thông báo được đánh dấu đã đọc khi người dùng xem. |
| Priority | Medium |
| Business Rule | Chỉ chủ tài khoản thấy thông báo của mình. Thông báo mới đẩy gần thời gian thực qua SSE; số chưa đọc hiện trên chuông. Có "Đọc tất cả". |

**Main Flow**

| Step | Actor Action | System Response |
|---|---|---|
| 1 |  | Khi có sự kiện, hệ thống tạo thông báo cho người nhận và đẩy qua SSE. |
| 2 | Thấy số chưa đọc trên biểu tượng chuông, nhấp mở danh sách. | Hiển thị danh sách thông báo mới nhất trước. |
| 3 | Nhấp một thông báo. | Đánh dấu đã đọc và chuyển tới đối tượng liên quan (đơn, tin nhắn, tin). |

**Alternative Flow**

**Luồng phụ 1: Đọc tất cả.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Nhấp "Đánh dấu đã đọc tất cả". | Đánh dấu mọi thông báo đã đọc, số chưa đọc về 0. |

**Exception Flow**

**Luồng ngoại lệ 1: Mất kết nối SSE.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Đường truyền SSE bị ngắt. | Ứng dụng tự kết nối lại và lấy các thông báo bỏ lỡ; trong lúc đó vẫn xem được danh sách khi mở chuông. |

**Luồng ngoại lệ 2: Truy cập thông báo của người khác.**

| Step | Actor Action | System Response |
|---|---|---|
| 1 | Đổi mã thông báo trong URL. | Trả 403 hoặc 404, ghi log. |

---

## Ghi chú và giả định

- Các ngưỡng (thời gian khóa tài khoản, số mẫu tối thiểu, kích thước ảnh tối đa, hạn mức AI mặc định) cần nhóm chốt khi hiện thực.
- Mẫu gốc có luồng "Quên mật khẩu"; backend đã có chức năng này nhưng chưa có story riêng, nên chưa đưa vào UC.02.
- Ngoài phạm vi: cổng thanh toán thật (VNPay, MoMo), chi trả, hoàn tiền, hủy đơn, phí, tranh chấp, vận chuyển, Admin duyệt tin trước khi đăng.
- Cột "Created by" và ngày tạo cần cập nhật theo tên thành viên thực tế.
