# Diagrams của hệ thống

**GROUP INFORMATION**

**Group name:** Group 2

| **No.** | **Full Name** | **Student ID** | **Contribution (%)** |
| ------------- | ------------------- | -------------------- | -------------------------- |
| 1             | Lê Đình Nghĩa   | 29211156998          | 100%                       |
| 2             | Lê Văn Nghĩa     | 29211153918          | 100%                       |

**PROJECT TITLE**

**Project:** Multi-Agent Platform for Automated Pricing and Sales Content Generation for the Second-hand Market

**Course:** CMU-SE 403 QIS1 – Group project

---

## Giới thiệu

Tài liệu này tập hợp toàn bộ sơ đồ thiết kế của dự án **Multi-Agent Platform for Automated Pricing and Sales Content Generation for the Second-hand Market**, theo thứ tự từ tổng quan đến chi tiết: ai dùng hệ thống và làm gì (use case), hệ thống gồm những khối nào (C4 mức 1 đến 4), dữ liệu được lưu ra sao (ERD), các khái niệm nghiệp vụ liên hệ thế nào (sơ đồ lớp) và từng use case diễn ra như thế nào (Activity, Sequence). Dưới mỗi hình từ mục 1 đến mục 7 có phần giải thích từng thành phần và vai trò của nó; mục 8 chỉ có hình.

**Cách đọc.** Nên đọc theo thứ tự các mục. Một thành phần chỉ được giải thích ở lần đầu xuất hiện; các hình sau chỉ giải thích phần mới và ghi rõ thành phần nào đã được giải thích ở đâu (ví dụ "đã nêu ở Hình 3").

### Tóm tắt nội dung

| Mục | Sơ đồ | Trả lời câu hỏi | Số hình |
|---|---|---|---|
| 1 | Use Case | Ai làm được gì với hệ thống? | 1 |
| 2 | C4 mức 1: System Context | Hệ thống nằm trong môi trường nào, liên hệ với ai? | 1 |
| 3 | C4 mức 2: Container | Hệ thống gồm những ứng dụng và kho dữ liệu nào? | 1 |
| 4 | C4 mức 3: Component | Bên trong từng ứng dụng có những mô-đun nào? | 6 |
| 5 | C4 mức 4: Code | 18 chức năng quan trọng được cài đặt bằng những lớp nào? | 19 |
| 6 | ERD | Cơ sở dữ liệu có những bảng, cột, quan hệ nào? | 2 |
| 7 | Sơ đồ lớp | Các khái niệm nghiệp vụ liên hệ với nhau ra sao? | 4 |
| 8 | Activity, Sequence của use case | Từng use case diễn ra từng bước như thế nào? | 60 |
| | **Tổng** | | **94** |

### Thuật ngữ và mã tham chiếu

| Thuật ngữ | Ý nghĩa |
|---|---|
| CSDL | Cơ sở dữ liệu. |
| Container (C4) | Ứng dụng hoặc kho dữ liệu chạy riêng, triển khai độc lập (không phải container Docker). |
| Component (C4) | Mô-đun hoặc nhóm lớp mã bên trong một container. |
| RBAC | Phân quyền theo vai trò (Admin, Người bán, Người mua). |
| DTO | Cấu trúc dữ liệu hai thành phần trao đổi với nhau. |
| SSE | Cơ chế máy chủ đẩy thông báo thời gian thực tới trình duyệt. |
| QA-xx, BG-x, BC-x, TC-x, CN-x | Mã trong tài liệu Architectural Drivers: thuộc tính chất lượng (QA), mục tiêu kinh doanh (BG), ràng buộc kinh doanh (BC), ràng buộc kỹ thuật (TC), mối quan tâm xuyên suốt (CN). Ví dụ QA-P1 là hiệu năng của luồng gợi ý AI. |
| UC.xx | Mã use case trong tài liệu Use Case Specification. |

---
## 1. Sơ đồ Use Case

![Hình 1. Sơ đồ Use Case của hệ thống](png/01-use-case_p01.png)

*Hình 1. Sơ đồ Use Case của hệ thống*

#### Giải thích Hình 1

**Các actor (người dùng và hệ thống ngoài)**

- **Người bán (Seller):** người đăng bán đồ cũ. Dùng AI để có gợi ý giá và nội dung, rồi tự duyệt, sửa và đăng.
- **Người mua (Buyer):** người tìm kiếm, thêm vào giỏ, thanh toán (giả lập), nhận hàng, đánh giá, nhắn tin và báo cáo vi phạm.
- **Admin:** người vận hành nền tảng. Không duyệt tin trước khi đăng; chỉ gỡ, khôi phục tin vi phạm, xử lý báo cáo, khóa tài khoản, đặt hạn mức AI và giám sát hệ thống.
- **AI Agents (Multi-Agent):** actor hệ thống (không phải người) đại diện cho nhóm tác tử AI. Chúng thực hiện bốn tác vụ nằm ở cột "Các tác vụ do AI thực hiện".

**Use case của người bán (cột trái, xanh dương)**

- **Tải ảnh và yêu cầu gợi ý (có hạn mức AI):** người bán gửi 1 đến 5 ảnh để AI phân tích. Mỗi người bán có số lượt gợi ý tối đa mỗi ngày (bảo vệ chi phí Gemini). Use case này «include» bốn tác vụ AI ở cột phải, nghĩa là chạy nó thì cả bốn bước luôn chạy.
- **Duyệt và chỉnh sửa gợi ý (giá, nội dung):** người bán xem hai khoảng giá, độ tin cậy, nguồn so sánh, tiêu đề, mô tả; sửa tay hoặc bấm "Tạo lại". Đây là bước bắt buộc, vì AI chỉ đề xuất.
- **Đăng bán sản phẩm:** xác nhận cuối cùng để tin hiển thị công khai. «include» Duyệt và chỉnh sửa: không thể đăng mà bỏ qua bước duyệt. Không có bước Admin duyệt trước.
- **Quản lý tin đăng:** sửa, ẩn, hiện lại, gỡ tin của mình (tin đã bán thì khóa).
- **Xem lịch sử gợi ý:** xem lại các lần AI đề xuất cho từng tin (bản AI và bản người bán đã sửa).
- **Quản lý đơn bán hàng:** thấy đơn mới, đánh dấu "đang giao".

**Tác vụ do AI thực hiện (cột phải, vàng)**

- **Nhận diện sản phẩm từ ảnh:** xác định danh mục, thương hiệu, mức độ hao mòn kèm độ tin cậy.
- **Thu thập giá sản phẩm tương tự:** lấy giá các tin cùng loại từ nguồn nội bộ và nguồn ngoài.
- **Đề xuất khoảng giá nhanh / tối ưu + độ tin cậy:** hai khoảng giá (bán nhanh và bán được giá cao) có căn cứ; thiếu dữ liệu thì không bịa số.
- **Sinh tiêu đề, mô tả, hashtag, giờ đăng:** nội dung bán hàng bằng tiếng Việt cho người bán chỉnh.

**Use case chung và hồ sơ (cột giữa, vàng và tím)**

- **Đăng ký / Đăng nhập:** tạo tài khoản, xác thực. «include» **Xem và đồng ý điều khoản, quyền riêng tư**: khi đăng ký luôn phải đồng ý (ô tick không được chọn sẵn) và hệ thống lưu phiên bản, thời điểm đồng ý.
- **Quản lý hồ sơ cá nhân:** sửa tên, số điện thoại, địa chỉ, giới thiệu.
- **Xem hồ sơ và đánh giá người bán:** trang công khai của người bán với điểm đánh giá; «extend» Xem chi tiết sản phẩm (người mua bấm từ trang tin).
- **Nhắn tin mua bán:** hội thoại giữa người mua và người bán quanh một tin; «extend» Xem chi tiết.
- **Quản lý yêu thích:** lưu tin để xem sau; «extend» Xem chi tiết.
- **Xem thông báo:** đơn mới, tin nhắn, tin bị gỡ…
- **Quản lý hạn mức AI:** Admin đặt hạn mức mặc định và riêng cho từng người bán.

**Use case của người mua (hàng dưới, xanh lá)**

- **Tìm kiếm và lọc sản phẩm:** từ khóa (có hoặc không dấu), danh mục, khoảng giá, tình trạng, sắp xếp, phân trang.
- **Xem chi tiết sản phẩm:** ảnh, giá, mô tả, tin tương tự, người bán. Là "điểm gốc" của ba «extend» (hồ sơ, nhắn tin, yêu thích) và của Báo cáo tin vi phạm.
- **Báo cáo tin vi phạm:** «extend» Xem chi tiết; gửi lý do cho Admin.
- **Quản lý giỏ hàng:** thêm, xóa tin. Giỏ không giữ hàng.
- **Thanh toán đơn hàng (giả lập):** «include» Quản lý giỏ hàng (thanh toán luôn lấy từ giỏ). Bấm "Thanh toán" là tạo đơn ở trạng thái đã thanh toán, không có cổng thanh toán thật.
- **Theo dõi đơn hàng và xác nhận nhận hàng:** theo dõi đơn đang giao và bấm "Đã nhận hàng" để hoàn tất, sau đó có thể đánh giá.

**Use case của Admin (cột phải dưới, đỏ)**

- **Quản lý tài khoản:** tìm, khóa (kèm lý do bắt buộc), mở khóa.
- **Gỡ và khôi phục tin đăng:** kiểm soát sau khi đăng, kèm lý do; người bán được thông báo.
- **Xử lý báo cáo vi phạm:** xem hàng đợi báo cáo, chọn bỏ qua, cảnh báo, gỡ tin hoặc khóa người dùng.
- **Giám sát hệ thống:** số liệu, nhật ký thao tác quản trị, liên kết sang Grafana.
- **Quản lý hạn mức AI:** như mô tả ở trên.

## 2. C4 mức 1: System Context

![Hình 2. C4 mức 1: System Context](png/02-c4-system-context_p01.png)

*Hình 2. C4 mức 1: System Context*

#### Giải thích Hình 2

**Ba loại hộp**

