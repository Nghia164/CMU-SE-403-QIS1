# Architectural Drivers

**Dự án:** Multi-Agent Platform for Automated Pricing and Sales Content Generation for the Second-hand Market
**Môn:** CMU-SE 403 – Group project
**Tài liệu:** System Overview và bộ Architectural Drivers

> Các con số trong "Số đo" là **mục tiêu đề xuất** của nhóm để làm căn cứ thiết kế và nghiệm thu. Chưa có đo đạc thực tế. Nhóm cần rà lại khi có dữ liệu thử nghiệm (đặc biệt độ trễ Gemini và tải thực).

---

## Phần 1. System Overview

### 1.1 Bài toán

Người bán đồ cũ tốn nhiều thời gian để chụp ảnh, tìm giá tham khảo và viết bài đăng. Họ thường định giá theo cảm tính nên bán quá rẻ (thiệt) hoặc quá đắt (ế). Người mua khó tin vào thông tin sản phẩm và giá.

### 1.2 Giải pháp

Một nền tảng chợ đồ cũ có **AI đề xuất, người bán quyết định**:

1. Người bán tải ảnh sản phẩm.
2. Hệ thống đa tác tử (multi-agent) nhận diện sản phẩm (danh mục, thương hiệu, mức độ hao mòn), tìm giá sản phẩm tương tự, đề xuất **khoảng giá bán nhanh** và **khoảng giá tối ưu** kèm độ tin cậy, rồi sinh tiêu đề, mô tả, hashtag và giờ đăng gợi ý.
3. Người bán xem lại, sửa và **xác nhận** thì tin mới được đăng.
4. Người mua tìm kiếm, xem, đặt mua và thanh toán **ngay trên nền tảng** (không chuyển sang nền tảng khác).
5. Admin quản lý tài khoản, hệ thống và xử lý báo cáo vi phạm.

### 1.3 Các bên liên quan (Stakeholders) và mối quan tâm

| Bên liên quan | Mối quan tâm chính |
|---|---|
| Người bán | Đăng nhanh, giá hợp lý, quyền sửa mọi thứ AI tạo ra |
| Người mua | Tin đáng tin, tìm nhanh, thanh toán an toàn |
| Admin | Kiểm soát tin vi phạm, quản lý người dùng, theo dõi hệ thống |
| Nhóm phát triển | Dễ xây, dễ thay đổi, dễ kiểm thử trong thời gian môn học |
| Giảng viên / người chấm | Kiến trúc có lý do rõ ràng, bám yêu cầu, demo chạy được |
| Nhà cung cấp bên thứ ba (Gemini, Supabase, Cloudflare) | Hệ thống gọi đúng giao thức, đúng hạn mức |

### 1.4 Ngữ cảnh hệ thống

```
Người bán / Người mua / Admin
      |  (Web Next.js, Admin React, Mobile React Native)
      v
Cloudflare (WAF, chống bot) -> Nginx -> Backend Go (Gin)
                                          |-- Supabase (Postgres, pgvector)
                                          |-- Redis (cache, hàng đợi job)
                                          |-- Cloudflare R2 (ảnh, video)
                                          v
                                     AI Service (Python, tách riêng)
                                          |-- Gemini (nhận diện, sinh nội dung)
                                          |-- Nguồn giá bên ngoài (cào dữ liệu)
Giám sát: Prometheus + Grafana
```

### 1.5 Nhân tố quyết định kiến trúc ở mức tổng quan

- **AI chạy chậm và không ổn định** (gọi Gemini, cào giá nhiều nguồn) nên phải tách khỏi backend và xử lý bất đồng bộ.
- **Không xử lý tiền thật** (thanh toán là thao tác giả lập), nhưng vẫn cần toàn vẹn đơn hàng và phân quyền chặt vì hệ thống giữ dữ liệu cá nhân và tin nhắn.
- **Người dùng giữ quyền quyết định cuối cùng** nên AI không bao giờ tự đăng hay tự đổi giá.
- **Phụ thuộc nhiều dịch vụ ngoài** nên phải chịu lỗi và dễ thay thế nhà cung cấp.

---

## Phần 2. Bộ Architectural Drivers

