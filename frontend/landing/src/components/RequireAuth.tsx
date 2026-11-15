'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Button } from './ds';
import { useAuth } from './Providers';

/** Trang cần đăng nhập: chưa đăng nhập thì mời đăng nhập rồi quay lại đúng trang này. Có thể giới hạn theo vai trò. */
export function RequireAuth({ children, role }: { children: ReactNode; role?: 'seller' | 'buyer' }) {
  const { user, ready } = useAuth();
  const path = usePathname();
  if (!ready) return <div className="container"><p className="muted">Đang tải…</p></div>;
  if (!user) {
    return (
      <div className="container container--narrow stack">
        <h1 className="page-title">Bạn cần đăng nhập</h1>
        <p className="muted">Đăng nhập để tiếp tục.</p>
        <Button as={Link} href={`/login?next=${encodeURIComponent(path)}`} className="self-start">
          Đăng nhập
        </Button>
      </div>
    );
  }
  if (role && user.role !== role && user.role !== 'admin') {
    return (
      <div className="container container--narrow stack">
        <h1 className="page-title">Chức năng dành cho người bán</h1>
        <p className="muted">Tài khoản của bạn đang là {user.role === 'buyer' ? 'người mua' : user.role}. Bạn tạo tài khoản người bán để đăng tin.</p>
        <Button as={Link} href="/" variant="secondary" className="self-start">
          Về trang chủ
        </Button>
      </div>
    );
  }
  return <>{children}</>;
}
