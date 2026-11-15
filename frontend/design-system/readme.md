# MASM Design System
Design system for **Multi-Agent Second-hand Marketplace** (đồ án CMU-SE 403) — a Vietnamese second-hand marketplace where AI agents help sellers list items. "MASM" is a working short name derived from the project title; no brand name or logo was supplied.

## Product context
- **Seller flow:** chụp ảnh → AI nhận diện sản phẩm → AI đề xuất khoảng giá (bán nhanh / tối ưu, kèm độ tin cậy và nguồn so sánh) → AI soạn tiêu đề, mô tả, hashtag → người bán duyệt, sửa → tick xác nhận → đăng.
- **Buyer flow:** tìm kiếm → xem tin → thêm vào giỏ → bấm "Thanh toán" (giả lập, không có tiền thật, xem docs/adr/0004) → theo dõi đơn (đã thanh toán → đang giao → hoàn tất) → đánh giá.
- **Surfaces:** Web (Next.js), Mobile app (React Native), Admin panel (React) for accounts, moderation and violation reports.
- **Core principle:** AI only proposes. Every AI output is visually marked (amber), always has **Sửa** and **Tạo lại**, and the **Đăng** button is disabled until the seller ticks the confirmation checkbox.

## Sources
No codebase, Figma, screenshots or brand assets were provided — only the written brief (company description + style notes). Everything here is authored from that brief. If a repo/Figma exists later, it should override these values.

## Index
- `styles.css` — entry point (imports only): `tokens/fonts.css`, `colors.css`, `typography.css`, `spacing.css`, `effects.css`, `base.css`, `components/components.css`
- `guidelines/` — foundation specimen cards (Colors, Type, Spacing, Brand)
- `components/` — React primitives (see list) + one `*.card.html` per directory
- `ui_kits/web/`, `ui_kits/mobile/`, `ui_kits/admin/` — click-through screens (`index.html` + JSX + README)
- `thumbnail.html`, `SKILL.md`