Bộ drivers gồm 5 nhóm: (A) mục tiêu kinh doanh, (B) yêu cầu chức năng có ý nghĩa kiến trúc, (C) thuộc tính chất lượng kèm kịch bản, (D) ràng buộc, (E) mối quan tâm kiến trúc. Mỗi mục đều có **lý do** vì sao nó định hình kiến trúc.

### A. Mục tiêu kinh doanh (Business Goals)

| ID | Mục tiêu | Lý do ảnh hưởng đến kiến trúc |
|---|---|---|
| BG-1 | Giảm thời gian tạo một tin đăng từ hàng chục phút xuống vài phút | Buộc luồng ảnh -> gợi ý phải nhanh và không làm người dùng phải chờ trước màn hình trống, dẫn đến xử lý bất đồng bộ và báo tiến độ |
| BG-2 | Giúp định giá có căn cứ, minh bạch | Đầu ra giá phải kèm nguồn và độ tin cậy, nên kiến trúc phải lưu bằng chứng (dữ liệu giá đã dùng) |
| BG-3 | Người dùng giữ quyền quyết định | Ràng buộc luồng nghiệp vụ: không có đường nào AI đăng trực tiếp, mọi đề xuất qua bước duyệt |
| BG-4 | Chợ khép kín: đăng, mua, thanh toán trên một nền tảng | Backend tự quản lý giỏ hàng và đơn hàng; thanh toán chỉ là thao tác giả lập nên tập trung vào toàn vẹn dữ liệu |
| BG-5 | Hoàn thành đúng hạn môn học với đội nhỏ | Ưu tiên công nghệ quen thuộc, dịch vụ managed (Supabase, R2, Vercel), tránh tự vận hành quá nhiều |

### B. Yêu cầu chức năng có ý nghĩa kiến trúc (Architecturally Significant Use Cases)

Không phải mọi chức năng đều định hình kiến trúc. Chỉ những chức năng dưới đây tác động mạnh đến cấu trúc.

| ID | Use case | Vì sao có ý nghĩa kiến trúc |
|---|---|---|
| UC-1 | **Tạo gợi ý từ ảnh:** người bán tải ảnh, AI trả về nhận diện, giá, nội dung | Là luồng đặc trưng nhất, chạy lâu, gọi nhiều dịch vụ ngoài, quyết định phải tách AI Service và dùng job bất đồng bộ |
| UC-2 | **Duyệt, sửa và đăng tin:** người bán sửa giá và nội dung rồi xác nhận | Đòi hỏi lưu bản nháp AI và bản người bán sửa riêng, kiểm soát trạng thái tin (nháp -> đã đăng -> ẩn/đã gỡ). **Không có bước Admin duyệt trước**: tin hiển thị ngay sau khi người bán xác nhận, Admin chỉ gỡ tin vi phạm sau đó |
| UC-3 | **Tìm kiếm và duyệt tin:** người mua lọc theo danh mục, giá, từ khóa | Lưu lượng đọc lớn nhất, cần cache và chỉ mục tìm kiếm |
| UC-4 | **Giỏ hàng, đặt mua và thanh toán giả lập:** người mua thêm tin vào giỏ rồi bấm "Thanh toán" | Cần tính nhất quán giữa giỏ, đơn và tin (mỗi tin chỉ bán một lần, hai người cùng mua thì một người thành công) và thao tác thanh toán idempotent; không xử lý tiền thật |
| UC-5 | **Admin kiểm duyệt và xử lý báo cáo** | Cần phân quyền chặt, nhật ký thao tác (audit log) |
| UC-6 | **Xem lịch sử gợi ý và tin đã đăng** | Cần lưu toàn bộ phiên gợi ý (đầu vào, đầu ra, bằng chứng) lâu dài |
| UC-7 | **Hồ sơ, đánh giá, nhắn tin, yêu thích:** tương tác giữa người mua và người bán | Dữ liệu cá nhân và tin nhắn cần kiểm tra quyền sở hữu chặt (QA-SE2); nhắn tin và thông báo cần đẩy gần thời gian thực (SSE) |
| UC-8 | **Hạn mức gợi ý AI theo người dùng** | Bảo vệ hạn mức và chi phí Gemini (BC-3, CN-6); phải đếm lượt nguyên tử và reset theo ngày |

### C. Thuộc tính chất lượng và kịch bản (Quality Attribute Scenarios)

