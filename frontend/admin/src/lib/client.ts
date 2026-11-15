/**
 * Client API của Admin: dùng @masm/api-client (type sinh từ docs/openapi.yaml).
 * Token lưu trong localStorage (khóa riêng với web người dùng). Chỉ chạy ở trình duyệt.
 */
import { ApiError, createApiClient, errorMessage, unwrap, type TokenStore, type Tokens } from '@api/index';

export { ApiError, errorMessage, unwrap };

export const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080').replace(/\/$/, '');
export const API_BASE = API_ORIGIN + '/api/v1';
export const GRAFANA_URL = process.env.NEXT_PUBLIC_GRAFANA_URL ?? '';

const KEY = 'masm-admin-tokens';

function readTokens(): Tokens | null {
  try {
    const raw = localStorage.getItem(KEY);
    const t = raw ? (JSON.parse(raw) as Partial<Tokens>) : null;
    return t?.token && t.refresh_token ? (t as Tokens) : null;
  } catch {
    return null;
  }
}

export const tokens: TokenStore = {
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

export const SESSION_EXPIRED = 'masm-admin:session-expired';

export const api = createApiClient({
  baseUrl: API_BASE,
  tokens,
  onSessionExpired: () => window.dispatchEvent(new Event(SESSION_EXPIRED)),
});

export const hasSession = () => readTokens() !== null;

/** Tải một tệp (CSV) có Authorization rồi lưu xuống máy. */
export async function downloadFile(path: string, filename: string) {
  const t = readTokens();
  const res = await fetch(API_BASE + path, { headers: t ? { Authorization: `Bearer ${t.token}` } : {} });
  if (!res.ok) throw new ApiError(res.status, 'download_failed', 'Không tải được tệp. Bạn thử lại sau.');
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
