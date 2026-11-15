# User Stories

**Dự án:** Multi-Agent Platform for Automated Pricing and Sales Content Generation for the Second-hand Market
**Môn:** CMU-SE 403, đồ án nhóm

Tài liệu này mô tả yêu cầu dưới dạng user story, nhóm theo epic. Mỗi story có tiêu chí chấp nhận (acceptance criteria), độ ưu tiên theo MoSCoW và liên kết tới use case, thuộc tính chất lượng trong [ARCHITECTURAL-DRIVERS.md](ARCHITECTURAL-DRIVERS.md).

## 1. Quy ước

- **Mẫu story:** Là *<vai trò>*, tôi muốn *<việc cần làm>*, để *<lợi ích>*.
- **Mã story:** `US-<epic>.<số>`, ví dụ `US-2.3`.
- **Ưu tiên (MoSCoW):** **M** = Must (bắt buộc cho bản demo), **S** = Should (nên có), **C** = Could (làm nếu còn thời gian).
- **Tiêu chí chấp nhận** viết theo dạng Cho (Given) / Khi (When) / Thì (Then) hoặc gạch đầu dòng kiểm tra được.
- **Liên kết:** UC-x là use case trong tài liệu drivers; QA-x là kịch bản thuộc tính chất lượng; BC-x là ràng buộc kinh doanh.
- Các con số (giây, số lần) là mục tiêu đề xuất, cần rà lại khi có dữ liệu thử nghiệm.

## 2. Vai trò

| Vai trò | Mô tả |
|---|---|
| **Người bán (Seller)** | Chụp ảnh, nhận gợi ý AI (có hạn mức), duyệt/sửa rồi đăng bán, xử lý đơn, nhắn tin |
| **Người mua (Buyer)** | Tìm kiếm, xem, giỏ hàng, thanh toán, theo dõi đơn, báo cáo tin, yêu thích, đánh giá, nhắn tin |
| **Admin** | Quản lý tài khoản, gỡ tin vi phạm (không duyệt trước), xử lý báo cáo, cấu hình hạn mức AI, theo dõi hệ thống |
| **Hệ thống AI** | Nhận diện sản phẩm, tìm giá tương tự, đề xuất giá và nội dung (chỉ đề xuất) |

## 3. Tổng quan epic

| Epic | Tên | Số story | Ưu tiên chính |
|---|---|---|---|
| E1 | Tài khoản và xác thực | 5 | Must |
| E2 | Người bán: gợi ý AI và đăng tin | 10 | Must |
| E3 | Người bán: quản lý tin và đơn bán | 4 | Should |
| E4 | Người mua: tìm kiếm, giỏ hàng và mua hàng | 8 | Must |
| E5 | Admin: quản trị và gỡ tin | 7 | Must / Should |
| E6 | Hệ thống AI | 5 | Must |
| E7 | Yêu cầu phi chức năng | 6 | Must / Should |
| E8 | Hồ sơ, đánh giá, nhắn tin, yêu thích, thông báo | 6 | Should |
| E9 | Pháp lý và quyền riêng tư | 1 | Must |

---|---|---|---|
| E1 | Tài khoản và xác thực | 5 | Must |
| E2 | Người bán: gợi ý AI và đăng tin | 9 | Must |
| E3 | Người bán: quản lý tin và đơn bán | 4 | Should |
| E4 | Người mua: tìm kiếm và mua hàng | 8 | Must |
| E5 | Admin: quản trị và kiểm duyệt | 6 | Must / Should |
| E6 | Hệ thống AI | 5 | Must |
| E7 | Yêu cầu phi chức năng | 6 | Must / Should |

---

## E1. Tài khoản và xác thực

### US-1.1 Đăng ký tài khoản (M)
Là **người dùng mới**, tôi muốn đăng ký tài khoản bằng email và mật khẩu và chọn vai trò người bán hoặc người mua, để dùng nền tảng.

**Tiêu chí chấp nhận**
- Cho email chưa tồn tại và mật khẩu hợp lệ, khi gửi đăng ký, thì tài khoản được tạo với trạng thái ACTIVE.
- Cho email đã tồn tại, khi đăng ký, thì báo lỗi rõ ràng và không tạo tài khoản mới.
- Mật khẩu lưu dưới dạng băm, không bao giờ lưu hay trả về bản gốc.
- Không cho tự đăng ký vai trò Admin.
- Phải tick đồng ý Điều khoản sử dụng và Chính sách quyền riêng tư (US-9.1); chưa tick thì không đăng ký được.

**Liên kết:** QA-SE2, US-9.1

### US-1.2 Đăng nhập (M)
Là **người dùng**, tôi muốn đăng nhập bằng email và mật khẩu, để truy cập chức năng theo vai trò của mình.

**Tiêu chí chấp nhận**
- Cho thông tin đúng, khi đăng nhập, thì nhận access token và refresh token.
- Cho thông tin sai, thì trả lỗi chung, không tiết lộ email có tồn tại hay không.
- Người dùng chỉ thấy và gọi được các chức năng đúng vai trò (RBAC).