Mỗi thuộc tính có **3 kịch bản**. Mỗi kịch bản theo cấu trúc: *Nguồn -> Kích thích -> Artifact -> Môi trường -> Phản hồi -> Số đo*, kèm **lý do** và **chiến thuật** (tactic) dự kiến. Trong bảng, cột "Kịch bản" gộp Nguồn, Kích thích, Artifact và Môi trường.

#### C1. Performance (Hiệu năng)

*Vì sao quan trọng:* trải nghiệm bán hàng bị quyết định bởi tốc độ. Phần AI vốn chậm nên cần quản lý độ trễ rõ ràng, và người mua rời đi nếu trang tải chậm.

| ID | Kịch bản | Phản hồi và Số đo | Lý do |
|---|---|---|---|
| QA-P1 | Người bán tải 1-5 ảnh để lấy gợi ý, trong giờ bình thường | Backend trả `job_id` trong **≤ 1 giây**; toàn bộ gợi ý (nhận diện, giá, nội dung) hoàn tất trong **≤ 30 giây** ở phân vị 90; có thông báo tiến độ | Đây là luồng chính (UC-1). Nếu backend đứng chờ AI thì API nghẽn. Trả `job_id` ngay giúp người dùng không thấy hệ thống "treo". |
| QA-P2 | Người mua tìm kiếm và lọc tin, 200 người dùng đồng thời | Trang kết quả phản hồi trong **≤ 500 ms** (p95) với truy vấn phổ biến nhờ cache | Tìm kiếm là thao tác đọc nhiều nhất (UC-3). Chậm là mất người mua, nên cần cache Redis và chỉ mục. |
| QA-P3 | Người mua mở trang chi tiết sản phẩm có ảnh, trên mạng di động 4G | Nội dung chính hiện ra trong **≤ 2 giây** (LCP); ảnh phục vụ qua CDN của R2/Cloudflare, có kích thước thu nhỏ | Trang chi tiết là nơi quyết định mua. Ảnh nặng là nguyên nhân chậm chính ở chợ đồ cũ, nên cần CDN và resize. |

*Chiến thuật:* xử lý bất đồng bộ, hàng đợi job, cache Redis, CDN, nén và resize ảnh, phân trang.

#### C2. Availability (Tính sẵn sàng) và Fault Tolerance

*Vì sao quan trọng:* hệ thống phụ thuộc nhiều dịch vụ ngoài có thể lỗi bất kỳ lúc nào. Chợ không thể ngừng chỉ vì AI hỏng.

| ID | Kịch bản | Phản hồi và Số đo | Lý do |
|---|---|---|---|
| QA-A1 | Gemini lỗi hoặc quá hạn mức khi người bán xin gợi ý | Job thử lại tự động (tối đa 3 lần, giãn cách tăng dần); nếu vẫn lỗi thì báo người bán và cho **đăng tin thủ công**; phần chợ (tìm, mua) **không bị ảnh hưởng** | Gemini ngoài tầm kiểm soát của nhóm. AI là tính năng bổ trợ, không được làm sập chức năng cốt lõi. |
| QA-A2 | Một nguồn giá bên ngoài không truy cập được hoặc đổi cấu trúc trang | Price Research Agent bỏ qua nguồn đó, dùng các nguồn còn lại; nếu thiếu dữ liệu thì trả khoảng giá với **độ tin cậy thấp** kèm cảnh báo, không bịa số | Cào dữ liệu vốn mong manh. Hạ cấp có kiểm soát tốt hơn là trả giá sai khiến người bán tin nhầm. |
| QA-A3 | Người mua bấm "Thanh toán" hai lần, mạng chập chờn làm gửi lại yêu cầu, hoặc hai người cùng mua một tin | Mỗi yêu cầu mang idempotency key nên chỉ tạo **một** đơn; tin chỉ bán một lần, người đến sau nhận thông báo "đã bán"; giỏ không bị mất; mục tiêu sẵn sàng phần chợ **≥ 99,5%** theo tháng | Thanh toán giả lập vẫn phải nhất quán, vì trùng đơn hoặc bán hai lần là lỗi nghiêm trọng nhất. |

*Chiến thuật:* retry có backoff, circuit breaker, graceful degradation, health check (`/healthz`), idempotency cho thanh toán, timeout cho mọi cuộc gọi ngoài.