- **Person (hộp xanh đậm):** một vai trò người dùng. Có ba: Người bán, Người mua, Admin. Mỗi hộp ghi ngắn họ làm gì với hệ thống.
- **Software System (hộp xanh dương lớn):** chính hệ thống nhóm xây dựng, "Nền tảng chợ đồ cũ có AI hỗ trợ". Mô tả trong hộp tóm tắt phạm vi: web và mobile cho đăng bán, tìm kiếm, giỏ hàng, thanh toán giả lập; hệ thống đa tác tử AI nhận diện sản phẩm, đề xuất giá, sinh nội dung; AI chỉ đề xuất, người bán quyết định; Admin chỉ gỡ sau khi đăng.
- **External System (hộp xám tím):** hệ thống ngoài mà nhóm không sở hữu nhưng phụ thuộc. Có hai:
  - **Google Gemini API:** mô hình AI bên ngoài, dùng để nhận diện sản phẩm từ ảnh và sinh tiêu đề, mô tả, hashtag.
  - **Nguồn dữ liệu giá bên ngoài:** các trang hoặc chợ đồ cũ công khai, nơi lấy giá sản phẩm tương tự (nhóm chỉ dùng nguồn được phép theo điều khoản).

## 3. C4 mức 2: Container

![Hình 3. C4 mức 2: Container](png/03-c4-container_p01.png)

*Hình 3. C4 mức 2: Container*

#### Giải thích Hình 3

**Container** là một ứng dụng hoặc kho dữ liệu chạy riêng, triển khai độc lập (không phải container Docker). Ba Person, Gemini và nguồn giá đã giải thích ở Hình 2.

**Lớp giao diện (client)**

- **Web App (Landing + mua bán)** [Next.js, Vercel]: giao diện web cho người bán và người mua. Next.js cho phép dựng trang phía máy chủ nên trang sản phẩm tốt cho SEO. Chạy trên Vercel.
- **Mobile App** [React Native]: ứng dụng di động (chụp ảnh, đăng bán, mua hàng, thông báo đẩy).
- **Admin App** [Next.js, Vercel]: giao diện quản trị (tài khoản, quản lý tin gỡ/khôi phục, báo cáo, hạn mức AI, nhật ký).

**Lớp biên và nghiệp vụ**

- **Edge Gateway (WAF + Reverse Proxy)** [Cloudflare, Nginx]: cửa vào duy nhất từ Internet. Cloudflare chặn bot, spam; Nginx giới hạn tần suất theo IP (trả 429) và chuyển tiếp request hợp lệ vào Backend. Mọi client đều đi qua đây, không gọi thẳng Backend.
- **Backend API** [Go, Gin, Docker]: lõi nghiệp vụ. Xác thực, phân quyền, tin đăng, tìm kiếm, giỏ hàng, thanh toán giả lập, đơn hàng, hồ sơ, đánh giá, nhắn tin, thông báo realtime (SSE), hạn mức AI. Quan trọng: khi người bán xin gợi ý, Backend **chỉ tạo job và trả `job_id`**, không chạy AI nặng.
- **AI Service (Multi-Agent)** [Python, Gemini, Docker]: dịch vụ riêng chạy các agent (Vision, Price Research, Pricing, Content) cùng Orchestrator, xử lý bất đồng bộ. **Không có chuỗi kết nối CSDL**.
- **Cache và Job Queue** [Redis]: vừa là cache kết quả vừa là hàng đợi job AI và nơi giữ trạng thái job; cũng dùng cho giới hạn tần suất.
- **Object Storage** [Cloudflare R2]: lưu ảnh và video sản phẩm (tương thích S3). CSDL chỉ giữ khóa tệp.

**Lớp dữ liệu**

- **Primary Database** [Supabase Postgres + pgvector]: CSDL chính (người dùng, tin, đơn, lịch sử gợi ý); pgvector lưu vector để tìm tin tương tự.
- **Database Access Gateway** [REST, Go]: **cổng duy nhất** để AI Service chạm dữ liệu. Xác thực dịch vụ gọi, giới hạn quyền, kiểm tra dữ liệu, chỉ chạy truy vấn đã định nghĩa trước; khi Primary lỗi thì chuyển đọc sang Backup.
- **Backup Database** [Postgres replica] (hình nét đứt): bản sao đồng bộ liên tục từ Primary; dùng đọc dự phòng và khôi phục.

## 4. C4 mức 3: Component

### 4.1 Backend API

![Hình 4.1. C4 mức 3 – Backend API](png/04-c4-component_p01.png)

*Hình 4.1. C4 mức 3 – Backend API*

#### Giải thích Hình 4.1

**Component** là một mô-đun hoặc nhóm lớp mã bên trong một container; các hộp ngoài khung nét đứt là container khác đã nêu ở Hình 3.

**Các component**

- **HTTP Router and Middleware** [Gin]: điểm vào mọi request. Định tuyến REST, CORS, gán request ID, ghi log truy cập, giới hạn tần suất, chuẩn hóa định dạng lỗi (cùng một cấu trúc lỗi cho Web, Mobile, Admin).
- **Auth and RBAC Module** [JWT]: xác thực token và **phân quyền theo vai trò** (Admin, Người bán, Người mua) cộng với **kiểm tra quyền sở hữu** (người này không sửa được tin hay đơn của người khác). RBAC là Role-Based Access Control.
- **Media Module**: cấp URL ký sẵn để client tải ảnh thẳng lên R2, kiểm tra tệp, thu nhỏ ảnh để tải nhanh.
- **AI Job Module**: tạo job gợi ý từ ảnh, trả `job_id` ngay, theo dõi trạng thái và nhận kết quả AI.
- **Listing and Search Module**: vòng đời tin (nháp, đã đăng, ẩn, đã gỡ, đã bán), lưu riêng bản AI và bản người bán sửa, tìm kiếm và lọc. Tin hiển thị ngay khi người bán xác nhận.
- **Admin Module**: quản lý tài khoản, gỡ/khôi phục tin, xử lý báo cáo, hạn mức AI, nhật ký thao tác chỉ ghi thêm (không sửa, không xóa).
- **Cart, Checkout and Order Module**: giỏ hàng, thanh toán giả lập **idempotent** (gửi lặp cùng khóa chỉ tạo một đơn), một đơn cho mỗi tin; đơn đi qua đã thanh toán → đang giao → hoàn tất.
- **Payment Provider** [interface `PaymentProvider`]: ranh giới để cắm cổng thanh toán. Hiện chỉ có cài đặt giả lập (Demo), không gọi ra ngoài; sau này thêm cổng thật chỉ thêm một cài đặt.
- **Interaction Module**: hồ sơ, đánh giá, nhắn tin, yêu thích, thông báo SSE.
- **Job Queue Client** [Redis client]: đẩy job AI vào hàng đợi và đọc trạng thái job.
- **Data Access Layer (Repository)**: tầng duy nhất nói chuyện với Postgres: truy vấn tham số hóa, giao dịch, cache-aside qua Redis. Các mô-đun nghiệp vụ không viết SQL trực tiếp.

### 4.2 AI Service

![Hình 4.2. C4 mức 3 – AI Service](png/04-c4-component_p02.png)

*Hình 4.2. C4 mức 3 – AI Service*

#### Giải thích Hình 4.2

> *Lưu ý:* Edge, Redis, R2, Gateway, Gemini, nguồn giá đã giải thích ở Hình 3.

- **Job Consumer (Queue Worker):** vòng lặp lấy job từ hàng đợi Redis, cập nhật trạng thái (đang chạy, xong, lỗi), thử lại có giãn cách khi lỗi tạm.
- **Orchestrator:** nhạc trưởng của pipeline. Chạy lần lượt Vision → Price Research → Pricing → Content, ghi tiến độ từng bước, áp timeout, quyết định bước nào lỗi thì cả job lỗi hay chỉ cảnh báo.
- **Vision Agent:** nhìn ảnh để nhận diện danh mục, thương hiệu, mức độ hao mòn.
- **Price Research Agent:** thu thập giá sản phẩm tương tự và chuẩn hóa.
- **Pricing Agent:** tính khoảng giá bán nhanh và khoảng giá tối ưu kèm độ tin cậy và nguồn tham chiếu.
- **Content Agent:** sinh tiêu đề, mô tả, hashtag, giờ đăng gợi ý.
- **Media Fetcher:** tải ảnh sản phẩm từ lưu trữ để đưa cho Vision Agent.
- **Price Source Connectors:** các bộ nối tới nguồn giá, có giới hạn tần suất, cache, tự bỏ nguồn đang lỗi.
- **LLM Provider Adapter** [interface `LLMProvider`]: mọi lời gọi mô hình đi qua một interface; đổi model chỉ sửa tại đây và đầu ra luôn được kiểm tra theo schema.
- **Database Client:** chỉ gọi Database Access Gateway, tuyệt đối không mở kết nối CSDL.

### 4.3 Database Access Gateway

![Hình 4.3. C4 mức 3 – Database Access Gateway](png/04-c4-component_p03.png)

*Hình 4.3. C4 mức 3 – Database Access Gateway*

#### Giải thích Hình 4.3

Gateway là lớp bảo vệ giữa AI Service và dữ liệu. Các component, theo thứ tự một request đi qua:

- **API Layer** [REST/gRPC]: nhận request từ AI Service qua TLS và ánh xạ sang một thao tác dữ liệu đã được định nghĩa (không có đường "chạy SQL bất kỳ").
- **Service Authentication and Authorization** [mTLS, service token]: xác định dịch vụ nào đang gọi và chỉ cho phép thao tác, bảng nằm trong danh sách cho phép (ví dụ dịch vụ chỉ-đọc không ghi được).
- **Request Validator:** kiểm tra tham số theo schema, giới hạn kích thước, loại bỏ trường lạ.
- **Query Service (Parameterized Repository):** chạy truy vấn tham số hóa đã khai báo sẵn, nên không có nguy cơ SQL injection từ AI Service.
- **Connection Pool and Failover Manager:** giữ kết nối, kiểm tra sức khỏe, dùng circuit breaker. Ghi luôn vào Primary; đọc chuyển sang Backup khi Primary lỗi.
- **Audit Logger:** ghi nhật ký mọi truy cập (ai, thao tác gì, lúc nào, kết quả).

Primary và Backup Database đã giải thích ở Hình 3.

### 4.4 Web App

![Hình 4.4. C4 mức 3 – Web App](png/04-c4-component_p04.png)

*Hình 4.4. C4 mức 3 – Web App*

#### Giải thích Hình 4.4

