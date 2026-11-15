/**
 * Client API của web: dùng @masm/api-client (type sinh từ docs/openapi.yaml).
 * - Trình duyệt: token lưu trong localStorage; 401 thì tự làm mới một lần (api-client lo).
 * - Server (SSR/ISR): không có token, chỉ gọi các API công khai; kết quả được Next giữ 30 giây.
 *
 * Token trong localStorage đọc được nếu có XSS. Khi triển khai thật nên chuyển refresh token sang cookie HttpOnly.
 */
import { ApiError, createApiClient, errorMessage, newIdempotencyKey, unwrap, type TokenStore, type Tokens } from '@api/index';

export { ApiError, errorMessage, newIdempotencyKey, unwrap };

const PUBLIC_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');
const isServer = typeof window === 'undefined';
export const API_ORIGIN = isServer ? (process.env.API_INTERNAL_URL || PUBLIC_URL).replace(/\/$/, '') : PUBLIC_URL;
export const API_BASE = API_ORIGIN + '/api/v1';

const KEY = 'masm-tokens-v2';

export const browserTokens: TokenStore = {
  get(): Tokens | null {
    try {
      const raw = localStorage.getItem(KEY);
      const t = raw ? (JSON.parse(raw) as Partial<Tokens>) : null;
      return t?.token && t.refresh_token ? (t as Tokens) : null;
    } catch {
      return null;
    }
  },
  set(t) {
    try {
      if (t) localStorage.setItem(KEY, JSON.stringify(t));
      else localStorage.removeItem(KEY);
    } catch {
      /* bỏ qua: phiên chỉ sống tới khi tải lại trang */
    }
  },
};

export const SESSION_EXPIRED = 'masm:session-expired';

export const api = createApiClient({
  baseUrl: API_BASE,
  tokens: browserTokens,
  onSessionExpired: () => {
    if (!isServer) window.dispatchEvent(new Event(SESSION_EXPIRED));
  },
  // Trên server: tin đăng, hồ sơ người bán và tin tương tự lấy mới mỗi lần (backend đã cache 30 giây và tự mất hiệu lực khi tin đổi, nên tin vừa
  // đăng hiện ngay và tin bị gỡ biến mất ngay; cache dữ liệu của Next từng giữ trang tin đã gỡ quá 60 giây, H2). Chỉ danh mục (hầu như không đổi) được giữ 30 giây.
  fetch: ((input: RequestInfo | URL, init?: RequestInit) => {
    if (!isServer) return fetch(input, init);
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    const stable = url.pathname.endsWith('/categories');
    return fetch(input, { ...init, ...(stable ? { next: { revalidate: 30 } } : { cache: 'no-store' }) } as RequestInit);
  }) as typeof fetch,
});

export const hasSession = () => !isServer && browserTokens.get() !== null;

/** fetch có Authorization (cho luồng SSE, không đi qua openapi-fetch). Gặp 401 thì làm mới phiên một lần. */
export async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const call = (token: string) =>
    fetch(API_BASE + path, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${token}` } });
  const t = await browserTokens.get();
  if (!t) throw new ApiError(401, 'unauthorized', 'Bạn cần đăng nhập.');
  let res = await call(t.token);
  if (res.status === 401) {
    const fresh = await api.refreshOnce();
    if (!fresh) throw new ApiError(401, 'unauthorized', 'Phiên đăng nhập đã hết hạn. Bạn vui lòng đăng nhập lại.');
    res = await call(fresh.token);
  }
  return res;
}