### US-1.3 Khóa tạm khi đăng nhập sai nhiều lần (S)
Là **chủ hệ thống**, tôi muốn khóa tạm tài khoản sau 5 lần đăng nhập sai liên tiếp, để chống dò mật khẩu.

**Tiêu chí chấp nhận**
- Cho 5 lần sai liên tiếp, khi đăng nhập lần thứ 6, thì bị từ chối và báo thời gian chờ.
- Sau thời gian khóa, người dùng đăng nhập lại bình thường; đăng nhập đúng sẽ xóa bộ đếm.
- Mỗi lần khóa được ghi log.

**Liên kết:** QA-SE1

### US-1.4 Duy trì và làm mới phiên (S)
Là **người dùng**, tôi muốn phiên đăng nhập tự làm mới khi sắp hết hạn, để không bị đăng xuất giữa chừng khi đang đăng tin.

**Tiêu chí chấp nhận**
- Khi access token hết hạn và refresh token còn hạn, thì ứng dụng tự lấy token mới rồi gửi lại request đúng một lần.
- Khi refresh token hết hạn hoặc bị thu hồi, thì chuyển về trang đăng nhập và giữ nguyên bản nháp chưa lưu nếu có.

### US-1.5 Đăng xuất (S)
Là **người dùng**, tôi muốn đăng xuất, để người khác dùng chung thiết bị không truy cập được tài khoản của tôi.

**Tiêu chí chấp nhận**
- Khi đăng xuất, thì refresh token bị thu hồi và token cục bộ bị xóa.
- Trên mobile, token được lưu bằng Keychain/Keystore và bị xóa khi đăng xuất.

---

## E2. Người bán: gợi ý AI và đăng tin

### US-2.1 Tải ảnh sản phẩm (M)
Là **người bán**, tôi muốn tải lên từ 1 đến 5 ảnh sản phẩm từ máy hoặc chụp trực tiếp trên điện thoại, để AI dựa vào đó gợi ý thông tin.

**Tiêu chí chấp nhận**
- Chỉ chấp nhận ảnh JPEG, PNG, WEBP; kích thước tối đa theo chính sách; quá giới hạn thì báo lỗi rõ.
- Kiểm tra loại tệp theo nội dung thật, không chỉ theo phần mở rộng.
- Ảnh tải lên thành công hiển thị bản xem trước; có thể xóa hoặc đổi thứ tự trước khi gửi.
- Ảnh được lưu ở kho tệp riêng, trang chi tiết dùng bản thu nhỏ để tải nhanh.

**Liên kết:** UC-1, QA-P3, QA-SE

### US-2.2 Yêu cầu gợi ý từ AI và theo dõi tiến độ (M)
Là **người bán**, tôi muốn gửi ảnh cho AI và thấy tiến độ xử lý, để biết hệ thống đang làm gì thay vì nhìn màn hình trống.

**Tiêu chí chấp nhận**
- Cho ảnh hợp lệ, khi bấm "Nhờ AI gợi ý", thì hệ thống trả mã job trong tối đa 1 giây.
- Giao diện hiển thị tiến độ theo bước: nhận diện, tìm giá, định giá, soạn nội dung.
- Toàn bộ gợi ý hoàn tất trong tối đa 30 giây ở phân vị 90 (mục tiêu đề xuất).
- Người bán có thể rời trang và quay lại; job vẫn chạy và kết quả vẫn được giữ.

**Liên kết:** UC-1, QA-P1, BG-1

### US-2.3 Xem kết quả nhận diện sản phẩm (M)
Là **người bán**, tôi muốn xem AI nhận diện được danh mục, thương hiệu và mức độ hao mòn nào, để kiểm tra và chỉnh nếu sai.

**Tiêu chí chấp nhận**
- Kết quả hiển thị danh mục, thương hiệu, mức độ hao mòn kèm độ tin cậy.
- Người bán sửa được từng trường; thay đổi này được dùng khi tính lại giá.

### US-2.4 Xem khoảng giá đề xuất kèm độ tin cậy và nguồn (M)
Là **người bán**, tôi muốn thấy khoảng giá bán nhanh và khoảng giá tối ưu cùng độ tin cậy và các tin so sánh, để định giá có căn cứ thay vì cảm tính.

**Tiêu chí chấp nhận**
- Hiển thị hai khoảng giá: bán nhanh và tối ưu.
- Hiển thị độ tin cậy (ví dụ thanh phần trăm) và danh sách nguồn so sánh (tên nguồn, giá, tình trạng, liên kết).
- Khi dữ liệu so sánh ít hơn ngưỡng tối thiểu, hệ thống vẫn trả khoảng giá nhưng ghi rõ độ tin cậy thấp và có cảnh báo; không tự bịa số.
- Người bán đổi giá cuối bằng một thao tác.