- **App Shell and Routing** [Next.js App Router]: khung trang, điều hướng, dựng phía máy chủ (SEO) và chặn route theo vai trò.
- **Auth and Session Manager:** đăng ký, đăng nhập, lưu phiên, làm mới token, chuyển hướng theo vai trò.
- **Seller Listing Wizard:** quy trình đăng bán nhiều bước: tải ảnh, chờ AI (hỏi trạng thái định kỳ), xem giá cùng độ tin cậy và nguồn, duyệt/sửa rồi đăng.
- **Search and Browse UI:** tìm kiếm, bộ lọc, danh sách và trang chi tiết (SSR để tốt cho SEO).
- **Cart, Checkout and Orders UI:** giỏ hàng, thanh toán giả lập bằng một nút, theo dõi đơn, "Đã nhận hàng", đánh giá.
- **API Client** [sinh từ OpenAPI]: **điểm duy nhất** giao diện gọi Backend: gắn token, xử lý lỗi theo định dạng chuẩn, thử lại khi lỗi mạng. Một hợp đồng OpenAPI dùng chung cho Web, Mobile và Admin.

### 4.5 Mobile App

![Hình 4.5. C4 mức 3 – Mobile App](png/04-c4-component_p05.png)

*Hình 4.5. C4 mức 3 – Mobile App*

#### Giải thích Hình 4.5

Có cùng vai trò với Web App; chỉ nêu điểm khác (API Client, đăng nhập, giỏ/đơn đã giải thích ở mục Web App).

- **App Shell and Navigation** [React Navigation]: khung ứng dụng và điều hướng màn hình.
- **Auth and Secure Storage** [Keychain/Keystore]: lưu token trong kho an toàn của hệ điều hành, không lưu thô.
- **Capture and Listing Screens** [camera]: chụp hoặc chọn ảnh, chờ AI, duyệt/sửa, đăng.
- **Browse and Search Screens** và **Cart, Checkout and Orders Screens:** tương ứng phần tìm kiếm và giỏ/đơn của web, viết cho màn hình di động.

### 4.6 Admin App

![Hình 4.6. C4 mức 3 – Admin App](png/04-c4-component_p06.png)

*Hình 4.6. C4 mức 3 – Admin App*

#### Giải thích Hình 4.6

> *Lưu ý:* Auth/Session và API Client như ở Web App; token dùng ở đây là token Admin.

- **Admin Shell and Navigation** [React Router]: khung và menu quản trị, chặn route nếu không phải Admin.
- **Dashboard:** số liệu tổng quan (người dùng, tin đăng, đơn hàng) và liên kết sang Grafana.
- **User Management:** xem, khóa (kèm lý do) và mở khóa tài khoản; đặt hạn mức AI.
- **Listing Management:** gỡ (kèm lý do) và khôi phục tin, xem bản AI cạnh bản người bán đã sửa. Không có bước duyệt trước.
- **Report Handling:** tiếp nhận và xử lý báo cáo vi phạm từ người mua.

## 5. C4 mức 4: Code (sơ đồ lớp theo chức năng)

### 5.1 Mục lục các chức năng được chọn

![Hình 5.1. C4 mức 4 – Mục lục các chức năng được chọn](png/05-c4-code_p01.png)

*Hình 5.1. C4 mức 4 – Mục lục các chức năng được chọn*

#### Giải thích Hình 5.1

Bảng liệt kê 18 chức năng được vẽ chi tiết ở mức lớp trong các mục 5.2 đến 5.19. Mỗi chức năng ghi container/component chứa nó, các lớp chính và lý do được chọn (driver, ví dụ QA-P1 cho hiệu năng AI, QA-M1/M3 cho khả năng thay đổi, QA-A cho chịu lỗi, QA-SE cho bảo mật).

### 5.2 Chức năng 1: Gợi ý AI từ ảnh

![Hình 5.2. C4 mức 4 – Chức năng 1: Gợi ý AI từ ảnh](png/05-c4-code_p02.png)

*Hình 5.2. C4 mức 4 – Chức năng 1: Gợi ý AI từ ảnh*

#### Giải thích Hình 5.2

**Các lớp**

- **JobConsumer:** vòng lặp lấy job từ hàng đợi (`run`), xử lý từng job (`handle`) và thử lại tối đa 3 lần (`retry`) khi lỗi tạm.
- **Orchestrator:** điều phối pipeline. Giữ danh sách `agents`, chạy từng bước qua `run_step` với timeout, lưu kết quả dở dang (`save_partial`) để nếu hỏng giữa chừng vẫn còn phần đã có.
- **PipelineContext:** "bảng nháp" chung truyền giữa các agent: job, thông tin sản phẩm đã nhận diện, danh sách giá so sánh, khuyến nghị giá, nội dung, danh sách lỗi. `is_complete()` cho biết đã đủ chưa. Agent sau đọc kết quả của agent trước từ đây.
- **SuggestionJob:** một yêu cầu gợi ý: mã job, tin, danh sách URL ảnh, trạng thái, tiến độ %. `advance(step)` đẩy tiến độ.
- **JobStatus (enum):** QUEUED (đang chờ), RUNNING (đang chạy), SUCCEEDED (xong), PARTIAL (xong một phần, ví dụ thiếu giá), FAILED (lỗi).
- **Agent (abstract):** khuôn chung của mọi tác tử: tên, `run(ctx)` và `can_skip()` (bước có thể bỏ qua nếu lỗi). Thêm agent mới chỉ cần kế thừa lớp này.
- **VisionAgent:** gọi mô hình nhìn ảnh qua `LLMProvider` để có `ProductInfo` (danh mục, thương hiệu, mức hao mòn); dùng `MediaFetcher` tải ảnh; có `build_prompt` và `parse`.
- **PriceResearchAgent:** hỏi các `PriceSourceConnector`, chuẩn hóa (`normalize`) và giữ tối đa 20 mẫu giá so sánh.
- **PricingAgent:** từ các mẫu giá tính hai khoảng giá và độ tin cậy; cần ít nhất `min_samples` mẫu.
- **ContentAgent:** sinh tiêu đề, mô tả, hashtag, giờ đăng thành `ListingContent`.
- **PriceSourceConnector (interface):** hợp đồng của một nguồn giá (`fetch_comparables`, `source_name`). **MarketplaceConnector** là cài đặt cho một chợ có giới hạn tần suất (`rate_limiter`).
- **PriceRecommendation:** kết quả định giá: khoảng giá bán nhanh, khoảng giá tối ưu, độ tin cậy và bằng chứng (danh sách giá so sánh đã dùng).
- **LLMProvider (interface):** một hàm `generate_structured(prompt, images, schema)` trả về dữ liệu đã đúng schema. **GeminiProvider** là cài đặt cho Gemini (model, khóa API, timeout, `validate_schema`).
- **SuggestionRepository (interface):** nơi lưu kết quả và trạng thái (`save_result`, `update_status`, `load_history`). **GatewayClient** là cài đặt duy nhất: gọi Database Access Gateway bằng token dịch vụ, nên AI Service không thể chạm CSDL trực tiếp.

### 5.3 Chức năng 2: Định giá

![Hình 5.3. C4 mức 4 – Chức năng 2: Định giá](png/05-c4-code_p03.png)

*Hình 5.3. C4 mức 4 – Chức năng 2: Định giá*

#### Giải thích Hình 5.3

> *Lưu ý:* PricingAgent, PriceRecommendation, Comparable đã nêu ở mục 5.2; Comparable là một mẫu giá: nguồn, tiêu đề, giá, tình trạng, đường dẫn.

- **PricingStrategy (interface):** thuật toán định giá có thể thay (mẫu thiết kế Strategy). `compute(comps, wear)` nhận các mẫu giá và độ hao mòn, trả khuyến nghị giá.
- **RobustPercentileStrategy:** cài đặt hiện dùng. Dùng **phân vị** thay cho trung bình để không bị giá lệch: khoảng "bán nhanh" lấy phân vị thấp (`quick_q` = 0,25), khoảng "tối ưu" lấy phân vị cao hơn (`optimal_q` = 0,60).
- **OutlierFilter (interface)** và **IQROutlierFilter:** loại giá bất thường (quá rẻ hoặc quá đắt so với số đông) bằng khoảng tứ phân vị IQR với hệ số `k` = 1,5.
- **WearAdjuster:** điều chỉnh giá theo mức hao mòn bằng một hệ số cho từng mức.
- **WearLevel (enum):** NEW, LIKE_NEW, GOOD, FAIR, POOR (mới, như mới, tốt, khá, kém).
- **ConfidenceEstimator:** tính độ tin cậy từ số mẫu, độ phân tán giá và số nguồn khác nhau; càng ít mẫu hoặc càng phân tán thì tin cậy càng thấp.
- **PriceRange:** một khoảng giá (min, max, đơn vị VND) với `contains(value)` để biết giá người bán nhập có nằm trong khoảng không.

### 5.4 Chức năng 3: Thu thập giá

![Hình 5.4. C4 mức 4 – Chức năng 3: Thu thập giá](png/05-c4-code_p04.png)

*Hình 5.4. C4 mức 4 – Chức năng 3: Thu thập giá*

#### Giải thích Hình 5.4

> *Lưu ý:* PriceResearchAgent, PriceSourceConnector, Comparable, MarketplaceConnector đã nêu ở mục 5.2 và 5.3.

- **ApiConnector:** nguồn giá lấy qua API chính thức (endpoint, khóa API), ưu tiên hơn việc cào trang web vì hợp pháp và ổn định.
- **ComparableNormalizer:** biến dữ liệu thô `RawListing` thành `Comparable` thống nhất: đổi tiền tệ về VND, đổi mô tả tình trạng của từng nguồn sang `WearLevel`, đọc giá từ chữ (`parse_price`); mẫu không đọc được bị bỏ.
- **Deduplicator:** loại tin trùng giữa các nguồn khi độ giống vượt ngưỡng 0,9.
- **RateLimiter:** giới hạn số yêu cầu mỗi giây (`acquire` chờ, `try_acquire` thử), giữ việc thu thập trong điều khoản của nguồn.
- **SourceHealth:** theo dõi số lần lỗi của một nguồn; lỗi liên tiếp thì tạm tắt đến `disabled_until`, nên một nguồn hỏng không kéo cả bước.
- **ResponseCache (interface)** và **RedisResponseCache:** cache phản hồi (`get`, `set` với thời hạn) trên Redis để không gọi lại nguồn cho cùng truy vấn.

### 5.5 Chức năng 4: LLM Adapter

![Hình 5.5. C4 mức 4 – Chức năng 4: LLM Adapter](png/05-c4-code_p05.png)

*Hình 5.5. C4 mức 4 – Chức năng 4: LLM Adapter*

#### Giải thích Hình 5.5

> *Lưu ý:* LLMProvider, GeminiProvider, RateLimiter đã nêu.