#### C3. Security (Bảo mật)

*Vì sao quan trọng:* có tiền thật, dữ liệu cá nhân và nội dung do người dùng tải lên. Đây cũng là hệ thống công khai dễ bị bot tấn công.

| ID | Kịch bản | Phản hồi và Số đo | Lý do |
|---|---|---|---|
| QA-SE1 | Kẻ tấn công hoặc bot gửi hàng nghìn request/phút vào đăng nhập và API tìm kiếm | Cloudflare chặn bot; Nginx giới hạn tần suất; đăng nhập khóa tạm sau **5 lần sai**; dịch vụ hợp lệ vẫn đạt QA-P2 | Là lý do dự án đặt Cloudflare phía trước. Bot làm tốn tài nguyên và cạn hạn mức Gemini (tốn tiền). |
| QA-SE2 | Người dùng này cố truy cập hoặc sửa tin/đơn/lịch sử của người khác (đổi ID trong URL) | Mọi truy cập kiểm tra quyền theo vai trò **và** quyền sở hữu; trả 403; ghi log; **0** trường hợp rò rỉ trong kiểm thử | Hệ thống có 3 vai trò với quyền khác nhau. Lỗi phân quyền (IDOR) là lỗi phổ biến nhất ở ứng dụng dạng này. |
| QA-SE3 | Người dùng gọi API thanh toán cho giỏ của người khác, gửi lặp yêu cầu, hoặc sửa giá trong yêu cầu | Chỉ thanh toán được giỏ của chính mình; giá luôn lấy từ máy chủ; xử lý idempotent theo idempotency key; **không** lưu bất kỳ thông tin thẻ nào (không có nhập thẻ); ghi log mọi lần thanh toán | Dù không có tiền thật, sai sót ở đây làm sai đơn hàng và trạng thái tin. |

*Chiến thuật:* JWT + RBAC, kiểm tra quyền sở hữu, WAF và rate limit, mã hóa truyền tải (TLS), kiểm tra và quét file tải lên, bí mật lưu trong biến môi trường, không để lộ khóa API trong frontend.

#### C4. Modifiability (Khả năng thay đổi)

*Vì sao quan trọng:* nhiều thành phần phụ thuộc bên ngoài hay đổi (model AI, cổng thanh toán, nguồn giá) và nhóm sẽ phát triển song song nhiều phần.

| ID | Kịch bản | Phản hồi và Số đo | Lý do |
|---|---|---|---|
| QA-M1 | Nhóm muốn đổi model AI (từ Gemini sang model khác) hoặc nâng phiên bản | Chỉ sửa trong một adapter (`LLMProvider`); **không** sửa logic agent hay backend; hoàn tất trong **≤ 1 ngày công** | Model AI thay đổi rất nhanh về giá và chất lượng. Gắn chặt vào Gemini sẽ khiến việc đổi tốn kém. |
| QA-M2 | Thay thanh toán giả lập bằng cổng thật (ví dụ VNPay, MoMo) hoặc thêm cổng mới | Thêm một lớp triển khai `PaymentProvider`; **không** sửa luồng đơn hàng; hoàn tất trong **≤ 3 ngày công** | Dự án đã có hai cổng và dễ muốn thêm. Một interface chung tránh lặp mã và lỗi. |
| QA-M3 | Thêm một nguồn giá mới hoặc một agent mới (ví dụ agent kiểm tra hàng giả) vào pipeline | Agent đăng ký vào Orchestrator qua interface chung; các agent hiện có **không phải sửa**; có test riêng | Kiến trúc multi-agent có giá trị khi dễ mở rộng thêm agent. Đây cũng là điểm đặc thù của đề tài. |

*Chiến thuật:* adapter/interface cho dịch vụ ngoài, tách agent thành mô-đun độc lập, cấu hình qua biến môi trường, hợp đồng API (OpenAPI) làm ranh giới giữa các phần.

#### C5. Usability và Độ tin cậy của AI (Human-in-the-loop & Trust)

*Vì sao quan trọng:* giá trị của sản phẩm là AI hỗ trợ nhưng người dùng kiểm soát. Nếu người bán không tin hoặc không sửa được thì AI vô dụng.