**Liên kết:** UC-1, BG-2, QA-U1, QA-A2

### US-2.5 Xem và sửa nội dung bán hàng do AI soạn (M)
Là **người bán**, tôi muốn xem và chỉnh tiêu đề, mô tả, hashtag và giờ đăng gợi ý do AI soạn, để nội dung đúng ý mình.

**Tiêu chí chấp nhận**
- AI soạn sẵn tiêu đề, mô tả, hashtag và gợi ý giờ đăng.
- Người bán sửa tự do từng phần; hệ thống lưu cả bản AI và bản người bán sửa.
- Có nút "Tạo lại" để yêu cầu AI soạn bản khác mà không mất bản đang sửa.

**Liên kết:** UC-2, BG-3, QA-U2

### US-2.6 Xác nhận trước khi đăng (M)
Là **người bán**, tôi muốn phải xác nhận rõ ràng trước khi tin được đăng, để AI không bao giờ tự đăng thay tôi.

**Tiêu chí chấp nhận**
- Nút "Đăng bán" chỉ bật sau khi người bán tick ô xác nhận đã xem lại giá và nội dung.
- 100% tin đăng đều đi qua bước xác nhận này; không có đường nào để AI hay hệ thống tự đăng.
- Sau khi đăng, tin hiển thị công khai ngay trên nền tảng. Không có bước Admin duyệt trước; Admin chỉ gỡ sau nếu vi phạm (US-5.2).

**Liên kết:** UC-2, BC-6, QA-U2

### US-2.7 Đăng thủ công khi AI không khả dụng (M)
Là **người bán**, tôi muốn vẫn đăng được tin khi AI lỗi hoặc quá chậm, để việc bán hàng không bị chặn.

**Tiêu chí chấp nhận**
- Khi AI lỗi, hệ thống thử lại tự động tối đa 3 lần rồi báo người bán.
- Người bán chọn "Đăng thủ công" và nhập giá, nội dung bằng tay.
- Phần tìm kiếm, mua bán không bị ảnh hưởng khi AI lỗi.

**Liên kết:** QA-A1

### US-2.8 Xem lịch sử gợi ý (S)
Là **người bán**, tôi muốn xem lại các lần AI gợi ý trước đây cho tin của mình, để so sánh và học cách định giá.

**Tiêu chí chấp nhận**
- Danh sách lịch sử hiển thị thời gian, bản AI đề xuất và bản mình đã sửa.
- Chỉ chủ tin xem được lịch sử của tin đó.

**Liên kết:** UC-6

### US-2.9 Lưu bản nháp (S)
Là **người bán**, tôi muốn lưu bản nháp giữa các bước, để quay lại làm tiếp mà không mất dữ liệu.

**Tiêu chí chấp nhận**
- Tin ở trạng thái nháp được lưu khi người bán rời wizard.
- Mở lại wizard thì khôi phục đúng bước đang làm dở.

### US-2.10 Hạn mức gợi ý AI theo người dùng (M)
Là **người bán**, tôi muốn biết mình còn bao nhiêu lượt gợi ý AI, để chủ động dùng; và là **chủ hệ thống**, tôi muốn giới hạn số lượt, để không cạn hạn mức và chi phí Gemini.

**Tiêu chí chấp nhận**
- Mỗi người bán có hạn mức mặc định **10 lượt mỗi ngày** (đề xuất, nhóm chốt khi có dữ liệu Gemini), tính lại lúc 00:00 giờ Việt Nam.
- Mỗi job gợi ý, kể cả "Tạo lại", trừ 1 lượt. Job lỗi do hệ thống (AI lỗi sau khi thử lại) không trừ lượt.
- Giao diện hiển thị số lượt còn lại trước khi gửi ảnh.
- Hết lượt thì yêu cầu bị từ chối với mã 429 và thông báo "Bạn đã dùng hết lượt gợi ý hôm nay", kèm lựa chọn "Đăng thủ công".
- Cùng bộ ảnh trong 24 giờ trả lại kết quả đã lưu và không trừ lượt (cache, CN-6).
- Đếm lượt nguyên tử, hai yêu cầu đồng thời không vượt hạn mức.

**Liên kết:** UC-1, BC-3, CN-6, US-5.7

---

## E3. Người bán: quản lý tin và đơn bán

### US-3.1 Xem và chỉnh sửa tin đã đăng (S)
Là **người bán**, tôi muốn xem danh sách và sửa tin của mình, để cập nhật giá hoặc mô tả khi cần.

**Tiêu chí chấp nhận**
- Chỉ chủ tin được sửa hoặc ẩn tin của mình; người khác nhận lỗi 403.
- Sửa nội dung được ghi vào lịch sử.

**Liên kết:** QA-SE2

### US-3.2 Ẩn hoặc gỡ tin (S)
Là **người bán**, tôi muốn ẩn hoặc gỡ tin khi đã bán hoặc không muốn bán nữa, để không nhận thêm đơn.