- **PromptBuilder:** dựng câu lệnh (prompt) và đóng gói thành **LLMRequest** (nội dung, ảnh, schema mong đợi).
- **ResilientLLM:** *decorator* cùng interface `LLMProvider`, bọc provider thật. Thêm giới hạn tần suất, circuit breaker, thử lại, kiểm tra schema và ghi chi phí; agent gọi nó như gọi một provider bình thường nên không biết có lớp bảo vệ.
- **CircuitBreaker:** "cầu dao": khi Gemini lỗi liên tiếp thì ngắt, từ chối ngay một thời gian thay vì để mỗi job chờ hết timeout, sau đó thử lại một yêu cầu.
- **RetryPolicy:** số lần thử lại và giãn cách tăng dần khi lỗi tạm hoặc đầu ra sai.
- **SchemaValidator** và **OutputSchema:** kiểm tra JSON Gemini trả về có đúng cấu trúc đã định (LLM đôi khi trả sai); sai thì thử lại.
- **LLMResponse:** kết quả đã được xác nhận hợp lệ, trả về agent.
- **CostTracker:** ghi số lần gọi/chi phí để theo dõi hạn mức.

### 5.6 Chức năng 5: Truy cập dữ liệu qua Gateway

![Hình 5.6. C4 mức 4 – Chức năng 5: Truy cập dữ liệu qua Gateway](png/05-c4-code_p06.png)

*Hình 5.6. C4 mức 4 – Chức năng 5: Truy cập dữ liệu qua Gateway*

#### Giải thích Hình 5.6

> *Lưu ý:* Mức container và mức component của Gateway đã nêu ở Hình 3 và Hình 4.3; trang này là mã.

- **GatewayServer:** nhận `DataRequest` từ AI Service (`Handle`) và gọi tuần tự các bước dưới.
- **ServiceAuthenticator (interface)** và **MTLSAuthenticator:** xác định dịch vụ gọi bằng chứng chỉ/token dịch vụ.
- **PermissionPolicy:** `Allow` kiểm tra dịch vụ đó có được phép thao tác này không.
- **RequestValidator:** kiểm tra tham số trước khi chạy.
- **QueryService** và **QueryRegistry:** chỉ chạy các **Operation** (truy vấn có tên, tham số hóa, loại đọc hoặc ghi) đã đăng ký; không có đường nhận SQL tự do.
- **DBRouter**, **ConnectionPool**, **PoolRole (enum PRIMARY, BACKUP)** và **CircuitBreaker:** chọn nhóm kết nối. Ghi luôn vào Primary; đọc có thể chuyển sang Backup khi Primary lỗi liên tiếp.
- **AuditLogger (interface)** và **StructuredAuditLogger:** ghi nhật ký kiểm toán có cấu trúc cho mọi truy cập.

### 5.7 Chức năng 6: Auth và RBAC

![Hình 5.7. C4 mức 4 – Chức năng 6: Auth và RBAC](png/05-c4-code_p07.png)

*Hình 5.7. C4 mức 4 – Chức năng 6: Auth và RBAC*

#### Giải thích Hình 5.7

- **AuthHandler:** nhận yêu cầu đăng ký, đăng nhập (`Login`).
- **AuthService:** logic xác thực: kiểm tra có đang bị khóa không, so khớp mật khẩu, cấp token.
- **LoginLimiter:** đếm đăng nhập sai; khóa tạm sau 5 lần sai (chống dò mật khẩu).
- **UserRepository (interface)** và **PostgresUserRepository:** tìm và lưu người dùng.
- **User** và **Role (enum ADMIN, SELLER, BUYER):** người dùng và vai trò của họ.
- **TokenService (interface)**, **JWTTokenService** và **Claims:** phát hành và đọc token JWT; Claims là nội dung token (mã người dùng, vai trò, hạn). Là interface nên đổi cơ chế token không ảnh hưởng nghiệp vụ.
- **AuthMiddleware:** với mọi request sau đó, đọc token và đưa người dùng vào ngữ cảnh.
- **RBACGuard:** `Require` kiểm tra vai trò và quyền sở hữu (`IsOwner`); sai thì trả 403.

### 5.8 Chức năng 7: Duyệt, sửa và đăng tin

![Hình 5.8. C4 mức 4 – Chức năng 7: Duyệt, sửa và đăng tin](png/05-c4-code_p08.png)

*Hình 5.8. C4 mức 4 – Chức năng 7: Duyệt, sửa và đăng tin*

#### Giải thích Hình 5.8

- **ListingHandler:** các API về tin (tạo nháp từ job, sửa, đăng).
- **ListingService:** nghiệp vụ tin: lấy gợi ý qua `AISuggestionClient`, kiểm tra quyền, đổi trạng thái.
- **AISuggestionClient (interface):** cầu nối lấy kết quả gợi ý của AI.
- **Listing:** tin đăng, giữ **hai bản riêng**: `AIDraft` (bản AI đề xuất) và `SellerVersion` (bản người bán sửa), cùng `ConfirmedBySeller`. `CanPublish()` chỉ đúng khi người bán đã xác nhận.
- **ContentDraft** và **PriceRange:** bản nội dung (tiêu đề, mô tả, hashtag, giá) và khoảng giá; là giá trị thuộc hẳn về Listing.
- **ListingStatus (enum):** DRAFT, PUBLISHED/ACTIVE, HIDDEN, REMOVED, SOLD.
- **OwnershipGuard:** chặn sửa tin của người khác.
- **SuggestionHistory:** mỗi lần sửa ghi lại bản AI, bản người bán và các trường đã sửa; dùng để xem lịch sử và đo chất lượng AI.
- **ListingRepository (interface)** và **PostgresListingRepository:** lưu tin.

### 5.9 Chức năng 8: Tìm kiếm

![Hình 5.9. C4 mức 4 – Chức năng 8: Tìm kiếm](png/05-c4-code_p09.png)

*Hình 5.9. C4 mức 4 – Chức năng 8: Tìm kiếm*

#### Giải thích Hình 5.9

- **SearchHandler** và **SearchService:** nhận tham số, chuẩn hóa thành **SearchQuery** (từ khóa, lọc, sắp xếp) và tạo khóa cache.
- **ResultCache (interface)** và **RedisResultCache:** cache-aside: có trong cache thì trả ngay, chưa có thì truy vấn rồi lưu ngắn hạn.
- **SearchRepository (interface)** và **PostgresSearchRepository:** truy vấn full-text kèm bộ lọc và phân trang; `Similar` dùng vector (pgvector) để gợi ý tin tương tự.
- **Cursor:** phân trang theo con trỏ thay cho offset, vẫn nhanh khi có rất nhiều tin.
- **ListingSummary** và **SearchResult:** dòng tóm tắt một tin và kết quả một trang (danh sách, con trỏ trang kế).

### 5.10 Chức năng 9: AI Job

![Hình 5.10. C4 mức 4 – Chức năng 9: AI Job](png/05-c4-code_p10.png)

*Hình 5.10. C4 mức 4 – Chức năng 9: AI Job*

#### Giải thích Hình 5.10

- **AIJobHandler** và **AIJobService:** tạo job (`CreateJob`), xem trạng thái (`GetJob`). Tạo job chỉ lưu và đưa vào hàng đợi rồi trả `job_id` ngay.
- **AIJob:** bản ghi job ở Backend (trạng thái, tiến độ, kết quả). **JobStatus** như ở 5.2.
- **JobQueue (interface)** và **RedisJobQueue:** hàng đợi (`Enqueue`); là interface nên đổi Redis sang hệ khác không sửa nghiệp vụ.
- **JobMessage:** thông điệp gửi cho AI Service (mã job, ảnh, `TraceID` để truy vết qua hai dịch vụ).
- **JobEventListener:** nhận sự kiện tiến độ/hoàn tất/lỗi do AI Service gửi về và cập nhật AIJob.
- **SuggestionResult:** kết quả gợi ý lưu kèm job.
- **AIJobRepository (interface)** và **PostgresAIJobRepository:** lưu job.

### 5.11 Chức năng 10: Tải ảnh

![Hình 5.11. C4 mức 4 – Chức năng 10: Tải ảnh](png/05-c4-code_p11.png)

*Hình 5.11. C4 mức 4 – Chức năng 10: Tải ảnh*

#### Giải thích Hình 5.11

- **MediaHandler** và **MediaService:** xin URL tải lên, xác nhận tải xong.
- **UploadPolicy:** quy định kích thước, loại tệp, số ảnh tối đa.
- **ObjectStorage (interface)** và **R2Storage:** cấp URL ký sẵn (`PresignPut`) để client tải thẳng lên R2, không đi qua Backend.
- **ImageProcessor (interface)**, **ImagingProcessor** và **ContentSniffer:** kiểm tra loại ảnh theo *nội dung thật* (không tin đuôi tệp), xóa metadata, thu nhỏ và tạo ảnh thumbnail.
- **MediaAsset:** bản ghi một ảnh (khóa, khóa thumbnail, loại, kích thước).
- **MediaRepository (interface)** và **PostgresMediaRepository:** lưu thông tin ảnh.

### 5.12 Chức năng 11: Giỏ hàng và thanh toán giả lập

![Hình 5.12. C4 mức 4 – Chức năng 11: Giỏ hàng và thanh toán giả lập](png/05-c4-code_p12.png)

*Hình 5.12. C4 mức 4 – Chức năng 11: Giỏ hàng và thanh toán giả lập*

#### Giải thích Hình 5.12

- **CartHandler:** API giỏ hàng và thanh toán; đọc header `Idempotency-Key`.
- **CheckoutService:** tính tổng tiền **từ CSDL** (không tin giá client gửi) và gọi cổng thanh toán.
- **IdempotencyStore (interface)** và **PostgresCheckoutStore:** lưu kết quả theo khóa; gửi lại cùng khóa thì trả đúng kết quả cũ (`Replayed`), không tạo đơn thứ hai.
- **PaymentProvider (interface)**, **DemoProvider** và **ChargeRequest:** cổng thanh toán và yêu cầu thu tiền. DemoProvider luôn thành công, trả mã `demo-…`, không gọi ra ngoài.
- **CartOrderRepository (interface)** và **PostgresCartOrderRepository:** `CheckoutTx` làm **trong một giao dịch CSDL**: khóa các tin, tạo một Order đã thanh toán cho mỗi tin còn bán, chuyển tin sang đã bán, xóa giỏ. Khóa bản ghi bảo đảm một tin chỉ bán một lần khi nhiều người cùng mua.
- **Order** và **OrderStatus (enum):** đơn và trạng thái PAID → SHIPPING → DELIVERED; `CanTransition` chỉ cho phép đúng thứ tự đó (không có hủy, hoàn tiền).
- **CheckoutResult:** gồm các đơn đã tạo (Orders) và các tin bị bỏ qua vì đã bán trước (Skipped).

