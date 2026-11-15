'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { Cart } from '@api/index';
import { api, errorMessage, newIdempotencyKey, unwrap } from '@/lib/client';
import { isPhone, vnd } from '@/lib/format';
import { Button, Card, Dialog, Icon, Input, Price } from './ds';
import { RequireAuth } from './RequireAuth';
import { useAuth, useCart } from './Providers';

function useLoadedCart() {
  const [cart, setCart] = useState<Cart | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      setCart(unwrap(await api.GET('/cart')));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return { cart, error, load, setCart };
}

export function CartView() {
  return (
    <RequireAuth>
      <CartInner />
    </RequireAuth>
  );
}

function CartInner() {
  const { cart, error, setCart } = useLoadedCart();
  const shared = useCart();
  const items = cart?.items ?? [];
  const available = items.filter((i) => i.available !== false);
  const total = available.reduce((s, i) => s + (i.listing?.price ?? 0), 0);

  const remove = async (id: string) => {
    await shared.remove(id);
    setCart(unwrap(await api.GET('/cart')));
  };

  return (
    <div className="container container--narrow stack">
      <h1 className="page-title">Giỏ hàng</h1>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {cart === null && !error && <p className="muted">Đang tải…</p>}
      {cart && items.length === 0 && (
        <div className="empty stack stack--sm">
          <p className="muted">Giỏ hàng của bạn đang trống.</p>
          <Button as={Link} href="/" variant="secondary" className="self-start">
            Xem tin mới
          </Button>
        </div>
      )}
      {items.length > 0 && (
        <>
          <ul className="plain-list stack stack--sm">
            {items.map((i) => {
              const l = i.listing;
              if (!l) return null;
              const gone = i.available === false;
              return (
                <li key={l.id}>
                  <Card className="order-row" data-unavailable={gone ? 'true' : undefined}>
                    <div className="masm-thumb summary-thumb">
                      <Icon name={l.icon || 'package'} size={24} />
                    </div>
                    <div className="order-main">
                      <Link href={`/listing/${l.id}`} className="order-link">
                        {l.title}
                      </Link>
                      <div className="muted small">{gone ? i.reason || 'Tin không còn khả dụng' : `Người bán: ${l.seller_name}`}</div>
                    </div>
                    <Price value={l.price} size="sm" />
                    <Button variant="quiet" size="sm" icon="trash-2" onClick={() => void remove(l.id)} aria-label={`Bỏ ${l.title} khỏi giỏ`}>
                      Bỏ
                    </Button>
                  </Card>
                </li>
              );
            })}
          </ul>
          <Card className="sum-total">
            <span className="label">Tổng cộng ({available.length} tin)</span>
            <Price value={total} />
          </Card>
          <Button size="lg" block as={Link} href="/checkout" disabled={available.length === 0}>
            Tiến hành thanh toán
          </Button>
        </>
      )}
    </div>
  );
}

export function CheckoutView() {
  return (
    <RequireAuth>
      <CheckoutInner />
    </RequireAuth>
  );
}