## Components
- **core/** — Icon, Button, IconButton, Badge, Card
- **forms/** — Input, Select, Checkbox, Radio, Switch
- **feedback/** — Dialog, Toast, Tooltip, Spinner
- **navigation/** — Tabs, Stepper
- **marketplace/** — ListingCard, Price (+ `formatVND`)
- **ai/** — AiBadge, AiSuggestion, AiPriceRange, AiProgress, ConfidenceBar
- **listing/** — ListingWizard, PhotoUploader, PublishConfirm
- **checkout/** — PaymentMethodPicker, OrderStatus
- **admin/** — DataTable, StatCard

Styling lives in `components/components.css` (classes prefixed `.masm-`) so hover / focus-visible / disabled states work without JS. Consumers only need to link `styles.css`.

**Intentional additions:** none beyond the brief's list plus a standard primitive set (no source inventory existed). `Icon` wraps Lucide; `Spinner` and `StatCard` support AI progress and the admin dashboard.

---

## CONTENT FUNDAMENTALS
- **Language:** Vietnamese first, always with full diacritics. English only for proper nouns (iPhone, Samsung).
- **Voice:** friendly, plain, trustworthy — like a helpful neighbour who knows prices. Short sentences, no hype, no exclamation stacks (one "!" allowed for success: "Đã đăng tin!").
- **Address:** speak to the user as **"bạn"**; the platform refers to itself rarely and neutrally ("MASM", "chúng tôi" only in system notices). Never "quý khách".
- **AI wording:** AI *gợi ý / đề xuất*, never *quyết định*. Always pair with agency: "AI chỉ đề xuất. Bạn là người quyết định giá bán cuối cùng." Kicker labels: "AI gợi ý", "AI đề xuất giá", "AI đang phân tích ảnh của bạn".
- **Buttons:** verb-first, sentence case: "Đăng tin", "Thêm vào giỏ", "Thanh toán", "Đã nhận hàng", "Tạo lại", "Sửa", "Tự nhập giá", "Huỷ và nhập thủ công".
- **Casing:** sentence case everywhere. UPPERCASE only for tiny kickers (AI label, "ADMIN"), with +0.06em tracking.
- **Numbers:** VND with dot thousands and "₫" suffix: `1.450.000 ₫`. Short form in dashboards: "412 tr ₫". Dates `dd/mm/yyyy`, times `HH:mm`. Relative times: "2 giờ trước", "Hôm qua". Order codes in mono: `DH-2611-08427`.
- **Condition scale:** Mới · Như mới · Tốt · Khá · Cũ.
- **Errors:** say what's wrong + how to fix: "Số điện thoại chưa đúng định dạng". Disabled-state hints explain unlocking: "Tick xác nhận ở trên để bật nút Đăng".
- **Emoji:** not used in UI. Unicode "₫" only.
- **Examples:** "Đồ cũ, giá đúng, bán nhanh" · "Chụp vài tấm ảnh — AI nhận diện sản phẩm, gợi ý giá và soạn sẵn tin đăng. Bạn chỉ cần duyệt và bấm đăng." · "Tiền được giữ an toàn đến khi bạn xác nhận đã nhận hàng."

## VISUAL FOUNDATIONS
- **Color vibe:** warm, calm, recycled-paper. Teal (`--teal-600 #157260`) = reuse/trust and every human/primary action. Warm sand neutrals (`--sand-50 #F7F5F0` app bg, white cards). **Amber is reserved exclusively for AI** (`--ai-*` aliases) — never for warnings, promos or ratings. Warnings use clay (`--clay-600`), errors red, success green, info blue.
- **Dark mode:** set `data-theme="dark"` on any ancestor; all semantic aliases flip (bg `#141310`, cards `#1F1D19`, primary becomes light teal with dark text, AI becomes deep amber surface with light amber text).
- **Type:** Be Vietnam Pro (designed for Vietnamese diacritics) for everything; JetBrains Mono for codes/IDs. Headings 700 with -0.02em tracking; body 16px/1.55 on mobile (prevents iOS zoom), 14px for dense UI. Prices 700–800, tabular numerals.
- **Spacing:** 4px base with 2px half-step (`--space-1…11` = 2–64px). 16px mobile gutters, 24px desktop; container 1200px. Tap targets ≥44px (`--control-h-md`).
- **Radii:** moderate — 6 (chips/thumb badges), 10 (controls), 14 (cards), 20 (sheets, hero panels), full (pills, category chips).
- **Cards:** white, 1px `--border-default` warm border, 14px radius, `--shadow-sm`. Interactive cards lift to `--shadow-md` + translateY(-1px) on hover and show a focus ring on focus-within. AI blocks: amber-50 fill, no border but a 1px amber ring via `--shadow-ai`.
- **Shadows:** soft and warm-tinted (rgba of sand-800), never pure black in light mode. Four steps xs→lg; lg only for dialogs/toasts.
- **Backgrounds:** flat colour only. No gradients, textures or patterns. The only gradient is the AI shimmer skeleton. Hero panels use `--primary-soft` flat fill with a soft teal border.
- **Imagery:** user-uploaded product photos, square 1:1 in grids, 4:3 on detail. Shown unfiltered (honesty matters for second-hand). Placeholders = sunken sand box + Lucide category glyph. No stock lifestyle photos, no illustrations supplied.
- **Borders:** 1px warm sand for structure; 1.5px for inputs-like selection tiles and dashed upload zones; 2px teal for selected state.
- **Hover:** primary darkens one step (600→700); secondary/quiet get sunken fill; ghost gets teal-50 fill. **Press:** translateY(1px) + one more step darker. No scale/bounce.
- **Focus:** always visible: 3px teal ring (`--focus-ring`) via :focus-visible. Fully keyboard navigable (Tabs use arrow keys; radios/checkboxes are native).
- **Motion:** quick ease-out (`cubic-bezier(.2,.7,.2,1)`), 120ms hover, 200ms toggles, 320ms dialogs/meters. Spinner + amber shimmer for AI waiting. `prefers-reduced-motion` disables all.
- **Transparency/blur:** only the dialog scrim (`--surface-overlay`) and the white floating buttons over photos (92% white). No glassmorphism.
- **Layout:** mobile-first; primary CTA in a sticky bottom bar on mobile, sticky right column on desktop. Listing grid 2 → 3 → 4 columns. Mobile dialogs are bottom sheets.
- **AI vs human (the signature rule):** amber + sparkles icon + "AI gợi ý" kicker = proposal. Neutral card + teal = seller's decision. Once a seller edits an AI value it loses its amber styling.

## ICONOGRAPHY
- **Set:** [Lucide](https://lucide.dev) (stroke 2px at 24px, round caps) — loaded from CDN `lucide-static@0.460.0` via CSS mask in the `Icon` component, so glyphs inherit `currentColor`. **Substitution flag:** no icon set was supplied; Lucide was chosen as the friendly, clean match.
- **Sizes:** 16 inline, 20 buttons/fields, 24 tab bar/nav.
- **Reserved:** `sparkles` = AI, always amber. `shield-check` = buyer protection/moderation. `flag` = report.
- **Payment:** checkout is simulated (one "Thanh toán giả lập" method, no card form, no partner logos or colours). Orders have exactly three states: paid → shipping → delivered; no pending payment, cancel or refund.
- No emoji, no icon font, no PNG icons. Avoid unicode symbols as icons (★ etc.) — use Lucide.

## Logo
No logo was provided. The name **MASM** is set in Be Vietnam Pro 800, -0.03em, teal-700 on light / white on teal. Do not draw a mark.

## Fonts
Be Vietnam Pro + JetBrains Mono are loaded from Google Fonts (`tokens/fonts.css`). No font binaries were supplied — swap in self-hosted files if the project has them.
