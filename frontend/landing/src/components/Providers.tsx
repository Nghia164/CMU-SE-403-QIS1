'use client';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { User } from '@api/index';
import { SESSION_EXPIRED, api, browserTokens, hasSession, unwrap } from '@/lib/client';
import { TermsGate } from './TermsGate';

/* ---------- Giao diện sáng/tối ---------- */
type Theme = 'light' | 'dark';
interface ThemeCtx {
  theme: Theme;
  toggle: () => void;
}
const ThemeContext = createContext<ThemeCtx>({ theme: 'light', toggle: () => {} });
export const useTheme = () => useContext(ThemeContext);

/* ---------- Tài khoản ---------- */
export type Me = User & { terms_outdated?: boolean };
interface AuthCtx {
  user: Me | null;
  /** false cho đến khi biết chắc có đăng nhập hay không (tránh nháy giao diện) */
  ready: boolean;
  signIn: (email: string, password: string) => Promise<Me>;
  signUp: (input: { name: string; email: string; password: string; role: string; termsVersion: string }) => Promise<Me>;
  signOut: () => Promise<void>;
  reload: () => Promise<void>;
  setUser: (u: Me | null) => void;
}
const AuthContext = createContext<AuthCtx>({
  user: null,
  ready: false,
  signIn: async () => {
    throw new Error('no provider');
  },
  signUp: async () => {
    throw new Error('no provider');
  },
  signOut: async () => {},
  reload: async () => {},
  setUser: () => {},
});
export const useAuth = () => useContext(AuthContext);

/* ---------- Tin đã lưu (đồng bộ với server) ---------- */
interface SavedCtx {
  saved: string[];
  toggle: (id: string) => Promise<void>;
}
const SavedContext = createContext<SavedCtx>({ saved: [], toggle: async () => {} });
export const useSaved = () => useContext(SavedContext);

/* ---------- Giỏ hàng ---------- */
interface CartCtx {
  ids: string[];
  count: number;
  add: (id: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  reload: () => Promise<void>;
}
const CartContext = createContext<CartCtx>({ ids: [], count: 0, add: async () => {}, remove: async () => {}, reload: async () => {} });
export const useCart = () => useContext(CartContext);

function readTheme(): Theme | null {
  try {
    const v = localStorage.getItem('masm-theme');
    return v === 'dark' || v === 'light' ? v : null;
  } catch {
    return null;
  }
}

export function Providers({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [theme, setTheme] = useState<Theme>('light');
  const [user, setUser] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);
  const [cartIds, setCartIds] = useState<string[]>([]);

  useEffect(() => {
    setTheme(readTheme() ?? (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  }, []);
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const loadExtras = useCallback(async () => {
    const [fav, cart] = await Promise.all([api.GET('/favorites'), api.GET('/cart')]);
    setSaved(fav.response.ok ? (fav.data?.items ?? []).map((l) => l.id) : []);
    setCartIds(cart.response.ok ? (cart.data?.items ?? []).map((i) => i.listing?.id ?? '').filter(Boolean) : []);
  }, []);

  const reload = useCallback(async () => {
    if (!hasSession()) {
      setUser(null);
      setSaved([]);
      setCartIds([]);
      setReady(true);
      return;
    }
    const r = await api.GET('/me');
    if (r.response.ok && r.data) {
      setUser(r.data as Me);
      void loadExtras();
    } else if (r.response.status === 401) {
      setUser(null);
    }
    setReady(true);
  }, [loadExtras]);

  useEffect(() => {
    void reload();
    const onExpired = () => {
      setUser(null);
      setSaved([]);
      setCartIds([]);
      router.push('/login?expired=1');
    };
    window.addEventListener(SESSION_EXPIRED, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED, onExpired);
  }, [reload, router]);

  const afterAuth = useCallback(
    (res: { user: User; terms_outdated?: boolean }): Me => {
      const me = { ...res.user, terms_outdated: res.terms_outdated } as Me;
      setUser(me);
      void loadExtras();
      return me;
    },
    [loadExtras],
  );

  const auth = useMemo<AuthCtx>(
    () => ({
      user,
      ready,
      setUser,
      reload,
      signIn: async (email, password) => afterAuth(await api.login(email, password)),
      signUp: async ({ name, email, password, role, termsVersion }) => {
        const res = unwrap(await api.POST('/auth/register', { body: { name, email, password, role, terms_version: termsVersion, age_confirmed: true } as never }));
        await browserTokens.set({ token: res.token, refresh_token: res.refresh_token });
        return afterAuth(res);
      },
      signOut: async () => {
        await api.logout();
        setUser(null);
        setSaved([]);
        setCartIds([]);
        router.push('/');
      },
    }),
    [user, ready, reload, afterAuth, router],
  );

  const toggleSaved = useCallback(
    async (id: string) => {
      if (!hasSession()) {
        router.push(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
        return;
      }
      const has = saved.includes(id);
      setSaved((s) => (has ? s.filter((x) => x !== id) : [...s, id])); // cập nhật ngay, hoàn lại nếu lỗi
      const r = has
        ? await api.DELETE('/favorites/{listing_id}', { params: { path: { listing_id: id } } })
        : await api.PUT('/favorites/{listing_id}', { params: { path: { listing_id: id } } });
      if (!r.response.ok) setSaved((s) => (has ? [...s, id] : s.filter((x) => x !== id)));
    },
    [saved, router],
  );

  const cart = useMemo<CartCtx>(
    () => ({
      ids: cartIds,
      count: cartIds.length,
      reload: loadExtras,
      add: async (id) => {
        if (!hasSession()) {
          router.push(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
          return;
        }
        const c = unwrap(await api.POST('/cart/items', { body: { listing_id: id } }));
        setCartIds((c.items ?? []).map((i) => i.listing?.id ?? '').filter(Boolean));
      },
      remove: async (id) => {
        const c = unwrap(await api.DELETE('/cart/items/{listing_id}', { params: { path: { listing_id: id } } }));
        setCartIds((c.items ?? []).map((i) => i.listing?.id ?? '').filter(Boolean));
      },
    }),
    [cartIds, loadExtras, router],
  );

  const themeValue = useMemo<ThemeCtx>(
    () => ({
      theme,
      toggle: () =>
        setTheme((t) => {
          const next: Theme = t === 'dark' ? 'light' : 'dark';
          try {
            localStorage.setItem('masm-theme', next);
          } catch {
            /* bỏ qua */
          }
          return next;
        }),
    }),
    [theme],
  );

  return (
    <ThemeContext.Provider value={themeValue}>
      <AuthContext.Provider value={auth}>
        <SavedContext.Provider value={{ saved, toggle: toggleSaved }}>
          <CartContext.Provider value={cart}>
            {children}
            {user?.terms_outdated && <TermsGate />}
          </CartContext.Provider>
        </SavedContext.Provider>
      </AuthContext.Provider>
    </ThemeContext.Provider>
  );
}
