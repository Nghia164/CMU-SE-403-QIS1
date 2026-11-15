/**
 * Client API dùng chung cho web (landing), admin và mobile.
 * Type sinh từ docs/openapi.yaml (`npm run generate`); không sửa tay src/schema.d.ts.
 *
 * Việc của lớp này:
 * - gắn `Authorization: Bearer` từ TokenStore (mỗi nền tảng tự lưu: web dùng storage, mobile dùng Keychain/Keystore);
 * - gặp 401 thì làm mới phiên một lần (gộp các yêu cầu song song vào cùng một lần refresh) rồi gửi lại;
 * - đổi lỗi `{ error: { code, message, request_id } }` thành ApiError qua `unwrap`.
 */
import createFetchClient, { type Middleware } from "openapi-fetch";
import type { components, paths } from "./schema";

export type { components, paths };
export type Schemas = components["schemas"];
export type User = Schemas["User"];
export type Listing = Schemas["Listing"];
export type Order = Schemas["Order"];
export type AIJob = Schemas["AIJob"];
export type AIResult = Schemas["AIResult"];
export type Cart = Schemas["Cart"];
export type Notification = Schemas["Notification"];
export type Conversation = Schemas["Conversation"];
export type ConversationView = Schemas["ConversationView"];
export type Message = Schemas["Message"];
export type Review = Schemas["Review"];
export type Draft = Schemas["Draft"];
export type AuthResponse = Schemas["AuthResponse"];

export interface Tokens {
  token: string;
  refresh_token: string;
}

/** Nơi lưu token, do từng nền tảng cung cấp. Có thể bất đồng bộ (Keychain trên mobile). */
export interface TokenStore {
  get(): Tokens | null | Promise<Tokens | null>;
  set(tokens: Tokens | null): void | Promise<void>;
}

/** TokenStore trong RAM, dùng cho test hoặc SSR. */
export function memoryTokenStore(initial: Tokens | null = null): TokenStore {
  let t = initial;
  return { get: () => t, set: (v) => void (t = v) };
}

export interface ClientOptions {
  /** Ví dụ `https://api.masm.vn/api/v1` hoặc `/api/v1` khi đi qua Nginx cùng tên miền. */
  baseUrl: string;
  tokens: TokenStore;
  /** Gọi khi không làm mới được phiên (refresh token hết hạn hoặc bị thu hồi): đưa người dùng về màn đăng nhập. */
  onSessionExpired?: () => void;
  fetch?: typeof globalThis.fetch;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;
  /** Phần còn lại của body lỗi, ví dụ `limit`, `resets_at` khi hết lượt AI, `skipped` khi thanh toán. */
  readonly extra: Record<string, unknown>;

  constructor(status: number, code: string, message: string, requestId?: string, extra: Record<string, unknown> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.requestId = requestId;
    this.extra = extra;
  }
}

const NETWORK_MESSAGE = "Không kết nối được máy chủ. Bạn kiểm tra mạng rồi thử lại.";
const FALLBACK_MESSAGE = "Có lỗi xảy ra. Bạn thử lại sau.";

/** Đổi kết quả của openapi-fetch thành dữ liệu, hoặc ném ApiError với thông điệp tiếng Việt từ backend. */
export function unwrap<T>(r: { data?: T; error?: unknown; response: Response }): T {
  if (r.response.ok) return r.data as T;
  const body = (r.error ?? {}) as { error?: { code?: string; message?: string; request_id?: string } } & Record<string, unknown>;
  const { error: e, ...extra } = body;
  throw new ApiError(
    r.response.status,
    e?.code ?? "http_" + r.response.status,
    e?.message ?? FALLBACK_MESSAGE,
    e?.request_id ?? r.response.headers.get("X-Request-Id") ?? undefined,
    extra,
  );
}

/** Khóa chống gửi lặp cho thanh toán; giữ nguyên khi người dùng bấm lại cho cùng một lần thanh toán. */
export function newIdempotencyKey(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

// Các đường dẫn không được tự làm mới phiên khi gặp 401 (sai mật khẩu, refresh hỏng...).
const NO_RETRY = /\/auth\/(login|register|refresh|logout|forgot-password|reset-password)$/;

export function createApiClient(opts: ClientOptions) {
  const doFetch = opts.fetch ?? globalThis.fetch.bind(globalThis);
  const pending = new WeakMap<Request, Request>(); // bản sao để gửi lại sau khi refresh
  let refreshing: Promise<Tokens | null> | null = null;

  async function refreshOnce(): Promise<Tokens | null> {
    refreshing ??= (async () => {
      try {
        const cur = await opts.tokens.get();
        if (!cur?.refresh_token) return null;
        const res = await doFetch(`${opts.baseUrl}/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: cur.refresh_token }),
        });
        if (!res.ok) return null;
        const body = (await res.json()) as AuthResponse;
        const next = { token: body.token, refresh_token: body.refresh_token };
        await opts.tokens.set(next);
        return next;
      } catch {
        return null;
      } finally {
        // cho phép lần refresh sau (khi access token mới lại hết hạn)
        queueMicrotask(() => (refreshing = null));
      }
    })();
    return refreshing;
  }

  const auth: Middleware = {
    async onRequest({ request }) {
      const t = await opts.tokens.get();
      if (t?.token && !request.headers.has("Authorization")) {
        request.headers.set("Authorization", `Bearer ${t.token}`);
      }
      if (!NO_RETRY.test(new URL(request.url, "http://x").pathname)) pending.set(request, request.clone());
      return request;
    },
    async onResponse({ request, response }) {
      const copy = pending.get(request);
      pending.delete(request);
      if (response.status !== 401 || !copy) return response;
      const next = await refreshOnce();
      if (!next) {
        await opts.tokens.set(null);
        opts.onSessionExpired?.();
        return response;
      }
      copy.headers.set("Authorization", `Bearer ${next.token}`);
      return doFetch(copy);
    },
  };

  const client = createFetchClient<paths>({ baseUrl: opts.baseUrl, fetch: doFetch });
  client.use(auth);

  /** Đăng nhập rồi lưu token. Ném ApiError nếu sai (thông điệp đã là tiếng Việt). */
  async function login(email: string, password: string): Promise<AuthResponse> {
    const res = unwrap(await client.POST("/auth/login", { body: { email, password } }));
    await opts.tokens.set({ token: res.token, refresh_token: res.refresh_token });
    return res;
  }

  /** Đăng xuất: thu hồi refresh token ở server (bỏ qua lỗi mạng) và xóa token cục bộ. */
  async function logout(): Promise<void> {
    const cur = await opts.tokens.get();
    try {
      if (cur?.refresh_token) await client.POST("/auth/logout", { body: { refresh_token: cur.refresh_token } });
    } finally {
      await opts.tokens.set(null);
    }
  }

  return { ...client, raw: client, login, logout, refreshOnce };
}

export type ApiClient = ReturnType<typeof createApiClient>;

/** Thông điệp hiển thị cho người dùng từ một lỗi bất kỳ. */
export function errorMessage(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  if (e instanceof TypeError) return NETWORK_MESSAGE; // fetch ném TypeError khi mất mạng
  return FALLBACK_MESSAGE;
}

/** Định dạng tiền theo DESIGN-SYSTEM: `1.450.000 ₫`. */
export function formatVND(n: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(n)} ₫`;
}