| ID | Kịch bản | Phản hồi và Số đo | Lý do |
|---|---|---|---|
| QA-U1 | Người bán xem gợi ý giá của AI | Hiển thị khoảng giá bán nhanh và tối ưu, **độ tin cậy**, và **nguồn so sánh** (các tin tương tự); người bán sửa giá bằng một thao tác | Là mục tiêu BG-2 và BG-3. Giá không có căn cứ thì người bán không dám dùng. |
| QA-U2 | Người bán sửa tiêu đề, mô tả do AI sinh ra rồi đăng | **100%** tin đăng đều qua bước xác nhận của người bán; hệ thống lưu cả bản AI và bản đã sửa; có nút "tạo lại" | Ràng buộc nghiệp vụ cốt lõi. Lưu cả hai bản còn giúp đo chất lượng AI sau này. |
| QA-U3 | Người bán mới (chưa từng dùng) đăng tin đầu tiên | Hoàn thành từ lúc chụp ảnh đến đăng tin trong **≤ 5 phút** không cần hướng dẫn; kiểm thử với **≥ 5 người dùng** thử nghiệm đạt tỷ lệ hoàn thành **≥ 80%** | Mục tiêu BG-1 là giảm công sức. Giao diện phức tạp sẽ làm mất ưu thế. |

*Chiến thuật:* luồng từng bước, hiển thị độ tin cậy và nguồn, lưu bản nháp, cho sửa/tạo lại, báo tiến độ khi chờ AI.

### D. Ràng buộc (Constraints)

Ràng buộc là những quyết định đã cố định, kiến trúc **không được** thay đổi. Chia thành hai nhóm: ràng buộc kinh doanh (BC) và ràng buộc kỹ thuật (TC).

#### D1. Business Constraints (Ràng buộc kinh doanh)

| ID | Ràng buộc | Lý do tồn tại | Tác động đến kiến trúc |
|---|---|---|---|
| BC-1 | **Thời gian:** hoàn thành trong khoảng 10 tuần của môn học, có mốc demo cố định | Lịch học kỳ không thể kéo dài | Làm web trước, mobile sau cùng; ưu tiên dịch vụ managed và thành phần có sẵn; chỉ giữ phạm vi in-scope |
| BC-2 | **Nhân lực:** nhóm sinh viên nhỏ, kinh nghiệm không đồng đều giữa Go, Python, React | Điều kiện đồ án nhóm | Chia ranh giới theo mô-đun và hợp đồng API để làm song song; tránh công nghệ nhóm chưa quen |
| BC-3 | **Ngân sách thấp:** chủ yếu dùng gói miễn phí hoặc chi phí rất nhỏ (Supabase, R2, Vercel, Gemini) | Đồ án không có nguồn vốn | Chịu giới hạn hạn mức; phải cache kết quả AI, giới hạn số lần gợi ý, không tự vận hành hạ tầng đắt |
| BC-4 | **Mô hình chợ khép kín:** đăng bán, mua và thanh toán diễn ra trên chính nền tảng, không chuyển sang nền tảng khác | Yêu cầu sản phẩm đã chốt | Backend tự quản lý giỏ hàng, đơn hàng và trạng thái thanh toán giả lập, nên cần toàn vẹn dữ liệu (xem QA-A3, QA-SE3) |
| BC-5 | **Thanh toán giả lập:** người mua bấm "Thanh toán" là đơn chuyển sang đã thanh toán. Không tích hợp VNPay, MoMo | Phạm vi đồ án, không xử lý tiền thật (đã chốt 2026-11-09) | Đặt sau interface `PaymentProvider` (cài đặt giả lập) để sau này nối cổng thật mà không sửa luồng đơn (QA-M2) |
| BC-6 | **Người dùng giữ quyền quyết định cuối cùng:** AI chỉ đề xuất, người bán phải duyệt và có thể sửa | Nguyên tắc cốt lõi của sản phẩm | Không có đường nào để AI tự đăng hay tự đổi giá; mọi đề xuất qua bước xác nhận (QA-U2) |
| BC-7 | **Tuân thủ pháp lý:** cào dữ liệu giá phải theo điều khoản của nguồn; xử lý dữ liệu cá nhân theo quy định của Việt Nam; có Điều khoản sử dụng và Chính sách quyền riêng tư, người dùng đồng ý khi đăng ký | Tránh rủi ro pháp lý và bị chặn | Giới hạn tần suất cào, lưu nguồn, không thu thập dữ liệu cá nhân từ nguồn, chỉ lưu dữ liệu người dùng cần thiết, lưu phiên bản và thời điểm đồng ý (xem `TERMS-OF-SERVICE.md`, `PRIVACY-POLICY.md`) |
| BC-8 | **Ngoài phạm vi về tiền:** không chi trả cho người bán, không hoàn tiền, không hủy đơn, không phí nền tảng, không tranh chấp, không phí và đối tác vận chuyển | Giữ phạm vi trong thời gian môn học (đã chốt 2026-11-09) | Đơn chỉ có các trạng thái đã thanh toán, đang giao, hoàn tất; không có trạng thái hủy hay hoàn |

