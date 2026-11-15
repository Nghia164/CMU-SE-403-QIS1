# MASM mobile (React Native, Expo)

App cho người mua và người bán, dùng chung API và token thiết kế với web.

## Hiện trạng

| Việc | Trạng thái |
|---|---|
| F1 Khung dự án, điều hướng, client API dùng chung, token thiết kế, lưu token bằng Keychain/Keystore | Xong |
| F2 Đăng ký (đồng ý điều khoản), đăng nhập, đăng xuất, quên mật khẩu, làm mới phiên | Xong |
| F3 Người bán: chụp ảnh, wizard AI, tin của tôi, đơn bán | Xong (chưa thử trên thiết bị) |
| F4 Người mua: tìm kiếm, lọc, giỏ hàng, thanh toán giả lập, đơn của tôi, báo cáo | Xong (chưa thử trên thiết bị) |
| F5 Hồ sơ, đánh giá, nhắn tin, yêu thích, thông báo | Xong (chưa thử trên thiết bị) |
| F6 Thông báo đẩy, mất mạng, bản nháp | Mã đã có; cần EAS, khóa FCM/APNs và máy thật để nhận push |
| F7 Thử trên máy thật, build bản thử | Đã có `eas.json` và danh sách kiểm tra dưới đây; chưa chạy |

Đã kiểm tra bằng máy: `npm run typecheck`, `npm test` (16 test cho phần logic thuần), `expo export` cho Android và iOS. **Chưa chạy trên emulator hay thiết bị**, nên giao diện và các luồng dưới đây chưa được nhìn tận mắt.

## Chạy

```sh
cd frontend/mobile
cp .env.example .env.local          # sửa EXPO_PUBLIC_API_URL nếu cần
npm install
npm start                            # mở Expo Go hoặc emulator
```

`EXPO_PUBLIC_API_URL` gồm cả `/api/v1`. Android emulator gọi máy chủ dev bằng `10.0.2.2`; thiết bị thật dùng IP LAN của máy dev (không cần thêm origin vào `ALLOWED_ORIGINS` vì app native không gửi header `Origin`). Backend dev: `cd backend && SEED_DEMO=true go run ./cmd/api` (tài khoản mẫu `buyer@masm.vn`, `seller@masm.vn`, mật khẩu `Demo@12345`).

Kiểm tra: `npm run typecheck`, `npm test`, `npm run export:android` (đóng gói thử bằng Metro, không cần thiết bị).

Trên Windows, nếu Metro báo không tìm thấy `@masm/api-client`: `metro.config.js` đã trỏ thẳng tới `frontend/api-client` nên không cần liên kết trong `node_modules`.

## Cấu trúc

```
app/                  expo-router
  (auth)/             đăng nhập, đăng ký, quên mật khẩu
  (app)/(tabs)/       Khám phá, Giỏ hàng (người mua), Bán hàng (người bán), Tin nhắn, Tôi
  (app)/              chi tiết tin, thanh toán, đơn hàng, chat, trang người bán, yêu thích, thông báo, sửa hồ sơ, báo cáo
  (app)/sell/new.tsx  wizard đăng tin có AI (4 bước)
src/api.ts            client @masm/api-client + TokenStore bằng expo-secure-store
src/auth.tsx          AuthProvider: khôi phục phiên, đăng nhập/đăng ký/đăng xuất, sự kiện hết phiên
src/data.ts           mọi lời gọi API của app (không giữ type riêng, type lấy từ OpenAPI)
src/shop.tsx          yêu thích, giỏ, số thông báo chưa đọc, nối thông báo đẩy vào điều hướng
src/push.ts           đăng ký thiết bị nhận push
src/useLoad.ts        tải dữ liệu: đang tải, lỗi, kéo để làm mới, tải lại khi quay lại màn, bản lưu để xem khi mất mạng
src/net.tsx           dải báo ngoại tuyến
src/storage.ts        lưu cục bộ không nhạy cảm (nháp, danh sách gần nhất). Token KHÔNG nằm ở đây
src/sell.ts, format.ts, validation.ts   logic thuần, có test
src/theme.ts, ui.tsx, kit.tsx           token MASM Design System và thành phần giao diện
metro.config.js       cho Metro đọc frontend/api-client
```

## Quy ước

- Giao diện bám [docs/DESIGN-SYSTEM.md](../../docs/DESIGN-SYSTEM.md): amber chỉ cho gợi ý AI, teal là primary, vùng chạm tối thiểu 44px, tiếng Việt có dấu, giá `1.450.000 ₫`, không emoji.
- Chưa đăng nhập thì chỉ thấy nhóm `(auth)`; bộ bảo vệ ở `app/_layout.tsx`. Tab hiện theo vai trò: quản trị viên dùng web nên không có Giỏ hàng, Bán hàng, Tin nhắn.
- Mất mạng khi mở app không làm mất phiên: chỉ khi làm mới token thất bại (api-client đã xóa token) mới quay về đăng nhập.
- Đổi API thì sửa `docs/openapi.yaml` rồi `npm run generate` trong `frontend/api-client`; mobile không giữ type riêng.
- Biến `EXPO_PUBLIC_*` được đóng vào app, không bao giờ đặt khóa bí mật vào đó.
- Danh sách theo người dùng (đơn, giỏ, tin nhắn) không được lưu lại cục bộ, để máy dùng chung không lộ dữ liệu người trước. Chỉ danh sách tin công khai và danh mục được lưu để xem khi mất mạng.