### 5.13 Chức năng 12: Gỡ tin và xử lý báo cáo

![Hình 5.13. C4 mức 4 – Chức năng 12: Gỡ tin và xử lý báo cáo](png/05-c4-code_p13.png)

*Hình 5.13. C4 mức 4 – Chức năng 12: Gỡ tin và xử lý báo cáo*

#### Giải thích Hình 5.13

- **ReportHandler** và **ModerationService:** nhận báo cáo, Admin xử lý.
- **Report** và **ReportStatus (enum OPEN, IN_REVIEW, RESOLVED, DISMISSED):** một báo cáo và vòng đời của nó. **ReportRepository** lưu báo cáo.
- **ModerationAction:** hành động Admin chọn (bỏ qua, cảnh báo, gỡ tin, khóa người dùng) kèm lý do.
- **ListingModerator (interface)** và **UserAdmin (interface):** hai cổng để gỡ/khôi phục tin và khóa người dùng. Dùng interface để mô-đun quản trị không phụ thuộc trực tiếp mô-đun tin đăng và tài khoản.
- **AuditLogger (interface)** và **AuditEntry:** mỗi hành động của Admin ghi lại ai, làm gì, lúc nào; chỉ ghi thêm.

### 5.14 Chức năng 13: Middleware

![Hình 5.14. C4 mức 4 – Chức năng 13: Middleware](png/05-c4-code_p14.png)

*Hình 5.14. C4 mức 4 – Chức năng 13: Middleware*

#### Giải thích Hình 5.14

Middleware là lớp bọc quanh mọi request, gồm các thành phần sau:

- **RouterBuilder:** lắp các middleware vào router.
- **RequestIDMiddleware:** gắn `request_id` cho request để truy vết log; trả lại trong phản hồi và trong mọi lỗi.
- **LoggingMiddleware** và **Logger (interface)** (cài đặt **ZapLogger**): ghi log truy cập có cấu trúc.
- **MetricsMiddleware** và **MetricsRegistry:** đo số lượng và thời gian request cho Prometheus/Grafana.
- **RateLimitMiddleware**, **RateLimiter (interface)** và **TokenBucketLimiter:** giới hạn tần suất theo thuật toán xô thẻ (token bucket); vượt thì trả 429.
- **RecoveryMiddleware:** bắt lỗi nghiêm trọng (panic) để dịch vụ không sập.
- **ErrorHandler** và **AppError:** đổi mọi lỗi thành một JSON chuẩn (mã lỗi, thông điệp, request_id).

### 5.15 Chức năng 14: Mô hình miền

![Hình 5.15. C4 mức 4 – Chức năng 14: Mô hình miền](png/05-c4-code_p15.png)

*Hình 5.15. C4 mức 4 – Chức năng 14: Mô hình miền*

#### Giải thích Hình 5.15

- **User** và **Role:** người dùng và vai trò (đã nêu ở mục 5.7).
- **Category:** danh mục sản phẩm, có thể lồng nhau.
- **Listing:** tin đăng (xem mục 5.8); thuộc một người bán và một danh mục, có nhiều MediaAsset.
- **MediaAsset:** ảnh của tin (5.11). **AIJob** và **SuggestionHistory:** các lần gợi ý AI cho tin (5.10, 5.8).
- **Order** và **Checkout:** đơn hàng và một lần bấm thanh toán có khóa idempotency (5.12).
- **Report:** báo cáo vi phạm trỏ tới tin hoặc người dùng (5.13).

### 5.16 Chức năng 15: Wizard đăng bán

![Hình 5.16. C4 mức 4 – Chức năng 15: Wizard đăng bán](png/05-c4-code_p16.png)

*Hình 5.16. C4 mức 4 – Chức năng 15: Wizard đăng bán*

#### Giải thích Hình 5.16

- **ListingWizardPage:** trang chứa cả quy trình nhiều bước.
- **WizardState:** nơi duy nhất giữ trạng thái (ảnh, kết quả AI, bản đang sửa), nên quay lại bước trước không mất dữ liệu.
- **UploadStep:** chọn và tải ảnh (qua `MediaApi`, URL ký sẵn).
- **AIResultStep** và **useAIJob (hook):** tạo job rồi hỏi trạng thái định kỳ, hiển thị tiến độ; AI lỗi hoặc quá lâu thì có đường đăng thủ công.
- **ReviewStep** và **ConfidenceBadge:** hiện giá, nội dung, nguồn so sánh và nhãn độ tin cậy; người bán sửa tại đây (nội dung do AI có kiểu màu riêng cho đến khi bị sửa).
- **PublishStep:** nút Đăng chỉ mở khi người bán tick xác nhận.
- **MediaApi, AIJobApi, ListingApi:** các dịch vụ gọi API tương ứng (đều dùng API Client ở 5.18).

### 5.17 Chức năng 16: Giỏ hàng và thanh toán (giao diện)

![Hình 5.17. C4 mức 4 – Chức năng 16: Giỏ hàng và thanh toán (giao diện)](png/05-c4-code_p17.png)

*Hình 5.17. C4 mức 4 – Chức năng 16: Giỏ hàng và thanh toán (giao diện)*

#### Giải thích Hình 5.17

- **CheckoutPage** và **CheckoutState:** trang thanh toán và trạng thái của nó.
- **CartSummary:** tóm tắt giỏ, đánh dấu món không còn bán.
- **PaymentMethodSelector** và **PaymentMethod (enum):** chọn phương thức; hiện chỉ có phương thức giả lập, thêm cổng thật sau chỉ thêm một giá trị.
- **PayButton:** gọi thanh toán kèm `Idempotency-Key` tạo một lần cho mỗi lần thanh toán, nên bấm lại hoặc gửi lại mạng vẫn chỉ một đơn.
- **CheckoutResultPage:** hiện các đơn đã thanh toán và món bị loại.
- **CartApi** và **useOrderUpdates (hook):** gọi API giỏ/thanh toán và nghe thông báo để cập nhật khi người bán chuyển đang giao.

### 5.18 Chức năng 17: API Client

![Hình 5.18. C4 mức 4 – Chức năng 17: API Client](png/05-c4-code_p18.png)

*Hình 5.18. C4 mức 4 – Chức năng 17: API Client*

#### Giải thích Hình 5.18

- **GeneratedApis:** các hàm gọi API được sinh tự động từ hợp đồng OpenAPI.
- **ApiClient:** gửi request; tự gắn token, thử lại, xử lý 401.
- **RequestInterceptor:** gắn access token vào mỗi request.
- **AuthSession:** giữ phiên; khi gặp 401 gọi làm mới token một lần rồi gửi lại.
- **TokenStorage (interface)** với **BrowserTokenStorage** (web) và **SecureTokenStorage** (mobile, Keychain/Keystore): nơi lưu token, tách theo nền tảng để dùng nơi an toàn nhất của từng nền tảng.
- **RetryPolicy:** thử lại có giãn cách khi lỗi mạng.
- **ErrorMapper** và **ApiError:** đổi lỗi từ máy chủ thành đối tượng lỗi có mã và `requestId` để hiển thị và báo lỗi.

### 5.19 Chức năng 18: Hợp đồng DTO

![Hình 5.19. C4 mức 4 – Chức năng 18: Hợp đồng DTO](png/05-c4-code_p19.png)

*Hình 5.19. C4 mức 4 – Chức năng 18: Hợp đồng DTO*

#### Giải thích Hình 5.19

DTO (Data Transfer Object) là cấu trúc dữ liệu hai dịch vụ trao đổi; Go và Python phải thống nhất.

- **JobMessage (Backend → AI):** yêu cầu một job: mã job, mã tin, danh sách URL ảnh, ngôn ngữ (`locale`), phiên bản schema (`v1`) và `trace_id`.
- **JobEvent (AI → Backend)** với **EventType (PROGRESS, COMPLETED, PARTIAL, FAILED):** thông báo tiến độ (bước, % tiến độ) hoặc kết thúc; mang kèm kết quả hoặc lỗi.
- **SuggestionResultDTO:** kết quả đầy đủ (kèm `evidence` và `model_info` cho biết model nào sinh ra), gồm **ProductInfoDTO** (sản phẩm nhận diện), **PriceRecommendationDTO** (khuyến nghị giá, kèm **PriceRangeDTO** và danh sách **ComparableDTO**) và **ListingContentDTO** (tiêu đề, mô tả, hashtag, giờ đăng).
- **JobErrorDTO** và **ErrorCode (SOURCE_UNAVAILABLE, LLM_UNAVAILABLE, INVALID_OUTPUT, TIMEOUT, INTERNAL):** lỗi có mã, bước xảy ra lỗi và cờ `retriable` (có thể thử lại) để Backend biết nên thử lại hay báo người bán đăng thủ công.

## 6. ERD: cơ sở dữ liệu

### 6.1 ERD trang 1: các bảng lõi

![Hình 6.1. ERD trang 1: các bảng lõi](png/06-erd_p01.png)

*Hình 6.1. ERD trang 1: các bảng lõi*

#### Giải thích Hình 6.1

**Nhóm định danh**

- **users:** tài khoản. Có email (duy nhất), `password_hash` (chỉ lưu băm, không lưu mật khẩu), `role` (ADMIN, SELLER, BUYER), `status` (ACTIVE, LOCKED), tên hiển thị, số điện thoại và địa chỉ (chỉ chủ tài khoản và Admin thấy), tiểu sử, khóa ảnh đại diện, phiên bản điều khoản đã đồng ý kèm thời điểm.
- **refresh_tokens:** token làm mới phiên. Chỉ lưu *băm* của token, kèm hạn và thời điểm thu hồi; cho phép đăng xuất và phát hiện dùng lại token bị đánh cắp.

**Nhóm danh mục tin**

- **categories:** danh mục sản phẩm, có `parent_id` trỏ về chính nó để làm cây danh mục.
- **listings:** tin đăng. Có người bán, danh mục, trạng thái (DRAFT, ACTIVE, HIDDEN, REMOVED, SOLD), tiêu đề, mô tả, hashtag, giá. Đặc biệt: `ai_draft` (bản AI đề xuất, giữ nguyên) và `seller_version` (bản người bán sửa) đều dạng JSON để đo chất lượng AI; `confirmed_by_seller` ghi người bán đã xác nhận; `embedding vector(768)` là vector của pgvector để tìm tin tương tự.
- **media_assets:** ảnh của tin. Chỉ lưu khóa tệp trong R2 (và khóa thumbnail, loại, kích thước), không lưu ảnh trong CSDL.

