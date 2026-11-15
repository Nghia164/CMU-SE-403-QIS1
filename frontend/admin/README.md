# MASM Admin

Trang quản trị (React/Next.js) nối **API thật** của Backend qua `@masm/api-client` (alias `@api/*`), dùng MASM Design System (alias `@ds/*`). Chỉ tài khoản vai trò Admin vào được.

```
cd backend && SEED_DEMO=true go run ./cmd/api          # http://localhost:8080 (admin@masm.vn / Admin@12345)
cd frontend/admin && npm install
npm run dev                                            # http://localhost:3001
npm run typecheck
```
Biến môi trường: `NEXT_PUBLIC_API_URL` (mặc định `http://localhost:8080`), `NEXT_PUBLIC_GRAFANA_URL` (bật nút mở Grafana ở Tổng quan). Cổng 3001 nằm trong `ALLOWED_ORIGINS` mặc định của backend.

## Màn hình
| Màn hình | Việc làm được |
|---|---|
| Tổng quan | KPI hệ thống, thống kê AI, liên kết Grafana, báo cáo chờ, hoạt động quản trị gần đây |
| Tài khoản | Tìm không dấu, lọc theo trạng thái, **khóa kèm lý do** (5 đến 300 ký tự, ghi vào nhật ký), mở khóa; không khóa được Admin |
| Quản lý tin | Xem mọi trạng thái, xem bản người bán đăng đặt cạnh bản AI gợi ý, **gỡ kèm lý do**, khôi phục. Không có bước duyệt trước: tin hiển thị ngay, Admin chỉ gỡ sau |
| Báo cáo vi phạm | Lọc theo trạng thái và loại; xử lý: bỏ qua, cảnh cáo, gỡ tin, khóa tài khoản, kèm ghi chú nội bộ |
| Đơn hàng | Mọi đơn (thanh toán giả lập), tên người mua và người bán |
| Đánh giá | Ẩn hoặc hiện lại đánh giá vi phạm (đánh giá ẩn không tính điểm) |
| Danh mục | Thêm, sửa, xóa; danh mục còn tin hoặc là "Khác" thì không xóa được |
| AI | Thống kê gợi ý, chất lượng giá AI (so với giá niêm yết và giá bán thực, xuất CSV), hạn mức mặc định và riêng |
| Nhật ký quản trị | 200 dòng mới nhất, chỉ-ghi-thêm |

Hash URL (`#/acc`, `#/rep`...) giữ màn hình khi tải lại. Có chế độ tối, menu thu gọn trên điện thoại, vùng chạm 44px.

## Kiểm thử e2e (Playwright)
```
cd backend && SEED_DEMO=true go run ./cmd/api     # backend MỚI mỗi lần chạy (test đổi dữ liệu)
cd frontend/admin && npm run build && npm start   # cổng 3001
npm run e2e
```
`e2e/admin.spec.ts` (10 test): chặn tài khoản không phải Admin, đăng nhập, xử lý báo cáo gỡ tin rồi khôi phục, gỡ tin cần lý do, khóa tài khoản (người bị khóa không đăng nhập được) rồi mở khóa và kiểm nhật ký, danh mục, hạn mức AI, ẩn đánh giá, đơn hàng, dark mode, đăng xuất. `e2e/design.spec.ts`: 375px không tràn ngang, vùng chạm 44px.

## Chưa làm
- Token lưu trong `localStorage` (đọc được nếu có XSS); khi triển khai thật nên dùng cookie HttpOnly và đặt Admin sau Cloudflare Access hoặc danh sách IP.
- Chưa có phân trang phía server cho danh sách tài khoản, đơn và tin (backend trả toàn bộ); ổn với quy mô đồ án.
- Chưa có thông báo realtime cho Admin và chưa có ngưỡng AI chỉnh được (backend không có cài đặt này).