**Tiêu chí chấp nhận**
- Tin bị gỡ không còn xuất hiện trong kết quả tìm kiếm.
- Tin đã bán (đã có đơn) không được sửa giá hay gỡ.

### US-3.3 Xem đơn bán hàng (S)
Là **người bán**, tôi muốn xem các đơn mua tin của mình và trạng thái từng đơn, để chuẩn bị giao hàng.

**Tiêu chí chấp nhận**
- Danh sách đơn hiển thị người mua, sản phẩm, số tiền, trạng thái.
- Người bán chỉ xem đơn thuộc tin của mình.

### US-3.4 Cập nhật trạng thái giao hàng (C)
Là **người bán**, tôi muốn đánh dấu đơn đang giao, để người mua biết tiến độ.

**Tiêu chí chấp nhận**
- Người bán chuyển đơn từ "đã thanh toán" sang "đang giao". Chuyển sang "hoàn tất" do người mua xác nhận đã nhận hàng (US-4.7).
- Chuyển trạng thái sai thứ tự bị từ chối; mỗi lần đổi trạng thái được ghi lại.

---

## E4. Người mua: tìm kiếm và mua hàng

### US-4.1 Tìm kiếm sản phẩm (M)
Là **người mua**, tôi muốn tìm sản phẩm theo từ khóa, để nhanh chóng thấy món mình cần.

**Tiêu chí chấp nhận**
- Kết quả trả về trong tối đa 500 ms ở phân vị 95 với truy vấn phổ biến (mục tiêu đề xuất).
- Hỗ trợ phân trang; cuộn tiếp vẫn nhanh khi có số lượng tin lớn.
- Không có kết quả thì hiển thị gợi ý đổi từ khóa.

**Liên kết:** UC-3, QA-P2

### US-4.2 Lọc theo danh mục, giá, tình trạng (M)
Là **người mua**, tôi muốn lọc kết quả theo danh mục, khoảng giá và tình trạng, để thu hẹp lựa chọn.

**Tiêu chí chấp nhận**
- Có thể kết hợp nhiều bộ lọc cùng lúc.
- Bộ lọc được giữ khi chuyển trang kết quả.

**Liên kết:** UC-3

### US-4.3 Xem chi tiết sản phẩm (M)
Là **người mua**, tôi muốn xem ảnh, giá, mô tả và tình trạng của sản phẩm, để quyết định mua.

**Tiêu chí chấp nhận**
- Nội dung chính hiện ra trong tối đa 2 giây trên mạng 4G (mục tiêu đề xuất).
- Ảnh phục vụ qua CDN, có bản thu nhỏ.
- Hiển thị thông tin người bán (liên kết tới hồ sơ, US-8.2) và các nút "Thêm vào giỏ", "Yêu thích", "Nhắn tin", "Báo cáo".

**Liên kết:** QA-P3

### US-4.4 Xem sản phẩm tương tự (C)
Là **người mua**, tôi muốn thấy các sản phẩm tương tự, để so sánh giá và lựa chọn.

**Tiêu chí chấp nhận**
- Trang chi tiết có mục sản phẩm tương tự dựa trên độ giống về nội dung.

### US-4.5 Giỏ hàng (M)
Là **người mua**, tôi muốn thêm sản phẩm vào giỏ hàng và xem lại giỏ, để mua một hoặc nhiều món cùng lúc.

**Tiêu chí chấp nhận**
- Thêm và xóa tin trong giỏ; giỏ lưu theo tài khoản và dùng được trên mọi thiết bị.
- Không thêm tin của chính mình, tin đã bán hoặc đã gỡ; một tin chỉ xuất hiện một lần trong giỏ.
- Giỏ **không giữ hàng**: khi mở giỏ hoặc thanh toán, tin nào đã bán hoặc đã gỡ được đánh dấu "không còn khả dụng" và bị loại.
- Giỏ hiển thị tổng số tiền theo giá hiện tại của máy chủ.

**Liên kết:** UC-4, PLAN

### US-4.6 Thanh toán (giả lập) (M)
Là **người mua**, tôi muốn bấm "Thanh toán" ở giỏ để hoàn tất việc mua ngay trên nền tảng.

**Tiêu chí chấp nhận**
- Khi bấm "Thanh toán", hệ thống tạo **một đơn "đã thanh toán" cho mỗi tin** còn bán trong giỏ (mỗi tin là một món hàng riêng, có trạng thái giao nhận riêng), đổi các tin đó sang "đã bán" và làm trống giỏ.
- Không có cổng thanh toán, không nhập thẻ, không xử lý tiền thật; không có hủy đơn, hoàn tiền, phí hay chi trả (ngoài phạm vi, BC-8).
- Thao tác idempotent: bấm hai lần hoặc gửi lặp yêu cầu (cùng idempotency key) chỉ tạo một bộ đơn.
- Hai người cùng mua một tin: chỉ một người thành công, người còn lại nhận thông báo "đã bán" và tin bị loại khỏi giỏ.
- Người bán không mua được tin của chính mình; chỉ thanh toán được giỏ của chính mình; giá lấy từ máy chủ.
- Người bán nhận thông báo có đơn mới (US-8.6).

