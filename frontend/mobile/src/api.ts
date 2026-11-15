/**
 * Client API dùng chung (@masm/api-client). Token lưu trong Keychain (iOS) / Keystore (Android) qua expo-secure-store (US-1.5).
 * Gặp 401 thì api-client tự làm mới phiên một lần; không làm mới được thì phát sự kiện hết phiên để quay về màn đăng nhập.
 */
import { createApiClient, type TokenStore, type Tokens } from "@masm/api-client";
import * as SecureStore from "expo-secure-store";

export { ApiError, errorMessage, newIdempotencyKey, unwrap } from "@masm/api-client";

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:8080/api/v1").replace(/\/$/, "");
export const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? "http://localhost:3000").replace(/\/$/, "");

const KEY = "masm_tokens_v1";

export const secureTokens: TokenStore = {
  async get(): Promise<Tokens | null> {
    try {
      const raw = await SecureStore.getItemAsync(KEY);
      const t = raw ? (JSON.parse(raw) as Partial<Tokens>) : null;
      return t?.token && t.refresh_token ? (t as Tokens) : null;
    } catch {
      return null; // khóa hỏng hoặc không đọc được: coi như chưa đăng nhập
    }
  },
  async set(t: Tokens | null): Promise<void> {
    if (t) await SecureStore.setItemAsync(KEY, JSON.stringify(t), { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY });
    else await SecureStore.deleteItemAsync(KEY);
  },
};

type Listener = () => void;
const expiredListeners = new Set<Listener>();
/** Đăng ký nhận sự kiện phiên hết hạn; trả hàm hủy đăng ký. */
export function onSessionExpired(fn: Listener): () => void {
  expiredListeners.add(fn);
  return () => void expiredListeners.delete(fn);
}

export const api = createApiClient({
  baseUrl: API_URL,
  tokens: secureTokens,
  onSessionExpired: () => expiredListeners.forEach((fn) => fn()),
});
