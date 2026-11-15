/**
 * Trạng thái dùng chung sau khi đăng nhập: yêu thích, giỏ hàng, số thông báo chưa đọc; đồng thời nối thông báo đẩy vào điều hướng.
 * Không có SSE trên React Native (fetch không đọc stream), nên số chưa đọc được hỏi lại mỗi 30 giây khi app đang mở và khi có push tới.
 */
import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import { useAuth } from "./auth";
import { addFavorite, addToCart, getCart, listFavorites, listNotifications, removeFavorite, removeFromCart } from "./data";
import { syncPushIfGranted } from "./push";
import { linkToRoute } from "./sell";

interface ShopValue {
  saved: string[];
  toggleSaved(id: string): Promise<void>;
  cartIds: string[];
  addCart(id: string): Promise<void>;
  removeCart(id: string): Promise<void>;
  refreshCart(): Promise<void>;
  unread: number;
  refreshUnread(): Promise<void>;
}

const Ctx = createContext<ShopValue | null>(null);
const POLL_MS = 30_000;

export function ShopProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const router = useRouter();
  const [saved, setSaved] = useState<string[]>([]);
  const [cartIds, setCartIds] = useState<string[]>([]);
  const [unread, setUnread] = useState(0);
  const buyer = user?.role === "buyer";

  const refreshUnread = useCallback(async () => {
    try {
      setUnread((await listNotifications()).unread);
    } catch {
      /* mất mạng: giữ số cũ */
    }
  }, []);

  const refreshCart = useCallback(async () => {
    if (!buyer) return;
    try {
      const c = await getCart();
      setCartIds((c.items ?? []).map((i) => i.listing?.id).filter((x): x is string => !!x));
    } catch {
      /* giữ giỏ cũ */
    }
  }, [buyer]);

  // Nạp yêu thích, giỏ, thông báo khi đăng nhập; xóa sạch khi đăng xuất (máy dùng chung không lộ dữ liệu người trước).
  useEffect(() => {
    if (!user) {
      setSaved([]);
      setCartIds([]);
      setUnread(0);
      return;
    }
    listFavorites().then((l) => setSaved(l.map((x) => x.id))).catch(() => {});
    void refreshCart();
    void refreshUnread();
    void syncPushIfGranted();
  }, [user?.id, refreshCart, refreshUnread]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hỏi lại số chưa đọc định kỳ khi app đang mở; dừng khi app xuống nền.
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (!user) return;
    const start = () => {
      if (!timer.current) timer.current = setInterval(refreshUnread, POLL_MS);
    };
    const stop = () => {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
    };
    start();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") {
        void refreshUnread();
        start();
      } else stop();
    });
    return () => {
      sub.remove();
      stop();
    };
  }, [user?.id, refreshUnread]); // eslint-disable-line react-hooks/exhaustive-deps

  // Push tới khi đang mở app: cập nhật số chưa đọc. Chạm vào thông báo: mở đúng màn hình.
  useEffect(() => {
    if (!user) return;
    const go = (data: unknown) => {
      const link = (data as { link?: string } | null)?.link;
      const route = linkToRoute(link);
      if (route) router.push(route as never);
    };
    const recv = Notifications.addNotificationReceivedListener(() => void refreshUnread());
    const resp = Notifications.addNotificationResponseReceivedListener((r) => go(r.notification.request.content.data));
    // App được mở từ thông báo khi đang tắt hẳn.
    Notifications.getLastNotificationResponseAsync().then((r) => {
      if (r) go(r.notification.request.content.data);
    }).catch(() => {});
    return () => {
      recv.remove();
      resp.remove();
    };
  }, [user?.id, refreshUnread, router]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo<ShopValue>(
    () => ({
      saved,
      async toggleSaved(id) {
        const on = saved.includes(id);
        setSaved((s) => (on ? s.filter((x) => x !== id) : [...s, id])); // cập nhật ngay, hoàn lại nếu lỗi
        try {
          if (on) await removeFavorite(id);
          else await addFavorite(id);
        } catch (e) {
          setSaved((s) => (on ? [...s, id] : s.filter((x) => x !== id)));
          throw e;
        }
      },
      cartIds,
      async addCart(id) {
        const c = await addToCart(id);
        setCartIds((c.items ?? []).map((i) => i.listing?.id).filter((x): x is string => !!x));
      },
      async removeCart(id) {
        const c = await removeFromCart(id);
        setCartIds((c.items ?? []).map((i) => i.listing?.id).filter((x): x is string => !!x));
      },
      refreshCart,
      unread,
      refreshUnread,
    }),
    [saved, cartIds, unread, refreshCart, refreshUnread],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useShop(): ShopValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useShop phải nằm trong ShopProvider");
  return v;
}