**Nhóm gợi ý AI**

- **ai_jobs:** mỗi lần yêu cầu gợi ý: người bán, tin, trạng thái (QUEUED, RUNNING, SUCCEEDED, PARTIAL, FAILED), tiến độ, kết quả và lỗi dạng JSON, `trace_id` để truy vết.
- **comparables:** các giá so sánh mà một job đã dùng (nguồn, tiêu đề, giá, tình trạng, đường dẫn, thời điểm lấy). Là **bằng chứng** cho khoảng giá AI đưa ra.
- **suggestion_history:** lịch sử gợi ý theo tin: bản AI, bản người bán, các trường đã sửa.

**Nhóm thương mại**

- **orders:** đơn hàng: người mua, người bán, tin (mỗi tin tối đa một đơn), số tiền (giá lúc mua, do máy chủ tính), `method` ('demo'), trạng thái (PAID, SHIPPING, DELIVERED), thông tin nhận hàng, mã giao dịch giả lập và mốc thời gian từng trạng thái.

**Nhóm quản trị**

- **reports:** báo cáo vi phạm: người báo cáo, đối tượng (`target_type` và `target_id` là tham chiếu đa hình: tin hoặc người dùng, nên không có khóa ngoại cứng), lý do, trạng thái xử lý, người xử lý và kết quả.
- **audit_logs:** nhật ký thao tác quản trị: ai (`actor_id`), làm gì, trên đối tượng nào. Chỉ ghi thêm.

### 6.2 ERD trang 2: giỏ hàng, tương tác và hạn mức AI

![Hình 6.2. ERD trang 2: giỏ hàng, tương tác và hạn mức AI](png/06-erd_p02.png)

*Hình 6.2. ERD trang 2: giỏ hàng, tương tác và hạn mức AI*

#### Giải thích Hình 6.2

**Thương mại**

- **cart_items:** giỏ hàng: cặp (người dùng, tin) làm khóa chính. **Giỏ không giữ hàng**: tin vẫn bán được cho người khác; nếu bị mua trước thì giỏ báo không còn.
- **checkouts:** mỗi lần bấm thanh toán: khóa chính gồm người dùng và `key` (Idempotency-Key). Lưu `result` (đơn đã tạo, tin bị loại). Cùng khóa gửi lại thì trả đúng kết quả cũ, nên không có đơn trùng.

**Tương tác**

- **favorites:** tin người dùng yêu thích (cặp người dùng, tin).
- **reviews:** đánh giá người bán sau khi đơn hoàn tất: điểm 1 đến 5, nhận xét. Ràng buộc duy nhất theo `order_id` nên **mỗi đơn chỉ đánh giá một lần**.
- **conversations:** một cuộc hội thoại giữa người mua và người bán về một tin (mỗi cặp tin và người mua một hội thoại), kèm tin nhắn cuối.
- **messages:** từng tin nhắn (1 đến 1.000 ký tự) thuộc một hội thoại.
- **conversation_reads:** thời điểm mỗi người đọc hội thoại lần cuối, dùng để đếm số tin chưa đọc.

**Thông báo**

- **notifications:** thông báo trong ứng dụng cho một người dùng: loại (tin nhắn, đơn mới, tin bị gỡ…), tiêu đề, nội dung, đường dẫn trong ứng dụng, đã đọc chưa.

**AI**

- **listing_drafts:** bản nháp của wizard đăng bán: job AI, danh sách khóa ảnh (tối đa 5), bản AI gợi ý (`ai`) và bản người bán sửa (`form`); cho phép rời trang rồi quay lại không mất dữ liệu.
- **ai_usage:** số lượt gợi ý đã dùng của mỗi người theo ngày giờ Việt Nam; tăng khi tạo job và hoàn lại khi job lỗi do hệ thống.
- **ai_quota_limits:** hạn mức gợi ý mỗi ngày: một dòng `default` (mặc định) và các dòng riêng theo mã người dùng do Admin đặt.

## 7. Sơ đồ lớp (Class Diagram) mức miền

### 7.1 Người dùng và tin đăng

![Hình 7.1. Sơ đồ lớp – Người dùng và tin đăng](png/07-class-diagram_p01.png)

*Hình 7.1. Sơ đồ lớp – Người dùng và tin đăng*

#### Giải thích Hình 7.1

Sơ đồ lớp mức miền mô hình các khái niệm nghiệp vụ (khác với mục 5 vẽ lớp mã cụ thể của từng module).

- **User (abstract):** lớp cha của mọi người dùng: id, email, `passwordHash`, trạng thái; các hành vi chung `login`, `logout`, `lock`, `unlock`.
- **Admin, Buyer, Seller:** ba vai trò kế thừa User. **Admin** có danh sách quyền và các thao tác quản trị (khóa người dùng, gỡ và khôi phục tin, xử lý báo cáo). **Buyer** có địa chỉ giao hàng và tìm kiếm, đặt mua, thanh toán, báo cáo. **Seller** có tên cửa hàng và tạo tin, yêu cầu gợi ý AI, duyệt bản nháp, đăng.
- **Listing:** tin đăng, với `aiDraft`, `sellerVersion`, `confirmedBySeller`; hành vi `applyAIDraft`, `edit`, `canPublish`, `publish`, `remove`. Seller sở hữu nhiều Listing.
- **Category:** danh mục có cha (cây), `path()` trả đường dẫn từ gốc.
- **MediaAsset:** ảnh của tin, `publicUrl()` cho địa chỉ phục vụ qua CDN.
- **ListingStatus (enum):** DRAFT, ACTIVE (hiện ngay, không duyệt trước), HIDDEN, REMOVED, SOLD.
- **SuggestionHistory:** mỗi lần AI đề xuất và người bán sửa: hai bản và các trường đã đổi.
- **ContentDraft:** một bản nội dung (tiêu đề, mô tả, hashtag, giờ đăng gợi ý, giá); `diff` so sánh hai bản để biết người bán đã sửa gì. **PriceRange:** khoảng giá.

### 7.2 Gợi ý AI đa tác tử

![Hình 7.2. Sơ đồ lớp – Gợi ý AI đa tác tử](png/07-class-diagram_p02.png)

*Hình 7.2. Sơ đồ lớp – Gợi ý AI đa tác tử*

#### Giải thích Hình 7.2

> *Lưu ý:* Orchestrator, Agent, bốn agent, LLMProvider, GeminiProvider, SuggestionJob, JobStatus, PriceRecommendation, Comparable đã giải thích ở mục 5.2 đến 5.5.

Ở đây chỉ thêm các lớp dữ liệu:

- **ProductInfo:** kết quả nhận diện của VisionAgent (danh mục, thương hiệu, mức hao mòn, độ tin cậy).
- **ListingContent:** nội dung do ContentAgent sinh (tiêu đề, mô tả, hashtag, giờ đăng).
- **SuggestionResult:** gói kết quả cuối của một job: ProductInfo, PriceRecommendation, ListingContent và độ tin cậy chung.

Sơ đồ cho thấy quan hệ tổng thể: Orchestrator có nhiều Agent; mỗi SuggestionJob cho ra một SuggestionResult; PriceRecommendation luôn kèm `confidence` và `evidence` để người bán thấy căn cứ.

### 7.3 Đặt mua và thanh toán

![Hình 7.3. Sơ đồ lớp – Đặt mua và thanh toán](png/07-class-diagram_p03.png)

*Hình 7.3. Sơ đồ lớp – Đặt mua và thanh toán*

#### Giải thích Hình 7.3

> *Lưu ý:* Buyer, Listing, PaymentProvider, DemoProvider, Order, OrderStatus đã nêu ở mục 5.12 và Hình 7.1.

Điểm khác ở mức miền:

- **Buyer** thêm `cart` (giỏ, không giữ hàng), `addToCart`, `checkout(receiver, key)`, `confirmReceived`.
- **Order:** mỗi tin một đơn; `ship()` do người bán, `confirmReceived()` do người mua; `canTransition` giữ đúng thứ tự.
- **Checkout:** một lần bấm thanh toán: danh sách đơn tạo ra, các tin bị bỏ qua (đã bị mua trước), cờ `replayed`; `replayFor(key)` trả lại kết quả của khóa đã dùng (chống đơn lặp).
- **Listing.markSold()** chuyển tin sang đã bán khi có đơn.

### 7.4 Báo cáo và kiểm duyệt

![Hình 7.4. Sơ đồ lớp – Báo cáo và kiểm duyệt](png/07-class-diagram_p04.png)

*Hình 7.4. Sơ đồ lớp – Báo cáo và kiểm duyệt*

#### Giải thích Hình 7.4

> *Lưu ý:* Buyer, Admin, Listing, ReportStatus, AuditLog đã nêu ở mục 5.13 và Hình 7.1.

- **Report:** một báo cáo: người báo cáo, `targetType` (LISTING hoặc USER) và `targetId` (tham chiếu đa hình), lý do, trạng thái; Admin `resolve(action)` hoặc `dismiss(reason)`.
- **ModerationAction** với **ActionType (NONE, WARN, REMOVE_LISTING, LOCK_USER):** hành động Admin chọn; `apply(target)` thực thi lên tin hoặc người dùng.
- **Listing.remove(reason)** và **restore():** gỡ và khôi phục tin.
- **AuditLog:** nhật ký mọi thao tác quản trị (người làm, hành động, đối tượng, thời điểm), chỉ ghi thêm để truy vết.

---

---

## 8. Sơ đồ Activity và Sequence của các use case

Mỗi use case UC.01 đến UC.30 có hai hình: **Activity** (luồng hoạt động giữa người dùng và hệ thống, chia làn theo tác nhân) và **Sequence** (thứ tự thông điệp giữa người dùng, giao diện, Backend và kho dữ liệu). Mô tả nghiệp vụ đầy đủ của từng use case (luồng chính, luồng phụ, ngoại lệ) nằm trong tài liệu Use Case Specification; mục này chỉ trình bày hình.

