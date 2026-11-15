import type { User } from "@masm/api-client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, onSessionExpired, secureTokens, unwrap } from "./api";
import { forgetPush } from "./push";

export type AuthStatus = "loading" | "signedOut" | "signedIn";

interface AuthValue {
  status: AuthStatus;
  user: User | null;
  /** Hiện thông báo "phiên hết hạn" ở màn đăng nhập sau khi bị đẩy ra. */
  expired: boolean;
  signIn(email: string, password: string): Promise<void>;
  signUp(input: { name: string; email: string; password: string; role: "buyer" | "seller" }): Promise<void>;
  signOut(): Promise<void>;
  refreshUser(): Promise<void>;
}

const Ctx = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [expired, setExpired] = useState(false);

  const loadMe = useCallback(async () => {
    const me = unwrap(await api.GET("/me"));
    setUser(me);
    setStatus("signedIn");
  }, []);

  // Khôi phục phiên từ Keychain/Keystore khi mở app; token hết hạn thì api-client tự làm mới.
  useEffect(() => {
    (async () => {
      const t = await secureTokens.get();
      if (!t) return setStatus("signedOut");
      try {
        await loadMe();
      } catch {
        // Mất mạng khi mở app không được xóa phiên: chỉ khi api-client đã xóa token (refresh thất bại) mới về đăng nhập.
        setStatus((await secureTokens.get()) ? "signedIn" : "signedOut");
      }
    })();
  }, [loadMe]);

  useEffect(
    () =>
      onSessionExpired(() => {
        setUser(null);
        setExpired(true);
        setStatus("signedOut");
      }),
    [],
  );

  const value = useMemo<AuthValue>(
    () => ({
      status,
      user,
      expired,
      async signIn(email, password) {
        const res = await api.login(email, password);
        setExpired(false);
        setUser(res.user);
        setStatus("signedIn");
      },
      async signUp({ name, email, password, role }) {
        const v = unwrap(await api.GET("/legal/versions"));
        const res = unwrap(await api.POST("/auth/register", { body: { name, email, password, role, terms_version: v.terms_version ?? "", age_confirmed: true } }));
        await secureTokens.set({ token: res.token, refresh_token: res.refresh_token });
        setExpired(false);
        setUser(res.user);
        setStatus("signedIn");
      },
      async signOut() {
        await forgetPush(); // gỡ thiết bị khỏi tài khoản này trước khi token bị xóa
        await api.logout();
        setUser(null);
        setStatus("signedOut");
      },
      refreshUser: loadMe,
    }),
    [status, user, expired, loadMe],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth phải nằm trong AuthProvider");
  return v;
}
