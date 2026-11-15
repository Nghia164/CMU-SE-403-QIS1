# MASM Web (Next.js)

Web cho người mua và người bán, nối **API thật** của Backend (Go) qua `@masm/api-client` (type sinh từ `docs/openapi.yaml`).
Giao diện dùng **MASM Design System** ở `../design-system` (import qua alias `@ds/*`), client API dùng chung ở `../api-client` (alias `@api/*`).

## Chạy
```bash
# 1. Backend (kho RAM + dữ liệu mẫu; AI giả lập khi chưa đặt AI_SERVICE_URL)
cd backend && SEED_DEMO=true go run ./cmd/api          # http://localhost:8080
# 2. Web
cd frontend/landing && npm install
npm run dev                                            # hoặc: npm run build && npm start -- -p 3001
npm run typecheck
```
Tài khoản mẫu: `seller@masm.vn` và `buyer@masm.vn` (mật khẩu `Demo@12345`).

Biến môi trường (xem `.env.example`): `NEXT_PUBLIC_API_URL` (mặc định `http://localhost:8080`), `API_INTERNAL_URL` (tùy chọn, địa chỉ backend khi SSR chạy trong mạng nội bộ), `NEXT_PUBLIC_SITE_URL` (cho sitemap, robots).
Backend cho phép CORS từ `http://localhost:3000` và `:3001` theo mặc định (`ALLOWED_ORIGINS`). Trên Windows, cổng 3000 đôi khi bị hệ thống giữ chỗ (lỗi `EACCES`), khi đó dùng 3001.

## Kiểm thử e2e (Playwright)
```bash
# cần backend vừa khởi động mới (kho RAM, dữ liệu mẫu) và web đã build + start
npm run e2e                  # toàn bộ: luồng người bán, người mua, thiết kế, hiệu năng
npx playwright test --project=mobile
```
- `e2e/marketplace.spec.ts`: duyệt và tìm không dấu, lọc giá, đăng ký có ô đồng ý (không tick sẵn), giỏ hàng, thanh toán giả lập, người bán giao, người mua nhận hàng và đánh giá, yêu thích, nhắn tin, báo cáo, đăng thủ công và đăng bằng AI (nút Đăng khóa đến khi tick), phân quyền.
- `e2e/design.spec.ts`: không tràn ngang ở 375px, vùng chạm 44px, focus-visible, dark mode, tiền `1.450.000 ₫`, không emoji, màu nút chính không phải amber.
- `e2e/perf.spec.ts`: LCP ≤ 2 giây với 4G và CPU chậm 4 lần giả lập.
Các test thay đổi dữ liệu (mua hết một tin) nên mỗi lần chạy cần backend mới. Cần Chromium của Playwright 1.57 (`npx playwright install chromium`).

## Cấu trúc
```
src/app/        trang (App Router): /, /listing/[id], /seller/[id], /cart, /checkout, /orders, /orders/[id], /sell,
                /saved, /messages, /messages/[id], /me, /my/listings, /my/orders, /my/ai-history, /login, /register,
                /terms, /privacy, sitemap.xml, robots.txt
src/components/ ds.tsx (cổng duy nhất tới design system), Providers (phiên, tin đã lưu, giỏ, giao diện), Header, ListingGrid,
                Filters, ListingDetail, SellWizard, CartViews, OrderViews, MyViews, MessageViews, ProfileView, TermsGate...
src/lib/        client.ts (api-client + token), api.ts (dữ liệu công khai cho SSR), ai.ts (tải ảnh, job AI), notifications.ts, format.ts
content/        terms.md, privacy.md: bản chép từ docs/TERMS-OF-SERVICE.md và docs/PRIVACY-POLICY.md (sửa docs thì chép lại)
e2e/            kiểm thử Playwright
```

## Hành vi cần biết
- **Phiên:** access token và refresh token lưu trong `localStorage` (đọc được nếu có XSS; khi triển khai thật nên chuyển refresh token sang cookie HttpOnly). Gặp 401 thì tự làm mới một lần; hết hạn thật thì về `/login?expired=1`.
- **SSR/ISR:** trang chi tiết tin và hồ sơ người bán render ở server (có `generateMetadata`, JSON-LD, Open Graph), Next giữ 30 giây. Danh sách tin luôn lấy mới (backend cache 30 giây và tự mất hiệu lực khi tin đổi) nên tin vừa đăng hiện ngay.
- **AI chỉ đề xuất:** khối AI màu amber, có Sửa và Tạo lại; nút Đăng khóa đến khi tick xác nhận. Hết lượt, AI lỗi hoặc lỗi tải ảnh thì vẫn đăng thủ công. Bản nháp tự lưu để rời trang quay lại vẫn còn.
- **Ảnh:** ảnh tải lên chỉ để AI phân tích; API tin đăng hiện chưa trả ảnh nên thẻ tin dùng biểu tượng theo danh mục.
- **Thanh toán giả lập:** bấm Thanh toán là đơn được ghi nhận; không có cổng thanh toán, hoàn tiền hay hủy đơn.