| UC | Tên use case | Hình |
|---|---|---|
| UC.01 | Đăng ký tài khoản | Hình 8.1a, 8.1b |
| UC.02 | Đăng nhập | Hình 8.2a, 8.2b |
| UC.03 | Đăng xuất | Hình 8.3a, 8.3b |
| UC.04 | Tải ảnh và yêu cầu gợi ý | Hình 8.4a, 8.4b |
| UC.05 | Nhận diện sản phẩm từ ảnh | Hình 8.5a, 8.5b |
| UC.06 | Thu thập giá sản phẩm tương tự | Hình 8.6a, 8.6b |
| UC.07 | Đề xuất khoảng giá nhanh và tối ưu | Hình 8.7a, 8.7b |
| UC.08 | Sinh tiêu đề, mô tả, hashtag, giờ đăng | Hình 8.8a, 8.8b |
| UC.09 | Duyệt và chỉnh sửa gợi ý | Hình 8.9a, 8.9b |
| UC.10 | Đăng bán sản phẩm | Hình 8.10a, 8.10b |
| UC.11 | Quản lý tin đăng | Hình 8.11a, 8.11b |
| UC.12 | Xem lịch sử gợi ý | Hình 8.12a, 8.12b |
| UC.13 | Quản lý đơn bán hàng | Hình 8.13a, 8.13b |
| UC.14 | Tìm kiếm và lọc sản phẩm | Hình 8.14a, 8.14b |
| UC.15 | Xem chi tiết sản phẩm | Hình 8.15a, 8.15b |
| UC.16 | Quản lý giỏ hàng | Hình 8.16a, 8.16b |
| UC.17 | Thanh toán đơn hàng (giả lập) | Hình 8.17a, 8.17b |
| UC.18 | Theo dõi đơn hàng và xác nhận nhận hàng | Hình 8.18a, 8.18b |
| UC.19 | Báo cáo tin vi phạm | Hình 8.19a, 8.19b |
| UC.20 | Quản lý tài khoản | Hình 8.20a, 8.20b |
| UC.21 | Gỡ và khôi phục tin đăng | Hình 8.21a, 8.21b |
| UC.22 | Xử lý báo cáo vi phạm | Hình 8.22a, 8.22b |
| UC.23 | Giám sát hệ thống | Hình 8.23a, 8.23b |
| UC.24 | Quản lý hồ sơ cá nhân | Hình 8.24a, 8.24b |
| UC.25 | Xem hồ sơ và đánh giá người bán | Hình 8.25a, 8.25b |
| UC.26 | Nhắn tin mua bán | Hình 8.26a, 8.26b |
| UC.27 | Quản lý yêu thích | Hình 8.27a, 8.27b |
| UC.28 | Quản lý hạn mức AI | Hình 8.28a, 8.28b |
| UC.29 | Xem và đồng ý điều khoản, quyền riêng tư | Hình 8.29a, 8.29b |
| UC.30 | Xem thông báo | Hình 8.30a, 8.30b |

### 8.1 UC.01 Đăng ký tài khoản

![Hình 8.1a. UC.01 Đăng ký tài khoản: Activity Diagram](png/uc/UC01-dang-ky_activity.png)

*Hình 8.1a. UC.01 Đăng ký tài khoản: Activity Diagram*

![Hình 8.1b. UC.01 Đăng ký tài khoản: Sequence Diagram](png/uc/UC01-dang-ky_sequence.png)

*Hình 8.1b. UC.01 Đăng ký tài khoản: Sequence Diagram*

### 8.2 UC.02 Đăng nhập

![Hình 8.2a. UC.02 Đăng nhập: Activity Diagram](png/uc/UC02-dang-nhap_activity.png)

*Hình 8.2a. UC.02 Đăng nhập: Activity Diagram*

![Hình 8.2b. UC.02 Đăng nhập: Sequence Diagram](png/uc/UC02-dang-nhap_sequence.png)

*Hình 8.2b. UC.02 Đăng nhập: Sequence Diagram*

### 8.3 UC.03 Đăng xuất

![Hình 8.3a. UC.03 Đăng xuất: Activity Diagram](png/uc/UC03-dang-xuat_activity.png)

*Hình 8.3a. UC.03 Đăng xuất: Activity Diagram*

![Hình 8.3b. UC.03 Đăng xuất: Sequence Diagram](png/uc/UC03-dang-xuat_sequence.png)

*Hình 8.3b. UC.03 Đăng xuất: Sequence Diagram*

### 8.4 UC.04 Tải ảnh và yêu cầu gợi ý

![Hình 8.4a. UC.04 Tải ảnh và yêu cầu gợi ý: Activity Diagram](png/uc/UC04-tai-anh-yeu-cau-goi-y_activity.png)

*Hình 8.4a. UC.04 Tải ảnh và yêu cầu gợi ý: Activity Diagram*

![Hình 8.4b. UC.04 Tải ảnh và yêu cầu gợi ý: Sequence Diagram](png/uc/UC04-tai-anh-yeu-cau-goi-y_sequence.png)

*Hình 8.4b. UC.04 Tải ảnh và yêu cầu gợi ý: Sequence Diagram*

### 8.5 UC.05 Nhận diện sản phẩm từ ảnh

![Hình 8.5a. UC.05 Nhận diện sản phẩm từ ảnh: Activity Diagram](png/uc/UC05-nhan-dien-san-pham_activity.png)

*Hình 8.5a. UC.05 Nhận diện sản phẩm từ ảnh: Activity Diagram*

![Hình 8.5b. UC.05 Nhận diện sản phẩm từ ảnh: Sequence Diagram](png/uc/UC05-nhan-dien-san-pham_sequence.png)

*Hình 8.5b. UC.05 Nhận diện sản phẩm từ ảnh: Sequence Diagram*

### 8.6 UC.06 Thu thập giá sản phẩm tương tự

![Hình 8.6a. UC.06 Thu thập giá sản phẩm tương tự: Activity Diagram](png/uc/UC06-thu-thap-gia_activity.png)

*Hình 8.6a. UC.06 Thu thập giá sản phẩm tương tự: Activity Diagram*

![Hình 8.6b. UC.06 Thu thập giá sản phẩm tương tự: Sequence Diagram](png/uc/UC06-thu-thap-gia_sequence.png)

*Hình 8.6b. UC.06 Thu thập giá sản phẩm tương tự: Sequence Diagram*

### 8.7 UC.07 Đề xuất khoảng giá nhanh và tối ưu

![Hình 8.7a. UC.07 Đề xuất khoảng giá nhanh và tối ưu: Activity Diagram](png/uc/UC07-de-xuat-khoang-gia_activity.png)

*Hình 8.7a. UC.07 Đề xuất khoảng giá nhanh và tối ưu: Activity Diagram*

![Hình 8.7b. UC.07 Đề xuất khoảng giá nhanh và tối ưu: Sequence Diagram](png/uc/UC07-de-xuat-khoang-gia_sequence.png)

*Hình 8.7b. UC.07 Đề xuất khoảng giá nhanh và tối ưu: Sequence Diagram*

### 8.8 UC.08 Sinh tiêu đề, mô tả, hashtag, giờ đăng

![Hình 8.8a. UC.08 Sinh tiêu đề, mô tả, hashtag, giờ đăng: Activity Diagram](png/uc/UC08-sinh-noi-dung_activity.png)

*Hình 8.8a. UC.08 Sinh tiêu đề, mô tả, hashtag, giờ đăng: Activity Diagram*

![Hình 8.8b. UC.08 Sinh tiêu đề, mô tả, hashtag, giờ đăng: Sequence Diagram](png/uc/UC08-sinh-noi-dung_sequence.png)

*Hình 8.8b. UC.08 Sinh tiêu đề, mô tả, hashtag, giờ đăng: Sequence Diagram*

### 8.9 UC.09 Duyệt và chỉnh sửa gợi ý

![Hình 8.9a. UC.09 Duyệt và chỉnh sửa gợi ý: Activity Diagram](png/uc/UC09-duyet-chinh-sua-goi-y_activity.png)

*Hình 8.9a. UC.09 Duyệt và chỉnh sửa gợi ý: Activity Diagram*

![Hình 8.9b. UC.09 Duyệt và chỉnh sửa gợi ý: Sequence Diagram](png/uc/UC09-duyet-chinh-sua-goi-y_sequence.png)

*Hình 8.9b. UC.09 Duyệt và chỉnh sửa gợi ý: Sequence Diagram*

### 8.10 UC.10 Đăng bán sản phẩm

![Hình 8.10a. UC.10 Đăng bán sản phẩm: Activity Diagram](png/uc/UC10-dang-ban_activity.png)

*Hình 8.10a. UC.10 Đăng bán sản phẩm: Activity Diagram*

![Hình 8.10b. UC.10 Đăng bán sản phẩm: Sequence Diagram](png/uc/UC10-dang-ban_sequence.png)

*Hình 8.10b. UC.10 Đăng bán sản phẩm: Sequence Diagram*

### 8.11 UC.11 Quản lý tin đăng

![Hình 8.11a. UC.11 Quản lý tin đăng: Activity Diagram](png/uc/UC11-quan-ly-tin-dang_activity.png)

*Hình 8.11a. UC.11 Quản lý tin đăng: Activity Diagram*

![Hình 8.11b. UC.11 Quản lý tin đăng: Sequence Diagram](png/uc/UC11-quan-ly-tin-dang_sequence.png)

*Hình 8.11b. UC.11 Quản lý tin đăng: Sequence Diagram*

### 8.12 UC.12 Xem lịch sử gợi ý

![Hình 8.12a. UC.12 Xem lịch sử gợi ý: Activity Diagram](png/uc/UC12-xem-lich-su-goi-y_activity.png)

*Hình 8.12a. UC.12 Xem lịch sử gợi ý: Activity Diagram*

![Hình 8.12b. UC.12 Xem lịch sử gợi ý: Sequence Diagram](png/uc/UC12-xem-lich-su-goi-y_sequence.png)

*Hình 8.12b. UC.12 Xem lịch sử gợi ý: Sequence Diagram*

### 8.13 UC.13 Quản lý đơn bán hàng

![Hình 8.13a. UC.13 Quản lý đơn bán hàng: Activity Diagram](png/uc/UC13-quan-ly-don-ban_activity.png)

*Hình 8.13a. UC.13 Quản lý đơn bán hàng: Activity Diagram*

![Hình 8.13b. UC.13 Quản lý đơn bán hàng: Sequence Diagram](png/uc/UC13-quan-ly-don-ban_sequence.png)

*Hình 8.13b. UC.13 Quản lý đơn bán hàng: Sequence Diagram*

### 8.14 UC.14 Tìm kiếm và lọc sản phẩm

![Hình 8.14a. UC.14 Tìm kiếm và lọc sản phẩm: Activity Diagram](png/uc/UC14-tim-kiem-loc-san-pham_activity.png)

*Hình 8.14a. UC.14 Tìm kiếm và lọc sản phẩm: Activity Diagram*

![Hình 8.14b. UC.14 Tìm kiếm và lọc sản phẩm: Sequence Diagram](png/uc/UC14-tim-kiem-loc-san-pham_sequence.png)

