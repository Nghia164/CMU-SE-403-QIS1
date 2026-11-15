/**
 * Thông báo đẩy (F6) qua Expo Push Service (bọc FCM cho Android, APNs cho iOS). Backend lưu token ở PUT /me/devices và gửi khi có thông báo mới.
 * Cần bản build thật: Expo Go trên Android (SDK 53+) không nhận push từ xa, và cần `extra.eas.projectId` trong app.json (chạy `eas init`).
 */
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { errorMessage } from "./api";
import { registerDevice, unregisterDevice } from "./data";
import { readRaw, remove, writeRaw } from "./storage";

const TOKEN_KEY = "masm_push_token_v1";
const OFF_KEY = "masm_push_off_v1"; // người dùng chủ động tắt: không tự bật lại khi đăng nhập

// Thông báo đến khi đang mở app: hiện banner (không âm thanh) thay vì nuốt mất.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export type PushPermission = "unsupported" | "denied" | "undetermined" | "granted";

export async function pushPermission(): Promise<PushPermission> {
  if (!Device.isDevice) return "unsupported"; // máy ảo iOS không có push
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return "granted";
  return p.canAskAgain === false ? "denied" : "undetermined";
}

async function ensureChannel() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", { name: "Thông báo MASM", importance: Notifications.AndroidImportance.DEFAULT });
  }
}

async function fetchToken(): Promise<string> {
  const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) throw new Error("Chưa cấu hình dự án EAS (extra.eas.projectId trong app.json).");
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}

/** Xin quyền (nếu cần) rồi đăng ký thiết bị với backend. Trả null nếu thành công, hoặc thông điệp tiếng Việt cho người dùng. */
export async function enablePush(): Promise<string | null> {
  if (!Device.isDevice) return "Thông báo đẩy chỉ hoạt động trên thiết bị thật.";
  let perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) {
    if (perm.canAskAgain === false) return "Bạn đã tắt thông báo cho MASM. Hãy bật lại trong Cài đặt của điện thoại.";
    perm = await Notifications.requestPermissionsAsync();
    if (!perm.granted) return "Bạn chưa cho phép thông báo. Có thể bật lại trong Cài đặt của điện thoại.";
  }
  try {
    await ensureChannel();
    const token = await fetchToken();
    await registerDevice(token, Platform.OS === "ios" ? "ios" : "android");
    await writeRaw(TOKEN_KEY, token);
    await remove(OFF_KEY);
    return null;
  } catch (e) {
    return e instanceof Error && e.message.startsWith("Chưa cấu hình") ? e.message : "Chưa đăng ký được thông báo đẩy. Bạn thử lại sau.";
  }
}

/** Đã được cấp quyền từ trước thì đăng ký lại âm thầm sau khi đăng nhập (token có thể đổi, hoặc máy dùng chung đổi tài khoản). */
export async function syncPushIfGranted(): Promise<void> {
  try {
    if ((await pushPermission()) === "granted" && !(await readRaw(OFF_KEY))) await enablePush();
  } catch {
    /* thông báo đẩy là tiện ích: lỗi không được chặn đăng nhập */
  }
}

/** Gỡ thiết bị khỏi tài khoản hiện tại (gọi trước khi đăng xuất, khi token còn hiệu lực). Lỗi mạng thì bỏ qua: token sẽ chuyển chủ khi người khác đăng nhập. */
export async function forgetPush(): Promise<void> {
  const token = await readRaw(TOKEN_KEY);
  if (!token) return;
  try {
    await unregisterDevice(token);
    await remove(TOKEN_KEY);
  } catch {
    /* bỏ qua */
  }
}

/** Công tắc "Thông báo đẩy" đang bật: đã có quyền hệ thống và người dùng không tắt. */
export async function pushWanted(): Promise<boolean> {
  return (await pushPermission()) === "granted" && !(await readRaw(OFF_KEY));
}

/** Tắt thông báo đẩy cho tài khoản này. Trả null nếu xong, hoặc thông điệp lỗi (khi đó thiết bị vẫn còn đăng ký). */
export async function disablePush(): Promise<string | null> {
  const token = await readRaw(TOKEN_KEY);
  try {
    if (token) await unregisterDevice(token);
    await remove(TOKEN_KEY);
    await writeRaw(OFF_KEY, "1");
    return null;
  } catch (e) {
    return errorMessage(e);
  }
}