#### D2. Technical Constraints (Ràng buộc kỹ thuật)

| ID | Ràng buộc | Lý do tồn tại | Tác động đến kiến trúc |
|---|---|---|---|
| TC-1 | **Backend:** Go với framework Gin | Nhóm đã chọn vì hiệu năng và triển khai gọn | Cố định ngôn ngữ backend; thư viện phải có sẵn cho Go (Supabase, Redis, R2, Prometheus) |
| TC-2 | **Frontend:** Admin bằng React, Landing/web mua bán bằng Next.js, Mobile bằng React Native | Nhóm đã chọn; Next.js phù hợp SEO cho trang sản phẩm | Ba client dùng chung một API; chia sẻ kiểu dữ liệu qua OpenAPI |
| TC-3 | **AI Service:** Python, model Gemini, tách riêng khỏi backend | Hệ sinh thái AI mạnh nhất ở Python; tách để AI chậm không kéo backend chậm | Hai dịch vụ hai ngôn ngữ nên cần hợp đồng JSON có phiên bản; chịu hạn mức và độ trễ Gemini (QA-A1, QA-M1) |
| TC-4 | **Dữ liệu:** Supabase (Postgres, pgvector) làm CSDL; Redis làm cache và hàng đợi | Dịch vụ managed, có sẵn auth, pgvector cho tìm sản phẩm tương tự | Dùng SQL quan hệ; chịu giới hạn gói; phụ thuộc nhà cung cấp |
| TC-5 | **Lưu trữ tệp:** ảnh và video trên Cloudflare R2 | Rẻ, tương thích S3, gắn liền với Cloudflare | Ảnh nằm ngoài CSDL, truy cập qua presigned URL và CDN (QA-P3) |
| TC-6 | **Hạ tầng và đóng gói:** Docker; Nginx làm reverse proxy; Cloudflare phía trước; giám sát bằng Prometheus + Grafana | Nhóm đã chọn để bảo vệ và quan sát hệ thống | Backend và dịch vụ phải chạy được trong container và mở `/metrics`, `/healthz` |
| TC-7 | **Triển khai bằng Docker:** Backend, AI Service, Database Access Gateway, Redis, Nginx, Prometheus, Grafana chạy bằng docker-compose; frontend và tên miền trên Vercel (đã chốt 2026-11-09) | Pipeline AI chạy lâu, không hợp hàm serverless | Không bị giới hạn thời gian chạy của job; cần máy chủ (VPS/cloud) chạy Docker; Vercel chỉ phục vụ frontend |
| TC-8 | **Hạn mức dịch vụ ngoài:** Gemini, nguồn giá có giới hạn tốc độ và tính sẵn sàng | Ngoài tầm kiểm soát của nhóm | Phải có timeout, retry, circuit breaker và cách hạ cấp (QA-A1, QA-A2, QA-A3) |

### E. Mối quan tâm kiến trúc xuyên suốt (Architectural Concerns)