**Liên kết:** UC-4, BC-4, BC-5, BC-8, QA-SE2, QA-SE3, QA-A3

### US-4.7 Theo dõi đơn và xác nhận nhận hàng (M)
Là **người mua**, tôi muốn xem trạng thái đơn và xác nhận khi đã nhận hàng, để biết tiến độ và hoàn tất giao dịch.

**Tiêu chí chấp nhận**
- Danh sách "Đơn của tôi" hiển thị trạng thái từng đơn: đã thanh toán, đang giao, hoàn tất.
- Khi đơn "đang giao", người mua bấm "Đã nhận hàng" để chuyển sang "hoàn tất".
- Người mua chỉ xem được đơn của mình.
- Sau khi đơn hoàn tất, người mua có thể đánh giá người bán (US-8.3).

### US-4.8 Báo cáo tin vi phạm (S)
Là **người mua**, tôi muốn báo cáo tin có dấu hiệu lừa đảo hoặc vi phạm, để nền tảng an toàn hơn.

**Tiêu chí chấp nhận**
- Chọn lý do và mô tả ngắn rồi gửi báo cáo.
- Báo cáo ở trạng thái "mở" và chuyển cho Admin xử lý.
- Một người dùng không gửi trùng nhiều báo cáo cho cùng một tin trong thời gian ngắn.

**Liên kết:** UC-5

---

## E5. Admin: quản trị và kiểm duyệt

### US-5.1 Xem và quản lý tài khoản (M)
Là **Admin**, tôi muốn xem danh sách người dùng và khóa hoặc mở khóa tài khoản, để kiểm soát người dùng vi phạm.

**Tiêu chí chấp nhận**
- Tìm kiếm người dùng theo email, vai trò, trạng thái.
- Khóa tài khoản có ghi lý do; người bị khóa không đăng nhập được.
- Mọi thao tác được ghi vào nhật ký.

**Liên kết:** UC-5, QA-SE2

### US-5.2 Gỡ và khôi phục tin đăng (M)
Là **Admin**, tôi muốn xem và gỡ tin vi phạm, để nền tảng không có nội dung xấu.

**Tiêu chí chấp nhận**
- Xem được nội dung tin, bản AI đề xuất và bản người bán sửa.
- Gỡ tin kèm lý do; tin gỡ biến mất khỏi tìm kiếm.
- Có thể khôi phục tin đã gỡ.
- Admin **không duyệt trước**: tin hiển thị ngay khi người bán đăng, Admin chỉ gỡ sau khi tin đã đăng. Tin đã bán không gỡ được (đơn đã tạo).

### US-5.3 Xử lý báo cáo vi phạm (M)
Là **Admin**, tôi muốn xem hàng đợi báo cáo và xử lý từng báo cáo, để phản hồi người dùng kịp thời.

**Tiêu chí chấp nhận**
- Danh sách báo cáo ở trạng thái mở, lọc theo thời gian và loại.
- Với mỗi báo cáo, chọn hành động: bỏ qua, cảnh báo, gỡ tin hoặc khóa người dùng; báo cáo chuyển sang "đã xử lý".

### US-5.4 Xem nhật ký thao tác quản trị (S)
Là **Admin**, tôi muốn xem nhật ký các thao tác quản trị, để truy vết khi có khiếu nại.

**Tiêu chí chấp nhận**
- Mỗi bản ghi có người thực hiện, hành động, đối tượng, thời gian.
- Nhật ký chỉ ghi thêm, không sửa hoặc xóa.

### US-5.5 Theo dõi sức khỏe hệ thống (S)
Là **Admin**, tôi muốn xem số liệu hệ thống (số tin, đơn, tỉ lệ lỗi AI, độ trễ), để phát hiện sự cố sớm.

**Tiêu chí chấp nhận**
- Bảng điều khiển hiển thị số liệu tổng quan và liên kết sang Grafana.
- Xác định được thành phần gây chậm trong tối đa 10 phút (mục tiêu đề xuất).

**Liên kết:** QA-O (đã đưa vào mục tiêu vận hành)

### US-5.6 Xem thống kê chất lượng gợi ý AI (C)
Là **Admin**, tôi muốn xem người bán thường sửa gì so với bản AI đề xuất, để đánh giá chất lượng AI.

**Tiêu chí chấp nhận**
- Thống kê tỉ lệ sửa giá, sửa tiêu đề, sửa mô tả dựa trên lịch sử gợi ý.

### US-5.7 Cấu hình hạn mức AI (S)
Là **Admin**, tôi muốn xem mức dùng AI và chỉnh hạn mức, để kiểm soát chi phí và hỗ trợ người dùng.