## Mất mạng và bản nháp (F6)

- Dải “Bạn đang ngoại tuyến” hiện ở các màn chính (NetInfo). Lỗi gọi API hiện thông điệp tiếng Việt kèm nút “Thử lại”; dữ liệu đã tải vẫn được giữ trên màn hình.
- Khám phá hiện danh sách đã lưu lần trước khi mở mà chưa có mạng.
- Wizard đăng tin tự lưu bản nháp trên máy sau mỗi thay đổi (`masm_wizard_v1_<id người dùng>`) và phản chiếu lên máy chủ qua `/drafts` (cùng định dạng với web nên mở tiếp được ở web). Thoát app giữa chừng rồi vào lại thì có thẻ “Tiếp tục”. Ảnh đã tải lên được giữ theo key; ảnh mới chọn mà chưa tải lên thì phải chọn lại.
- Bấm thanh toán lặp lại khi mạng chập chờn không tạo đơn thứ hai (khóa `Idempotency-Key` giữ nguyên cho tới khi thành công).

## Thông báo đẩy (F6)

Luồng: bật công tắc “Thông báo đẩy” ở tab Tôi, app xin quyền, lấy Expo push token và gửi `PUT /me/devices`. Khi backend tạo thông báo (đơn mới, tin nhắn, AI xong...) và có `PUSH_ENABLED=true`, nó gửi tới Expo Push Service, dịch vụ này chuyển tiếp qua FCM (Android) hoặc APNs (iOS). Chạm vào thông báo mở đúng màn (đơn, chat, tin). Đăng xuất thì gỡ thiết bị khỏi tài khoản.

Cần làm một lần (không làm được trong repo):

1. `npm i -g eas-cli && eas login && eas init` ở `frontend/mobile`; lệnh này ghi `extra.eas.projectId` vào `app.json`.
2. Android: tạo dự án Firebase, tải `google-services.json`, đặt đường dẫn vào `android.googleServicesFile` trong `app.json`, tải khóa FCM v1 lên bằng `eas credentials`.
3. iOS: cần tài khoản Apple Developer; `eas credentials` tạo khóa APNs.
4. Backend: đặt `PUSH_ENABLED=true` (và `EXPO_ACCESS_TOKEN` nếu bật Enhanced Security).
5. Cài bản build (không phải Expo Go; Expo Go trên Android không nhận push từ xa) lên máy thật.

Máy ảo iOS không có push; app báo “chỉ hoạt động trên thiết bị thật”.

## Danh sách kiểm tra trên thiết bị thật (F7)

Build bản thử: `eas build --profile preview --platform android` (APK cài trực tiếp) rồi `--platform ios` khi có tài khoản Apple. Sửa `EXPO_PUBLIC_API_URL` trong `eas.json` thành địa chỉ backend công khai. Chạy từng mục với tài khoản người mua và người bán, tick khi đạt:

- [ ] Đăng ký tài khoản mới (không tick điều khoản thì bị chặn), đăng xuất, đăng nhập lại
- [ ] Tắt hẳn app rồi mở lại: vẫn đăng nhập; bật chế độ máy bay rồi mở app: không bị đăng xuất
- [ ] Quên mật khẩu: nhận email, đặt lại trên web, đăng nhập bằng mật khẩu mới
- [ ] Khám phá: tìm “may anh” ra “Máy ảnh”, lọc giá, sắp xếp, cuộn tới trang 2, kéo để tải lại, mất mạng vẫn thấy danh sách cũ
- [ ] Người mua: thêm giỏ, thanh toán, thấy đơn; bấm thanh toán hai lần liên tiếp chỉ ra một đơn
- [ ] Người bán: chụp 2 ảnh, AI chạy xong, sửa nội dung, đăng; ép hết lượt AI vẫn đăng thủ công được
- [ ] Nháp: đang soạn thì tắt app, mở lại thấy thẻ “Tiếp tục”; mở được bản nháp ở web
- [ ] Người bán giao hàng, người mua xác nhận đã nhận rồi đánh giá; điểm hiện ở trang người bán
- [ ] Tin nhắn: gửi hai chiều giữa hai máy, số chưa đọc đúng
- [ ] Yêu thích; tin đã bán hiện nhãn “Đã bán” trong danh sách yêu thích
- [ ] Báo cáo tin: gửi hai lần cho cùng tin thì lần hai báo đã báo cáo
- [ ] Push: đóng app, máy kia gửi tin nhắn, thông báo tới và chạm vào mở đúng cuộc trò chuyện
- [ ] Đăng xuất rồi đăng nhập tài khoản khác trên cùng máy: không còn push của tài khoản trước, không thấy dữ liệu cũ
- [ ] Chế độ tối; cỡ chữ hệ thống lớn nhất; TalkBack hoặc VoiceOver đọc được nút, ô nhập và thông báo lỗi
- [ ] Máy ảnh bị từ chối quyền: có thông báo hướng dẫn và vẫn chọn được ảnh từ thư viện

## Chưa làm

- Tính lại giá theo tên sản phẩm đã sửa trong wizard (web có, tốn một lượt AI)
- Ảnh đại diện, sửa tin đã đăng, ảnh trên thẻ tin (tin hiện chưa có ảnh trong API)
- Realtime thật cho thông báo và chat khi đang mở app (React Native không đọc được SSE; hiện hỏi định kỳ)
