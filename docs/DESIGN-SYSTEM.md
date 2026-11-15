# MASM Design System (tóm tắt để dựng frontend)

**Nguồn:** dự án Claude Design "MASM Design System" (https://claude.ai/design/p/18ce8cef-7eaf-42de-bdd0-cb043597483f), được tạo từ phần mô tả của nhóm. Không có logo, Figma hay mã nguồn nào được cung cấp; nếu sau này có, chúng ghi đè các giá trị ở đây.

> Tài liệu này tóm tắt README của design system. **File thật** (tokens, component, UI kit) nằm ở [frontend/design-system/](../frontend/design-system/); xem mục 11 để biết cấu trúc thư mục.

## 1. Bối cảnh sản phẩm

- **Luồng người bán:** chụp ảnh, AI nhận diện, AI đề xuất khoảng giá (bán nhanh / tối ưu, kèm độ tin cậy và nguồn so sánh), AI soạn tiêu đề, mô tả, hashtag, người bán duyệt và sửa, tick xác nhận, đăng.
- **Luồng người mua:** tìm kiếm, xem tin, thêm vào giỏ, bấm "Thanh toán" (giả lập, ADR 0004), theo dõi đơn (đã thanh toán, đang giao, hoàn tất), bấm "Đã nhận hàng", đánh giá.
- **Ba bề mặt:** Web (Next.js), Mobile (React Native), Admin (React).

## 2. Nguyên tắc cốt lõi: AI chỉ đề xuất

- Mọi đầu ra của AI được đánh dấu **màu hổ phách (amber)**, có icon sparkles và nhãn "AI gợi ý".
- Luôn có nút **Sửa** và **Tạo lại**.
- Nút **Đăng** bị khóa cho đến khi người bán tick ô xác nhận. Gợi ý khi khóa: "Tick xác nhận ở trên để bật nút Đăng".
- Khi người bán sửa một giá trị do AI đưa ra, giá trị đó **mất kiểu amber** (trở thành quyết định của người bán: thẻ trung tính, màu teal).
- Câu chữ chuẩn: "AI chỉ đề xuất. Bạn là người quyết định giá bán cuối cùng."
- Amber **chỉ dành cho AI**, không dùng cho cảnh báo, khuyến mãi hay đánh giá sao.

## 3. Màu sắc

| Vai trò | Giá trị |
|---|---|
| Primary (tái sử dụng, tin cậy, hành động của người dùng) | Teal `--teal-600 #157260` (hover đậm một bậc: 700) |
| Nền ứng dụng | Sand `--sand-50 #F7F5F0`, thẻ màu trắng |
| AI | Amber, alias `--ai-*` (nền amber-50, viền 1px bằng `--shadow-ai`) |
| Cảnh báo / Lỗi / Thành công / Thông tin | clay `--clay-600` / đỏ / xanh lá / xanh dương |

- **Dark mode:** đặt `data-theme="dark"` trên phần tử tổ tiên. Nền `#141310`, thẻ `#1F1D19`, primary chuyển sang teal sáng chữ tối, AI thành nền amber đậm chữ amber nhạt.
- Nền phẳng, **không gradient** (ngoại lệ duy nhất: skeleton shimmer của AI). Panel hero dùng `--primary-soft` phẳng.

## 4. Chữ

- **Be Vietnam Pro** cho toàn bộ giao diện (thiết kế cho dấu tiếng Việt); **JetBrains Mono** cho mã và ID.
- Tiêu đề 700, tracking -0.02em. Thân bài 16px/1.55 trên mobile (tránh iOS tự zoom), 14px cho giao diện dày.
- Giá tiền 700 đến 800, số dạng tabular.
- Phông tải từ Google Fonts (`tokens/fonts.css`); đổi sang phông tự host nếu dự án có.

## 5. Khoảng cách, bo góc, đổ bóng, chuyển động

- **Khoảng cách:** cơ sở 4px, có nửa bậc 2px (`--space-1` đến `--space-11` = 2 đến 64px). Lề 16px mobile, 24px desktop; container 1200px. Vùng chạm tối thiểu 44px (`--control-h-md`).
- **Bo góc:** 6 (chip, nhãn trên ảnh), 10 (ô nhập), 14 (thẻ), 20 (sheet, hero), full (pill, chip danh mục).
- **Thẻ:** nền trắng, viền 1px `--border-default`, bo 14, `--shadow-sm`. Thẻ tương tác nâng lên `--shadow-md` và dịch lên 1px khi hover, có focus ring khi focus-within.
- **Đổ bóng:** mềm, ám ấm (không dùng đen thuần), bốn bậc xs đến lg; lg chỉ cho hộp thoại và toast.
- **Chuyển động:** ease-out nhanh `cubic-bezier(.2,.7,.2,1)`: 120ms hover, 200ms công tắc, 320ms hộp thoại và thanh đo. Tắt hết khi `prefers-reduced-motion`.
- **Hover/press/focus:** hover đậm một bậc; nhấn dịch xuống 1px; **focus luôn hiện** vòng 3px teal qua `:focus-visible`. Không dùng scale hay nảy.

## 6. Bố cục

- Mobile trước. Nút hành động chính nằm ở **thanh dưới dính** trên mobile, **cột phải dính** trên desktop.
- Lưới tin đăng 2, 3, 4 cột. Hộp thoại trên mobile là bottom sheet.
- Ảnh sản phẩm vuông 1:1 trong lưới, 4:3 ở trang chi tiết, **không áp bộ lọc** (đồ cũ cần trung thực). Ô giữ chỗ: nền sand lõm kèm icon Lucide.

## 7. Thành phần (React, class tiền tố `.masm-`)

| Nhóm | Thành phần |
|---|---|
| core | Icon, Button, IconButton, Badge, Card |
| forms | Input, Select, Checkbox, Radio, Switch |
| feedback | Dialog, Toast, Tooltip, Spinner |
| navigation | Tabs, Stepper |
| marketplace | ListingCard, Price (+ `formatVND`) |
| ai | AiBadge, AiSuggestion, AiPriceRange, AiProgress, ConfidenceBar |
| listing | ListingWizard, PhotoUploader, PublishConfirm |
| checkout | PaymentMethodPicker, OrderStatus |
| admin | DataTable, StatCard |

Kiểu dáng nằm trong `components/components.css`; trang chỉ cần liên kết `styles.css` (import `tokens/*.css` và `components/components.css`).

## 8. Quy tắc nội dung (tiếng Việt)

- **Tiếng Việt có dấu đầy đủ.** Tiếng Anh chỉ cho danh từ riêng (iPhone, Samsung).
- Giọng thân thiện, giản dị, đáng tin; xưng "bạn", không dùng "quý khách"; chỉ một dấu "!" cho thành công ("Đã đăng tin!").
- AI dùng chữ **gợi ý / đề xuất**, không dùng "quyết định".
- Nút bắt đầu bằng động từ, viết hoa chữ đầu câu: "Đăng tin", "Thêm vào giỏ", "Thanh toán", "Đã nhận hàng", "Tạo lại", "Sửa", "Tự nhập giá", "Huỷ và nhập thủ công".
- **Số tiền:** `1.450.000 ₫` (dấu chấm ngăn nghìn, hậu tố ₫); dạng ngắn ở dashboard: `412 tr ₫`. **Ngày:** dd/mm/yyyy, giờ HH:mm. Thời gian tương đối: "2 giờ trước", "Hôm qua". Mã đơn dùng chữ mono: `DH-2611-08427`.
- **Thang tình trạng:** Mới, Như mới, Tốt, Khá, Cũ.
- **Lỗi:** nói rõ sai gì và cách sửa ("Số điện thoại chưa đúng định dạng").
- **Không dùng emoji**; chỉ dùng ký hiệu "₫".
- Ví dụ khẩu hiệu: "Đồ cũ, giá đúng, bán nhanh".

## 9. Biểu tượng

- **Lucide** (nét 2px ở 24px, đầu tròn), nạp từ CDN `lucide-static@0.460.0` qua CSS mask nên kế thừa `currentColor`. Cỡ: 16 (nội dòng), 20 (nút, ô nhập), 24 (thanh tab, điều hướng).
- Dành riêng: **sparkles = AI** (luôn amber), **shield-check = bảo vệ người mua / quản lý tin vi phạm**, **flag = báo cáo**.
- Không dùng icon font, PNG icon hay ký tự Unicode làm icon (như ★).
- **Logo:** chưa có. Tên MASM đặt bằng Be Vietnam Pro 800, -0.03em, teal-700 trên nền sáng và trắng trên nền teal. Không tự vẽ biểu tượng.

## 10. UI kit đã có trong dự án thiết kế

| Bề mặt | Nội dung |
|---|---|
| Web (Next.js) | Trang chủ, chi tiết tin, giỏ hàng, thanh toán giả lập, trạng thái đơn, hồ sơ, nhắn tin, yêu thích; "Đăng tin" mở wizard AI 4 bước dùng chung |
| Mobile (React Native) | Khung iOS 390x844, thanh tab dưới có nút "Đăng tin" ở giữa; Home, chi tiết, giỏ hàng, thanh toán giả lập, đơn hàng (timeline 3 bước), đã lưu, wizard bán 4 bước (Ảnh, AI phân tích, Duyệt và sửa, Đăng) |
| Admin (React) | Màn 1440px: sidebar, topbar, StatCard; tab Tài khoản (khóa/mở kèm lý do), Quản lý tin (xem bản AI và bản người bán sửa, gỡ kèm lý do, khôi phục; không duyệt trước, ADR 0001), Báo cáo vi phạm (hộp thoại xử lý), Hạn mức AI, Nhật ký |

## 11. Vị trí file trong repo

Toàn bộ design system nằm ở `frontend/design-system/`. Các file tham chiếu nhau bằng đường dẫn tương đối nên **phải giữ nguyên cấu trúc bên trong thư mục này** (đã kiểm tra: 65 tham chiếu, 0 lỗi; 34 component trong manifest đều tồn tại).

```
frontend/design-system/
  styles.css                  điểm vào duy nhất (chỉ @import)
  tokens/                     fonts, colors, typography, spacing, effects, base
  components/                 core, forms, feedback, navigation, marketplace, ai, listing, checkout, admin
                              mỗi component có .jsx, .d.ts, .prompt.md; mỗi nhóm có một *.card.html;
                              components.css chứa kiểu dáng (.masm-*)
  guidelines/                 17 thẻ minh họa: màu, chữ, khoảng cách, bo góc, đổ bóng, chuyển động, icon, thương hiệu
  ui_kits/web|mobile|admin/   màn hình click-through (index.html + JSX + README)
  _ds_bundle.js               bundle toàn cục window.MASMDesignSystem_18ce8c
  _ds_manifest.json           danh sách 34 component và đường dẫn nguồn
  _adherence.oxlintrc.json    luật lint buộc import đúng component của hệ thống
  readme.md, SKILL.md         tài liệu gốc và skill của design system
  thumbnail.html, .thumbnail  ảnh xem trước
```

**Token màu thật** (`tokens/colors.css`): teal-50 `#EEF8F5` đến teal-950 `#07231E` (primary = teal-600 `#157260`); sand-0 `#FFFFFF` đến sand-950 `#141310` (nền = sand-50 `#F7F5F0`); amber-50 `#FFF7E6` đến amber-900 `#4E2E0C` (alias `--ai-bg`, `--ai-border`, `--ai-accent`, `--ai-text`, `--ai-icon`); success `#2F7A3B`, warning (clay) `#B4490F`, danger `#C0362C`, info `#2563A8`. Dark mode đổi bộ alias dưới `[data-theme="dark"]`.

**Cách dùng trong code**
- Trang tĩnh hoặc prototype: mở `ui_kits/*/index.html` (nạp React qua CDN và `_ds_bundle.js`).
- Web (Next.js): import `styles.css` và dùng component qua bundle hoặc chuyển `.jsx` sang module; Admin (React) tương tự.
- Mobile (React Native): các class `.masm-*` là CSS web nên cần bản chuyển đổi; dùng token làm nguồn giá trị.
- `_adherence.oxlintrc.json` cảnh báo khi import component sai đường dẫn; nên nối vào cấu hình lint của frontend.