**Tiêu chí chấp nhận**
- Xem số lượt đã dùng theo người bán và tổng số lượt gọi AI theo ngày.
- Đổi hạn mức mặc định, và đặt hạn mức riêng cho một người bán.
- Mọi thay đổi được ghi vào nhật ký quản trị (US-5.4).

**Liên kết:** US-2.10, CN-6

---

## E6. Hệ thống AI

### US-6.1 Nhận diện sản phẩm từ ảnh (M)
Là **hệ thống AI**, tôi muốn nhận diện danh mục, thương hiệu và mức độ hao mòn từ ảnh, để làm đầu vào cho bước định giá.

**Tiêu chí chấp nhận**
- Trả về danh mục, thương hiệu, mức độ hao mòn kèm độ tin cậy.
- Đầu ra được kiểm tra theo schema; sai định dạng thì thử lại hoặc báo lỗi, không dùng dữ liệu hỏng.

**Liên kết:** QA-I3

### US-6.2 Thu thập giá sản phẩm tương tự (M)
Là **hệ thống AI**, tôi muốn thu thập giá của các sản phẩm tương tự từ nhiều nguồn, để có căn cứ đề xuất giá.

**Tiêu chí chấp nhận**
- Giới hạn tần suất theo từng nguồn và tuân điều khoản của nguồn.
- Nguồn lỗi hoặc đổi cấu trúc thì bị bỏ qua, dùng các nguồn còn lại.
- Dữ liệu giá được chuẩn hóa (tiền tệ, tình trạng) và loại tin trùng; lưu kèm nguồn.

**Liên kết:** BC-7, QA-A2

### US-6.3 Đề xuất khoảng giá kèm độ tin cậy (M)
Là **hệ thống AI**, tôi muốn đề xuất khoảng giá bán nhanh và tối ưu kèm độ tin cậy, để người bán chọn giá phù hợp.

**Tiêu chí chấp nhận**
- Loại giá bất thường trước khi tính; điều chỉnh theo mức độ hao mòn.
- Độ tin cậy phản ánh số mẫu, độ phân tán, số nguồn; mẫu quá ít thì độ tin cậy thấp.

### US-6.4 Soạn nội dung bán hàng (M)
Là **hệ thống AI**, tôi muốn soạn tiêu đề, mô tả, hashtag và gợi ý giờ đăng, để người bán tiết kiệm thời gian.

**Tiêu chí chấp nhận**
- Nội dung bằng tiếng Việt, dùng đúng thông tin đã nhận diện.
- Kết quả chỉ là đề xuất, không tự đăng.

### US-6.5 Truy cập dữ liệu chỉ qua Database Access Gateway (M)
Là **chủ hệ thống**, tôi muốn AI Service chỉ đọc và ghi dữ liệu qua Database Access Gateway, để không có đường truy cập CSDL trực tiếp từ AI.

**Tiêu chí chấp nhận**
- AI Service không có thông tin kết nối trực tiếp tới CSDL.
- Gateway xác thực dịch vụ gọi, chỉ cho phép các thao tác đã khai báo, kiểm tra tham số và ghi nhật ký.
- Khi Primary DB lỗi, Gateway chuyển sang đọc từ Backup DB; ghi vẫn chỉ vào Primary.

**Liên kết:** yêu cầu bổ sung của nhóm, QA-SE2, QA-A

---

## E7. Yêu cầu phi chức năng

### US-7.1 Chống bot và spam (M)
Là **chủ hệ thống**, tôi muốn chặn bot và request spam, để hệ thống và hạn mức AI không bị cạn.

**Tiêu chí chấp nhận**
- Cloudflare đứng trước hệ thống; Nginx giới hạn tần suất theo IP.
- Vượt giới hạn trả 429; người dùng hợp lệ không bị ảnh hưởng.

**Liên kết:** QA-SE1

### US-7.2 Chống truy cập trái quyền (M)
Là **chủ hệ thống**, tôi muốn mọi truy cập kiểm tra cả vai trò lẫn quyền sở hữu, để người dùng không xem hay sửa dữ liệu của người khác.

**Tiêu chí chấp nhận**
- Đổi mã trong URL sang tin hoặc đơn của người khác thì trả 403 và ghi log.
- Có kiểm thử tự động cho các trường hợp truy cập trái quyền.

**Liên kết:** QA-SE2

### US-7.3 Quan sát và truy vết (S)
Là **nhóm vận hành**, tôi muốn có số liệu, log có cấu trúc và mã truy vết xuyên các dịch vụ, để tìm lỗi nhanh.

**Tiêu chí chấp nhận**
- Backend mở /metrics và /healthz; Prometheus thu thập, Grafana hiển thị độ trễ, tỉ lệ lỗi, độ dài hàng đợi.
- Mỗi job AI có trace_id xuyên Backend và AI Service.

