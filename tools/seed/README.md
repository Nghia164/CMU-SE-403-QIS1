# Dữ liệu trình diễn (showcase)

Bộ dữ liệu làm cho MASM trông như một chợ đã hoạt động nhiều tháng: người mua đông, tin đăng đa dạng, đơn hàng ở đủ trạng thái, đánh giá, trò chuyện, báo cáo chờ xử lý, thống kê AI. Dùng cho demo và bảo vệ đồ án. **Không bật ở bản chạy thật.**

## Quy mô

| Thành phần | Số lượng |
|---|---|
| Tài khoản | 58 mẫu (14 người bán, 44 người mua, 2 bị khóa) + Admin của bạn |
| Tin đăng | 178: 112 đang bán, 52 đã bán, 7 ẩn, 7 bị Admin gỡ; mỗi tin 1 đến 3 ảnh minh họa |
| Đơn hàng | 52 (đã thanh toán, đang giao, đã giao), trải trong 4 tháng |
| Đánh giá | 41 (1 bị Admin ẩn) |
| Tin nhắn | 128 hội thoại, 601 tin nhắn |
| Báo cáo | 16 (6 chờ xử lý) |
| Khác | 121 job AI (14 lỗi) kèm giá đề xuất, 383 yêu thích, 487 thông báo, 151 dòng nhật ký |

Mọi mốc thời gian là "số phút trước lúc nạp", nên trang luôn có tin vừa đăng cách đây vài phút và đơn mới trong ngày.

## Cách bật

Backend tự nạp khi khởi động (chạy nền, idempotent: đã có thì bỏ qua):

| Biến | Ý nghĩa |
|---|---|
| `SEED_SHOWCASE=true` | Nạp dữ liệu. **Bật sẵn** khi chạy dev và trong `docker-compose.yml` (bản demo); đặt `false` khi có người dùng thật |
| `SEED_SHOWCASE_PASSWORD` | Mật khẩu chung của tài khoản mẫu. Dev mặc định `Demo@12345`; để trống trên máy chủ thì ngẫu nhiên (chỉ Admin xem được) |
| `MEDIA_BASE_URL` | Nơi phục vụ ảnh (`<MEDIA_BASE_URL>/seed/<id>-1.jpg`). Để trống và chưa có R2 thì backend tự dùng `<API_PUBLIC_URL>/media` |

Ảnh mẫu (khoảng 3,7 MB) nằm ở `backend/internal/devmedia/seed/` và **được nhúng vào binary backend**; backend phục vụ ở `GET /media/seed/<id>-1.jpg`. Không cần cấu hình gì thêm khi chưa dùng R2: `MEDIA_BASE_URL` tự bằng `<API_PUBLIC_URL>/media` (dev: `http://localhost:8080/media`). Trên máy chủ công khai, đặt `API_PUBLIC_URL` là địa chỉ công khai của API (ví dụ `https://api.masm.vn`).

Cùng gói `devmedia` còn nhận ảnh người bán tải lên khi chưa có R2 (giữ trong RAM, tối đa 400 ảnh, mất khi khởi động lại), nên luồng Đăng tin chạy được ở dev và demo. Có R2 thì dùng R2 và phải đặt `MEDIA_BASE_URL` là tên miền của bucket; muốn hiện ảnh mẫu khi đó, tải bộ ảnh mẫu lên bucket bằng công cụ có sẵn (idempotent, khoảng 20 giây):
`set -a; . infra/.env; set +a; (cd backend && go run ./cmd/seedmedia)`.

Thiếu `MEDIA_BASE_URL` thì tin vẫn hiện, chỉ dùng biểu tượng theo danh mục thay cho ảnh.

Tài khoản thử (mật khẩu theo `SEED_SHOWCASE_PASSWORD`): người bán `khoa.tran@demo.masm.vn`, `ha.nguyen@demo.masm.vn`; mọi email có dạng `<tên>.<họ>@demo.masm.vn`. Xem danh sách trong Admin hoặc `showcase.json`.

## Sinh lại dữ liệu

```
python tools/seed/gen_showcase.py              # JSON và ảnh
python tools/seed/gen_showcase.py --no-images  # chỉ JSON
```

Cần Python với `playwright` (đã cài Chromium) và `Pillow`; biểu tượng lấy từ `frontend/mobile/node_modules/lucide-react-native` (chạy `npm install` ở đó trước). Hạt giống cố định nên chạy lại cho đúng kết quả cũ. Muốn đổi sản phẩm, người bán hoặc phân bố thì sửa `catalog.py` và `gen_showcase.py`.

Kết quả ghi vào:

- `backend/internal/store/seeddata/showcase.json`, được nhúng vào backend (`go:embed`) và nạp bởi `store.SeedShowcase`.
- `backend/internal/devmedia/seed/*.jpg` và `*.thumb.jpg`.

## Giới hạn cần biết

- **Ảnh là minh họa**, dựng từ biểu tượng Lucide (giấy phép ISC) trên phông nền màu, không phải ảnh chụp thật. Khi có ảnh thật, tải lên cùng khóa `seed/<id>-<n>.jpg` (và `.thumb.jpg`) để thay.
- Tên người, số điện thoại (`0900000xxx`), địa chỉ và nội dung đánh giá đều là giả. Email dùng miền `demo.masm.vn`.
- Mô tả tin và nội dung trò chuyện sinh từ mẫu câu nên có lặp ý; đủ cho demo, chưa phải văn bản thật.
- Thanh toán là giả lập như mọi nơi khác trong dự án (`PaymentRef` bắt đầu bằng `DEMO-`).