| ID | Mối quan tâm | Hướng xử lý dự kiến |
|---|---|---|
| CN-1 | Xác thực và phân quyền dùng chung cho 3 frontend | Một cơ chế JWT + RBAC tại backend, Supabase Auth làm nhà cung cấp danh tính |
| CN-2 | Xử lý lỗi và định dạng lỗi thống nhất | Một cấu trúc lỗi chung, mã lỗi chuẩn, áp dụng cho cả Go và Python |
| CN-3 | Nhất quán dữ liệu giữa đơn hàng, thanh toán và tồn kho tin | Giao dịch CSDL, idempotency key, máy trạng thái cho đơn hàng |
| CN-4 | Cấu hình và bí mật cho nhiều môi trường | Biến môi trường, không commit khóa (`.env.example` đã có) |
| CN-5 | Ghi log, đo đạc và truy vết | Log có cấu trúc, Prometheus metrics, `trace_id` xuyên dịch vụ |
| CN-6 | Quản lý hạn mức và chi phí gọi AI | Cache kết quả theo ảnh, **hạn mức gợi ý mỗi người bán mỗi ngày** (mặc định đề xuất 10 lượt, Admin chỉnh được), theo dõi chi phí |

---

## Phần 3. Ưu tiên hóa Drivers

Không thể tối ưu mọi thuộc tính cùng lúc. Bảng sau xếp hạng theo **mức quan trọng với bên liên quan** và **độ khó/rủi ro kiến trúc**. Ba thuộc tính đầu là **drivers chính** dẫn dắt thiết kế.

| Hạng | Thuộc tính | Quan trọng | Khó/Rủi ro | Lý do xếp hạng |
|---|---|---|---|---|
| 1 | Performance (phần AI bất đồng bộ) | Cao | Cao | Quyết định việc tách AI Service, hàng đợi job và cache. Sai ở đây phải thiết kế lại cả hệ thống |
| 2 | Security (phân quyền, quyền riêng tư, chống bot) | Cao | Cao | Có dữ liệu cá nhân và tin nhắn; lỗi gây mất uy tín và rủi ro pháp lý |
| 3 | Availability / Fault Tolerance (chịu lỗi dịch vụ ngoài) | Cao | Trung bình-Cao | Phụ thuộc Gemini, nguồn giá, Redis và CSDL; cần thiết kế hạ cấp có kiểm soát |
| 4 | Modifiability | Trung bình | Trung bình | Quan trọng cho việc làm nhóm song song và thay dịch vụ ngoài; xử lý bằng interface và hợp đồng API |
| 5 | Usability và độ tin cậy của AI | Cao | Trung bình | Tạo ra giá trị sản phẩm, nhưng chủ yếu giải quyết ở tầng giao diện và luồng nghiệp vụ hơn là cấu trúc |

### Các đánh đổi chính (Trade-offs)

- **Tốc độ AI và chi phí:** cache và giới hạn số lần gợi ý giảm chi phí nhưng có thể trả kết quả cũ. Chấp nhận để bảo vệ hạn mức Gemini.
- **Tách AI Service và độ phức tạp:** hai dịch vụ, hai ngôn ngữ làm tăng công tích hợp và vận hành, đổi lại bảo vệ hiệu năng của backend (QA-P1).
- **Bảo mật và trải nghiệm:** khóa tài khoản, giới hạn tần suất có thể gây phiền cho người dùng thật; chọn ngưỡng đủ rộng.
- **Bất đồng bộ và tính đơn giản:** job bất đồng bộ phức tạp hơn gọi đồng bộ, nhưng gọi đồng bộ không đạt QA-P1.

## Phần 4. Truy vết sang quyết định kiến trúc

| Quyết định kiến trúc | Drivers liên quan |
|---|---|
| Tách AI Service khỏi Backend, giao tiếp bất đồng bộ qua job | QA-P1, QA-A1, BG-1 |
| Cloudflare + Nginx rate limit phía trước; hạn mức AI theo người dùng | QA-SE1, CN-6 |
| Redis cache và hàng đợi | QA-P2, QA-P3, CN-6 |
| Ảnh/video trên R2 + CDN | QA-P3 |
| Interface `LLMProvider`, `PaymentProvider`, agent đăng ký vào Orchestrator | QA-M1, QA-M2, QA-M3, TC-3, BC-5 |
| Hợp đồng OpenAPI và JSON có phiên bản | QA-M3, TC-2, TC-3 |
| Thanh toán giả lập idempotent, kiểm tra quyền sở hữu giỏ và đơn | QA-SE3, QA-A3, CN-3 |
| Prometheus + Grafana, trace ID, log có cấu trúc | CN-5 |
| Lưu cả bản AI và bản người bán sửa; hiển thị độ tin cậy và nguồn | QA-U1, QA-U2, BG-2, BG-3 |