*Hình 8.14b. UC.14 Tìm kiếm và lọc sản phẩm: Sequence Diagram*

### 8.15 UC.15 Xem chi tiết sản phẩm

![Hình 8.15a. UC.15 Xem chi tiết sản phẩm: Activity Diagram](png/uc/UC15-xem-chi-tiet-san-pham_activity.png)

*Hình 8.15a. UC.15 Xem chi tiết sản phẩm: Activity Diagram*

![Hình 8.15b. UC.15 Xem chi tiết sản phẩm: Sequence Diagram](png/uc/UC15-xem-chi-tiet-san-pham_sequence.png)

*Hình 8.15b. UC.15 Xem chi tiết sản phẩm: Sequence Diagram*

### 8.16 UC.16 Quản lý giỏ hàng

![Hình 8.16a. UC.16 Quản lý giỏ hàng: Activity Diagram](png/uc/UC16-quan-ly-gio-hang_activity.png)

*Hình 8.16a. UC.16 Quản lý giỏ hàng: Activity Diagram*

![Hình 8.16b. UC.16 Quản lý giỏ hàng: Sequence Diagram](png/uc/UC16-quan-ly-gio-hang_sequence.png)

*Hình 8.16b. UC.16 Quản lý giỏ hàng: Sequence Diagram*

### 8.17 UC.17 Thanh toán đơn hàng (giả lập)

![Hình 8.17a. UC.17 Thanh toán đơn hàng (giả lập): Activity Diagram](png/uc/UC17-thanh-toan-gia-lap_activity.png)

*Hình 8.17a. UC.17 Thanh toán đơn hàng (giả lập): Activity Diagram*

![Hình 8.17b. UC.17 Thanh toán đơn hàng (giả lập): Sequence Diagram](png/uc/UC17-thanh-toan-gia-lap_sequence.png)

*Hình 8.17b. UC.17 Thanh toán đơn hàng (giả lập): Sequence Diagram*

### 8.18 UC.18 Theo dõi đơn hàng và xác nhận nhận hàng

![Hình 8.18a. UC.18 Theo dõi đơn hàng và xác nhận nhận hàng: Activity Diagram](png/uc/UC18-theo-doi-don-hang_activity.png)

*Hình 8.18a. UC.18 Theo dõi đơn hàng và xác nhận nhận hàng: Activity Diagram*

![Hình 8.18b. UC.18 Theo dõi đơn hàng và xác nhận nhận hàng: Sequence Diagram](png/uc/UC18-theo-doi-don-hang_sequence.png)

*Hình 8.18b. UC.18 Theo dõi đơn hàng và xác nhận nhận hàng: Sequence Diagram*

### 8.19 UC.19 Báo cáo tin vi phạm

![Hình 8.19a. UC.19 Báo cáo tin vi phạm: Activity Diagram](png/uc/UC19-bao-cao-tin-vi-pham_activity.png)

*Hình 8.19a. UC.19 Báo cáo tin vi phạm: Activity Diagram*

![Hình 8.19b. UC.19 Báo cáo tin vi phạm: Sequence Diagram](png/uc/UC19-bao-cao-tin-vi-pham_sequence.png)

*Hình 8.19b. UC.19 Báo cáo tin vi phạm: Sequence Diagram*

### 8.20 UC.20 Quản lý tài khoản

![Hình 8.20a. UC.20 Quản lý tài khoản: Activity Diagram](png/uc/UC20-quan-ly-tai-khoan_activity.png)

*Hình 8.20a. UC.20 Quản lý tài khoản: Activity Diagram*

![Hình 8.20b. UC.20 Quản lý tài khoản: Sequence Diagram](png/uc/UC20-quan-ly-tai-khoan_sequence.png)

*Hình 8.20b. UC.20 Quản lý tài khoản: Sequence Diagram*

### 8.21 UC.21 Gỡ và khôi phục tin đăng

![Hình 8.21a. UC.21 Gỡ và khôi phục tin đăng: Activity Diagram](png/uc/UC21-go-khoi-phuc-tin-dang_activity.png)

*Hình 8.21a. UC.21 Gỡ và khôi phục tin đăng: Activity Diagram*

![Hình 8.21b. UC.21 Gỡ và khôi phục tin đăng: Sequence Diagram](png/uc/UC21-go-khoi-phuc-tin-dang_sequence.png)

*Hình 8.21b. UC.21 Gỡ và khôi phục tin đăng: Sequence Diagram*

### 8.22 UC.22 Xử lý báo cáo vi phạm

![Hình 8.22a. UC.22 Xử lý báo cáo vi phạm: Activity Diagram](png/uc/UC22-xu-ly-bao-cao_activity.png)

*Hình 8.22a. UC.22 Xử lý báo cáo vi phạm: Activity Diagram*

![Hình 8.22b. UC.22 Xử lý báo cáo vi phạm: Sequence Diagram](png/uc/UC22-xu-ly-bao-cao_sequence.png)

*Hình 8.22b. UC.22 Xử lý báo cáo vi phạm: Sequence Diagram*

### 8.23 UC.23 Giám sát hệ thống

![Hình 8.23a. UC.23 Giám sát hệ thống: Activity Diagram](png/uc/UC23-giam-sat-he-thong_activity.png)

*Hình 8.23a. UC.23 Giám sát hệ thống: Activity Diagram*

![Hình 8.23b. UC.23 Giám sát hệ thống: Sequence Diagram](png/uc/UC23-giam-sat-he-thong_sequence.png)

*Hình 8.23b. UC.23 Giám sát hệ thống: Sequence Diagram*

### 8.24 UC.24 Quản lý hồ sơ cá nhân

![Hình 8.24a. UC.24 Quản lý hồ sơ cá nhân: Activity Diagram](png/uc/UC24-quan-ly-ho-so_activity.png)

*Hình 8.24a. UC.24 Quản lý hồ sơ cá nhân: Activity Diagram*

![Hình 8.24b. UC.24 Quản lý hồ sơ cá nhân: Sequence Diagram](png/uc/UC24-quan-ly-ho-so_sequence.png)

*Hình 8.24b. UC.24 Quản lý hồ sơ cá nhân: Sequence Diagram*

### 8.25 UC.25 Xem hồ sơ và đánh giá người bán

![Hình 8.25a. UC.25 Xem hồ sơ và đánh giá người bán: Activity Diagram](png/uc/UC25-ho-so-danh-gia-nguoi-ban_activity.png)

*Hình 8.25a. UC.25 Xem hồ sơ và đánh giá người bán: Activity Diagram*

![Hình 8.25b. UC.25 Xem hồ sơ và đánh giá người bán: Sequence Diagram](png/uc/UC25-ho-so-danh-gia-nguoi-ban_sequence.png)

*Hình 8.25b. UC.25 Xem hồ sơ và đánh giá người bán: Sequence Diagram*

### 8.26 UC.26 Nhắn tin mua bán

![Hình 8.26a. UC.26 Nhắn tin mua bán: Activity Diagram](png/uc/UC26-nhan-tin-mua-ban_activity.png)

*Hình 8.26a. UC.26 Nhắn tin mua bán: Activity Diagram*

![Hình 8.26b. UC.26 Nhắn tin mua bán: Sequence Diagram](png/uc/UC26-nhan-tin-mua-ban_sequence.png)

*Hình 8.26b. UC.26 Nhắn tin mua bán: Sequence Diagram*

### 8.27 UC.27 Quản lý yêu thích

![Hình 8.27a. UC.27 Quản lý yêu thích: Activity Diagram](png/uc/UC27-quan-ly-yeu-thich_activity.png)

*Hình 8.27a. UC.27 Quản lý yêu thích: Activity Diagram*

![Hình 8.27b. UC.27 Quản lý yêu thích: Sequence Diagram](png/uc/UC27-quan-ly-yeu-thich_sequence.png)

*Hình 8.27b. UC.27 Quản lý yêu thích: Sequence Diagram*

### 8.28 UC.28 Quản lý hạn mức AI

![Hình 8.28a. UC.28 Quản lý hạn mức AI: Activity Diagram](png/uc/UC28-quan-ly-han-muc-ai_activity.png)

*Hình 8.28a. UC.28 Quản lý hạn mức AI: Activity Diagram*

![Hình 8.28b. UC.28 Quản lý hạn mức AI: Sequence Diagram](png/uc/UC28-quan-ly-han-muc-ai_sequence.png)

*Hình 8.28b. UC.28 Quản lý hạn mức AI: Sequence Diagram*

### 8.29 UC.29 Xem và đồng ý điều khoản, quyền riêng tư

![Hình 8.29a. UC.29 Xem và đồng ý điều khoản, quyền riêng tư: Activity Diagram](png/uc/UC29-dieu-khoan-quyen-rieng-tu_activity.png)

*Hình 8.29a. UC.29 Xem và đồng ý điều khoản, quyền riêng tư: Activity Diagram*

![Hình 8.29b. UC.29 Xem và đồng ý điều khoản, quyền riêng tư: Sequence Diagram](png/uc/UC29-dieu-khoan-quyen-rieng-tu_sequence.png)

*Hình 8.29b. UC.29 Xem và đồng ý điều khoản, quyền riêng tư: Sequence Diagram*

### 8.30 UC.30 Xem thông báo

![Hình 8.30a. UC.30 Xem thông báo: Activity Diagram](png/uc/UC30-xem-thong-bao_activity.png)

*Hình 8.30a. UC.30 Xem thông báo: Activity Diagram*

![Hình 8.30b. UC.30 Xem thông báo: Sequence Diagram](png/uc/UC30-xem-thong-bao_sequence.png)

*Hình 8.30b. UC.30 Xem thông báo: Sequence Diagram*

---

## Phụ lục. Tệp nguồn của các sơ đồ

Các sơ đồ được vẽ bằng draw.io; tệp nguồn nằm cùng thư mục với tài liệu này, ảnh PNG nằm trong thư mục `png/`.

| Mục | Tệp nguồn | Số trang (số hình) |
|---|---|---|
| 1 | `01-use-case.drawio` | 1 |
| 2 | `02-c4-system-context.drawio` | 1 |
| 3 | `03-c4-container.drawio` | 1 |
| 4 | `04-c4-component.drawio` | 6 |
| 5 | `05-c4-code.drawio` | 19 |
| 6 | `06-erd.drawio` | 2 |
| 7 | `07-class-diagram.drawio` | 4 |
| 8 | `uc/UC01-….drawio` đến `uc/UC30-….drawio` | 2 mỗi tệp (Activity, Sequence) |