function CheckoutInner() {
  const router = useRouter();
  const { user } = useAuth();
  const shared = useCart();
  const { cart, error: loadError } = useLoadedCart();
  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState(false);
  const [paying, setPaying] = useState(false);
  const [formError, setFormError] = useState('');
  // Một khóa cho cả lần thanh toán: bấm lại hay mạng chập chờn đều không tạo đơn thứ hai
  const idem = useRef(newIdempotencyKey());

  useEffect(() => {
    if (user) {
      setName((v) => v || user.name);
      setPhone((v) => v || user.phone || '');
      setAddress((v) => v || user.address || '');
    }
  }, [user]);

  const items = (cart?.items ?? []).filter((i) => i.available !== false && i.listing);
  const total = items.reduce((s, i) => s + (i.listing?.price ?? 0), 0);

  const review = (ev: FormEvent) => {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (!name.trim()) e.name = 'Nhập họ và tên người nhận';
    if (!isPhone(phone)) e.phone = 'Số điện thoại chưa đúng định dạng, ví dụ 0912 345 678';
    if (address.trim().length < 8) e.address = 'Nhập địa chỉ đầy đủ gồm số nhà, phường, quận';
    setErrors(e);
    if (Object.keys(e).length === 0) setConfirm(true);
  };

  const pay = async () => {
    setPaying(true);
    setFormError('');
    try {
      const r = unwrap(
        await api.POST('/cart/checkout', {
          params: { header: { 'Idempotency-Key': idem.current } },
          body: { receiver_name: name.trim(), phone: phone.replace(/\s/g, ''), address: address.trim() },
        }),
      );
      await shared.reload();
      const orders = r.orders ?? [];
      const skipped = (r.skipped ?? []).length;
      const q = skipped ? `?new=1&skipped=${skipped}` : '?new=1';
      router.push(orders.length === 1 ? `/orders/${orders[0].id}${q}` : `/orders${q}`);
    } catch (e) {
      setConfirm(false);
      setFormError(errorMessage(e));
      idem.current = newIdempotencyKey(); // lỗi rõ ràng từ server thì cho phép thử lại bằng khóa mới
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="container container--narrow stack">
      <h1 className="page-title">Thanh toán</h1>
      {loadError && (
        <p className="field-error" role="alert">
          {loadError}
        </p>
      )}
      {cart && items.length === 0 ? (
        <div className="empty stack stack--sm">
          <p className="muted">Giỏ hàng chưa có tin nào còn bán để thanh toán.</p>
          <Button as={Link} href="/" variant="secondary" className="self-start">
            Xem tin mới
          </Button>
        </div>
      ) : (
        <form className="checkout-grid" onSubmit={review} noValidate>
          <div className="stack">
            <Card className="stack stack--sm">
              <h2 className="card-title">Thông tin nhận hàng</h2>
              <div className="form-2">
                <Input label="Họ và tên" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} autoComplete="name" />
                <Input label="Số điện thoại" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" error={errors.phone} autoComplete="tel" />
              </div>
              <Input label="Địa chỉ" value={address} onChange={(e) => setAddress(e.target.value)} error={errors.address} autoComplete="street-address" />
            </Card>
            <Card className="notice">
              <Icon name="info" size={18} />
              Thanh toán giả lập cho đồ án: bấm Thanh toán là đơn được ghi nhận, không có cổng thanh toán và không thu tiền thật.
            </Card>
          </div>

          <Card className="summary stack stack--sm">
            <ul className="plain-list stack stack--sm">
              {items.map((i) => (
                <li key={i.listing!.id} className="row">
                  <div className="masm-thumb summary-thumb">
                    <Icon name={i.listing!.icon || 'package'} size={24} />
                  </div>
                  <div>
                    <div className="summary-title">{i.listing!.title}</div>
                    <div className="muted small">Người bán: {i.listing!.seller_name}</div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="sum-total">
              <span className="label">Tổng cộng</span>
              <Price value={total} />
            </div>
            {formError && (
              <p className="field-error" role="alert">
                {formError}
              </p>
            )}
            <Button size="lg" block type="submit" disabled={!cart || items.length === 0}>
              Thanh toán {vnd(total)}
            </Button>
          </Card>
        </form>
      )}

      <Dialog
        open={confirm}
        onClose={() => !paying && setConfirm(false)}
        title="Xác nhận thanh toán"
        footer={
          <>
            <Button variant="quiet" onClick={() => setConfirm(false)} disabled={paying}>
              Quay lại
            </Button>
            <Button onClick={pay} loading={paying}>
              Xác nhận thanh toán
            </Button>
          </>
        }
      >
        <p>
          Bạn thanh toán <strong>{vnd(total)}</strong> cho {items.length} tin, giao đến {name}, {address}. Đây là thanh toán giả lập, không thu tiền thật.
        </p>
      </Dialog>
    </div>
  );
}
