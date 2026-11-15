# @masm/api-client

Client TypeScript dùng chung cho `frontend/landing`, `frontend/admin` và `frontend/mobile`.
Type sinh tự động từ [docs/openapi.yaml](../../docs/openapi.yaml), nên đổi API ở backend thì đổi spec trước.

## Lệnh

| Lệnh | Việc |
|---|---|
| `npm run generate` | Sinh lại `src/schema.d.ts` từ spec (không sửa tay file này) |
| `npm run lint:spec` | Kiểm tra spec hợp lệ (Redocly) |
| `npm run typecheck` | Kiểm tra type |
| `npm test` | Test lớp tự làm mới phiên và xử lý lỗi |

Quy trình khi thêm endpoint: sửa `backend/internal/httpapi/server.go` → sửa `docs/openapi.yaml` → `npm run lint:spec` → `npm run generate` → commit cả spec và `schema.d.ts`.

## Dùng

```ts
import { createApiClient, unwrap, errorMessage, newIdempotencyKey } from "@masm/api-client";

const api = createApiClient({
  baseUrl: process.env.NEXT_PUBLIC_API_URL!, // ví dụ https://api.masm.vn/api/v1
  tokens: myTokenStore,                      // web: storage; mobile: Keychain/Keystore (US-1.5)
  onSessionExpired: () => router.push("/login"),
});

await api.login(email, password);

// Đường dẫn, tham số, body và kết quả đều có type theo spec.
const { items } = unwrap(await api.GET("/listings", { params: { query: { q: "iphone", page: 1 } } }));

const job = unwrap(await api.POST("/ai/jobs", { body: { image_keys: keys } }));

// Thanh toán: giữ cùng một khóa khi người dùng bấm lại.
const key = newIdempotencyKey();
const res = unwrap(await api.POST("/cart/checkout", {
  params: { header: { "Idempotency-Key": key } },
  body: { receiver_name, phone, address },
}));
```

- `unwrap` ném `ApiError` (`status`, `code`, `message` tiếng Việt, `requestId`, `extra`). Hiển thị cho người dùng bằng `errorMessage(e)`.
- Gặp 401, client tự gọi `/auth/refresh` một lần (gộp các yêu cầu song song) rồi gửi lại. Không làm mới được thì xóa token và gọi `onSessionExpired`.
- Thông báo thời gian thực (`/notifications/stream`, SSE) cần header `Authorization` mà `EventSource` không gửi được, nên dùng `fetch` streaming riêng; không đi qua client này.
- Thư viện nền: [openapi-fetch](https://openapi-ts.dev/openapi-fetch/) và [openapi-typescript](https://openapi-ts.dev/).

## Nối vào app Next.js

Trong `package.json` của app: `"@masm/api-client": "file:../api-client"`, và trong `next.config.mjs`: `transpilePackages: ["@masm/api-client"]`.