### US-7.4 Định dạng lỗi thống nhất (S)
Là **lập trình viên frontend**, tôi muốn mọi API trả lỗi cùng một định dạng, để xử lý lỗi một lần cho cả Web, Mobile, Admin.

**Tiêu chí chấp nhận**
- Lỗi gồm mã, thông điệp, request_id.
- API Client chung chuyển lỗi thành đối tượng lỗi chuẩn.

**Liên kết:** QA-I1

### US-7.5 Dễ đổi model AI và cổng thanh toán (S)
Là **nhóm phát triển**, tôi muốn đổi model AI hoặc thêm cổng thanh toán mà không sửa logic nghiệp vụ, để thích ứng khi nhà cung cấp thay đổi.

**Tiêu chí chấp nhận**
- Model AI nằm sau interface LLMProvider; thêm cổng thanh toán là thêm một lớp cài đặt PaymentProvider.
- Hoàn tất đổi model trong tối đa 1 ngày công; thêm cổng trong tối đa 3 ngày công (mục tiêu đề xuất).

**Liên kết:** QA-M1, QA-M2

### US-7.6 Sao lưu và khôi phục dữ liệu (S)
Là **chủ hệ thống**, tôi muốn có CSDL sao lưu đồng bộ với CSDL chính, để không mất dữ liệu và khôi phục được khi có sự cố.

**Tiêu chí chấp nhận**
- Primary đồng bộ liên tục sang Backup.
- Có quy trình khôi phục được thử ít nhất một lần trước khi demo.

---

## E8. Hồ sơ, đánh giá, nhắn tin, yêu thích, thông báo

### US-8.1 Quản lý hồ sơ cá nhân (S)
Là **người dùng**, tôi muốn cập nhật hồ sơ của mình, để người khác tin tưởng và để nhận hàng đúng địa chỉ.

**Tiêu chí chấp nhận**
- Sửa được tên hiển thị, ảnh đại diện, giới thiệu ngắn, số điện thoại (tùy chọn), khu vực hoặc địa chỉ nhận hàng.
- Email không đổi được; đổi mật khẩu cần mật khẩu hiện tại.
- Ảnh đại diện chỉ nhận JPEG, PNG, WEBP và được kiểm tra như ảnh sản phẩm.
- Chỉ chủ tài khoản sửa được hồ sơ của mình.

**Liên kết:** QA-SE2

### US-8.2 Xem hồ sơ công khai của người bán (S)
Là **người mua**, tôi muốn xem hồ sơ người bán, để quyết định có tin tưởng mua hay không.

**Tiêu chí chấp nhận**
- Hiển thị tên, ảnh, ngày tham gia, số tin đang bán, số đơn đã hoàn tất, điểm đánh giá trung bình và các đánh giá gần đây.
- Hiển thị danh sách tin đang bán của người bán.
- Không lộ email, số điện thoại, địa chỉ.

### US-8.3 Đánh giá người bán (S)
Là **người mua**, tôi muốn đánh giá người bán sau khi nhận hàng, để giúp người khác và khuyến khích bán uy tín.

**Tiêu chí chấp nhận**
- Chỉ người mua có đơn **hoàn tất** với người bán đó mới đánh giá được; mỗi đơn một đánh giá.
- Đánh giá gồm 1 đến 5 sao và nhận xét tối đa 500 ký tự.
- Điểm trung bình của người bán được cập nhật; người bán xem được đánh giá về mình.
- Admin ẩn được đánh giá vi phạm, có ghi nhật ký.

**Liên kết:** US-4.7

### US-8.4 Nhắn tin giữa người mua và người bán (S)
Là **người mua**, tôi muốn nhắn tin hỏi người bán về sản phẩm, để hiểu rõ trước khi mua.

**Tiêu chí chấp nhận**
- Nút "Nhắn tin" ở trang chi tiết mở hội thoại riêng cho mỗi cặp (tin, người mua); người bán trả lời trong cùng hội thoại.
- Tin nhắn dạng văn bản tối đa 1.000 ký tự (bản đầu chưa gửi tệp); tin mới hiện gần thời gian thực (SSE) và có số tin chưa đọc.
- Chỉ hai người trong hội thoại đọc được; truy cập hội thoại của người khác trả 403 và ghi log (QA-SE2).
- Giới hạn tần suất gửi để chống spam; tài khoản bị khóa không nhắn tin được.
- Không nhắn tin với chính mình.

**Liên kết:** QA-SE1, QA-SE2

### US-8.5 Yêu thích tin (S)
Là **người mua**, tôi muốn lưu tin yêu thích, để xem lại và so sánh sau.

**Tiêu chí chấp nhận**
- Bấm "Yêu thích" để thêm hoặc bỏ; danh sách yêu thích lưu theo tài khoản, đồng bộ giữa thiết bị.
- Tin đã bán hoặc đã gỡ vẫn nằm trong danh sách nhưng được đánh dấu "không còn khả dụng".

