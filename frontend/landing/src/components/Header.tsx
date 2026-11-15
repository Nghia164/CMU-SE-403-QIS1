'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { Button, Icon, IconButton, Input } from './ds';
import { NotificationBell } from './NotificationBell';
import { useAuth, useCart, useSaved, useTheme } from './Providers';

function SearchBox() {
  const router = useRouter();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  useEffect(() => setQ(params.get('q') ?? ''), [params]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams();
    if (q.trim()) next.set('q', q.trim());
    router.push('/' + (next.toString() ? `?${next}` : ''));
  };
  return (
    <form onSubmit={submit} role="search" className="hdr-search">
      <Input icon="search" placeholder="Tìm xe đạp, máy ảnh, sách…" aria-label="Tìm kiếm" value={q} onChange={(e) => setQ(e.target.value)} />
    </form>
  );
}

export function Header() {
  const { user, ready, signOut } = useAuth();
  const { saved } = useSaved();
  const cart = useCart();
  const { theme, toggle } = useTheme();
  const initial = user?.name?.trim()?.[0]?.toUpperCase();
  const canSell = user?.role === 'seller';

  return (
    <header className="hdr">
      <div className="container hdr-inner">
        <Link href="/" className="brand" aria-label="MASM, về trang chủ">
          MASM
        </Link>
        <Suspense fallback={<div className="hdr-search" />}>
          <SearchBox />
        </Suspense>
        <nav className="hdr-nav" aria-label="Điều hướng chính">
          <Button variant="quiet" icon="heart" as={Link} href="/saved" className="hdr-hide-sm">
            Đã lưu{saved.length ? ` (${saved.length})` : ''}
          </Button>
          <Button variant="quiet" icon="package" as={Link} href="/orders" className="hdr-hide-sm">
            Đơn hàng
          </Button>
          <Button variant="quiet" icon="shopping-cart" as={Link} href="/cart" className="hdr-hide-sm">
            Giỏ hàng{cart.count ? ` (${cart.count})` : ''}
          </Button>
          <IconButton icon={theme === 'dark' ? 'sun' : 'moon'} label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'} onClick={toggle} />
          {user ? (
            <>
              <NotificationBell />
              <Link href="/messages" className="icon-link" aria-label="Tin nhắn">
                <Icon name="message-circle" size={20} />
              </Link>
              <Link href="/me" className="avatar" title={user.name} aria-label={`Tài khoản ${user.name}`}>
                {initial}
              </Link>
              <IconButton icon="log-out" label="Đăng xuất" onClick={() => void signOut()} />
            </>
          ) : (
            ready && (
              <Button variant="secondary" as={Link} href="/login">
                Đăng nhập
              </Button>
            )
          )}
          {(canSell || !user) && (
            <Button icon="camera" as={Link} href="/sell">
              <span className="hdr-hide-xs">Đăng tin</span>
              <span className="sr-only hdr-show-xs">Đăng tin</span>
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="ftr">
      <div className="container ftr-inner">
        <span className="brand brand--sm">MASM</span>
        <span>Chợ đồ cũ có AI hỗ trợ · Đồ án CMU-SE 403</span>
        <span className="ftr-spacer" />
        <Link href="/terms">Điều khoản</Link>
        <Link href="/privacy">Chính sách bảo mật</Link>
        <Icon name="shield-check" size={16} label="Bảo vệ người mua" />
      </div>
    </footer>
  );
}
