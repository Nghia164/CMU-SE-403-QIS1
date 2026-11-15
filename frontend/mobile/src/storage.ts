/** Lưu cục bộ không nhạy cảm (bản nháp, danh sách tin gần nhất để xem khi mất mạng). Token đăng nhập KHÔNG nằm ở đây: xem api.ts (Keychain/Keystore). */
import AsyncStorage from "@react-native-async-storage/async-storage";

export async function readJSON<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function readRaw(key: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
}

export async function writeRaw(key: string, value: string): Promise<void> {
  try {
    await AsyncStorage.setItem(key, value);
  } catch {
    /* bỏ qua */
  }
}

/** Ghi thất bại (đầy bộ nhớ...) không được làm hỏng luồng chính: bỏ qua. */
export async function writeJSON(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* bỏ qua */
  }
}

export async function remove(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    /* bỏ qua */
  }
}