### US-8.6 Thông báo trong ứng dụng (S)
Là **người dùng**, tôi muốn nhận thông báo về việc liên quan đến mình, để không bỏ lỡ.

**Tiêu chí chấp nhận**
- Có thông báo khi: có đơn mới (người bán), đơn đang giao (người mua), có tin nhắn mới, tin bị Admin gỡ, gợi ý AI hoàn tất, có đánh giá mới.
- Đánh dấu đã đọc từng thông báo hoặc tất cả; số chưa đọc hiển thị trên chuông; thông báo mới hiện gần thời gian thực.
- Chỉ chủ tài khoản thấy thông báo của mình.

---

## E9. Pháp lý và quyền riêng tư

### US-9.1 Điều khoản sử dụng và Chính sách quyền riêng tư (M)
Là **người dùng**, tôi muốn đọc và đồng ý điều khoản và chính sách quyền riêng tư, để biết dữ liệu của mình được dùng thế nào.

**Tiêu chí chấp nhận**
- Có trang công khai "Điều khoản sử dụng" và "Chính sách quyền riêng tư", liên kết ở chân trang của web và trong màn hình đăng ký (nội dung: [TERMS-OF-SERVICE.md](TERMS-OF-SERVICE.md), [PRIVACY-POLICY.md](PRIVACY-POLICY.md)).
- Đăng ký phải tick đồng ý; hệ thống lưu phiên bản điều khoản và thời điểm đồng ý.
- Khi có phiên bản mới, người dùng phải đồng ý lại ở lần đăng nhập kế tiếp.
- Chính sách nêu rõ ảnh và nội dung gửi tới dịch vụ AI (Gemini), dữ liệu thu thập, thời gian lưu, quyền của người dùng và hàng hóa bị cấm.

**Liên kết:** BC-7

---

## 4. Kế hoạch ưu tiên

**Bản demo bắt buộc (Must):** E1 (đăng ký, đăng nhập), E2 (US-2.1 đến US-2.7, US-2.10), E4 (US-4.1 đến US-4.7), E5 (US-5.1 đến US-5.3), E6 (toàn bộ), E7 (US-7.1, US-7.2), E9 (US-9.1).

**Nên có (Should):** khóa tạm đăng nhập, làm mới phiên, đăng xuất, lịch sử gợi ý, bản nháp, quản lý tin và đơn bán, báo cáo vi phạm, nhật ký quản trị, cấu hình hạn mức AI, theo dõi hệ thống, quan sát, định dạng lỗi, sao lưu, toàn bộ E8 (hồ sơ, đánh giá, nhắn tin, yêu thích, thông báo).

**Nếu còn thời gian (Could):** cập nhật trạng thái giao hàng, sản phẩm tương tự, thống kê chất lượng AI.

## 5. Truy vết sang use case

| Use case (drivers) | Story |
|---|---|
| UC-1 Tạo gợi ý từ ảnh | US-2.1, US-2.2, US-2.3, US-2.4, US-2.10, US-6.1 đến US-6.4 |
| UC-2 Duyệt, sửa và đăng tin | US-2.5, US-2.6, US-2.7, US-2.9, US-3.1 |
| UC-3 Tìm kiếm và duyệt tin | US-4.1 đến US-4.4 |
| UC-4 Giỏ hàng, đặt mua, thanh toán giả lập | US-4.5, US-4.6, US-4.7, US-3.3, US-3.4 |
| UC-5 Admin gỡ tin, xử lý báo cáo | US-4.8, US-5.1 đến US-5.7 |
| UC-6 Xem lịch sử | US-2.8 |
| UC-7 Hồ sơ, đánh giá, nhắn tin, yêu thích | US-8.1 đến US-8.6 |
| UC-8 Hạn mức AI | US-2.10, US-5.7 |

Danh sách UC.01 đến UC.30 và liên hệ với story nằm trong [USE-CASE-SPECIFICATION.md](USE-CASE-SPECIFICATION.md).

## 6. Phạm vi, giả định và câu hỏi mở

**Ngoài phạm vi (đã chốt 2026-11-09):** cổng thanh toán thật (VNPay, MoMo), chi trả cho người bán, hoàn tiền, phí nền tảng, tranh chấp, hủy đơn, phí và đối tác vận chuyển, Admin duyệt tin trước khi đăng.

**Đã chốt:** thanh toán là bấm "Thanh toán" ở giỏ, đơn sinh ra ở trạng thái "đã thanh toán"; không có trạng thái "chờ thanh toán" hay "hủy". Giỏ hàng không giữ hàng.

**Còn mở:**
- Ngưỡng cụ thể (số ảnh tối đa, kích thước tệp, thời gian khóa tài khoản, số mẫu tối thiểu để định giá, hạn mức AI mặc định) cần nhóm chốt khi hiện thực.
- Đơn vị tiền tệ mặc định là VND; chưa xét đa tiền tệ.
- Nội dung điều khoản và quyền riêng tư là bản nháp, cần nhóm rà lại.
