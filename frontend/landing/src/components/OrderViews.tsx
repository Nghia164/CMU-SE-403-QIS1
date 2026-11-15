'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import type { Order, Review } from '@api/index';
import { api, errorMessage, unwrap } from '@/lib/client';
import { dateTime } from '@/lib/format';
import { Button, Card, Icon, Input, OrderStatus, Price, Select, Toast } from './ds';
import { RequireAuth } from './RequireAuth';
import { useAuth } from './Providers';

type Mode = 'buy' | 'sell';
type Status = 'paid' | 'shipping' | 'delivered';

const eventText = (o: Order) => {
  const ev = (o.events ?? {}) as Record<string, string>;
  return {
    paid: ev.paid ? `${dateTime(ev.paid)} · thanh toán giả lập` : undefined,
    shipping: ev.shipping ? dateTime(ev.shipping) : undefined,
    delivered: ev.delivered ? `${dateTime(ev.delivered)} · đã xác nhận nhận hàng` : undefined,
  };
};

export function OrderList({ mode }: { mode: Mode }) {
  return (
    <RequireAuth role={mode === 'sell' ? 'seller' : undefined}>
      <OrderListInner mode={mode} />
    </RequireAuth>
  );
}

function OrderListInner({ mode }: { mode: Mode }) {
  const { user } = useAuth();
  const params = useSearchParams();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try {
      setOrders(unwrap(await api.GET('/orders')).items ?? []);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const mine = (orders ?? []).filter((o) => (mode === 'buy' ? o.buyer_id === user?.id : o.seller_id === user?.id));
  const skipped = Number(params.get('skipped') ?? 0);

  const ship = async (id: string) => {
    setBusy(id);
    setError('');
    try {
      unwrap(await api.POST('/orders/{id}/ship', { params: { path: { id } } }));
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="container container--narrow stack">
      <h1 className="page-title">{mode === 'buy' ? 'Đơn hàng của tôi' : 'Đơn bán'}</h1>
      {params.get('new') && (
        <p className="notice" role="status">
          Thanh toán thành công.
          {skipped > 0 && ` ${skipped} tin đã được bán hoặc gỡ nên không có trong đơn.`}
        </p>
      )}
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {orders === null && !error ? (
        <p className="muted">Đang tải…</p>
      ) : mine.length === 0 ? (
        <div className="empty stack stack--sm">
          <p className="muted">{mode === 'buy' ? 'Bạn chưa có đơn hàng nào.' : 'Bạn chưa có đơn bán nào.'}</p>
          {mode === 'buy' && (
            <Button as={Link} href="/" variant="secondary" className="self-start">
              Xem tin mới
            </Button>
          )}
        </div>
      ) : (
        <ul className="plain-list stack stack--sm">
          {mine.map((o) => (
            <li key={o.id}>
              <Card interactive className="order-row">
                <div className="masm-thumb summary-thumb">
                  <Icon name="package" size={24} />
                </div>
                <div className="order-main">
                  <Link href={`/orders/${o.id}`} className="order-link">
                    {o.listing_title || 'Đơn hàng'}
                  </Link>
                  <div className="muted small mono">{o.id}</div>
                </div>
                <Price value={o.amount} size="sm" />
                <OrderStatus variant="badge" status={o.status as Status} />
                {mode === 'sell' && o.status === 'paid' && (
                  <Button size="sm" icon="truck" loading={busy === o.id} onClick={() => void ship(o.id)}>
                    Đánh dấu đang giao
                  </Button>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function OrderDetail({ id }: { id: string }) {
  return (
    <RequireAuth>
      <OrderDetailInner id={id} />
    </RequireAuth>
  );
}

function OrderDetailInner({ id }: { id: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();
  const [order, setOrder] = useState<Order | null | undefined>(undefined);
  const [review, setReview] = useState<Review | null>(null);
  const [toast, setToast] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [rating, setRating] = useState('5');
  const [comment, setComment] = useState('');

  const load = useCallback(async () => {
    const r = await api.GET('/orders/{id}', { params: { path: { id } } });
    if (r.response.status === 404) return setOrder(null);
    const o = unwrap(r);
    setOrder(o);
    if (o.status === 'delivered') {
      const rv = await api.GET('/orders/{id}/review', { params: { path: { id } } });
      setReview(rv.response.ok ? (rv.data ?? null) : null);
    }
  }, [id]);

  useEffect(() => {
    load().catch((e) => setError(errorMessage(e)));
    setToast(params.get('new') === '1');
  }, [load, params]);

  if (order === undefined) return <div className="container"><p className="muted">{error || 'Đang tải…'}</p></div>;
  if (order === null) {
    return (
      <div className="container container--narrow stack">
        <h1 className="page-title">Không tìm thấy đơn hàng</h1>
        <p className="muted">Mã đơn {id} không tồn tại hoặc không thuộc tài khoản của bạn.</p>
        <Button as={Link} href="/orders" variant="secondary">
          Về danh sách đơn
        </Button>
      </div>
    );
  }

  const isBuyer = order.buyer_id === user?.id;
  const isSeller = order.seller_id === user?.id;
  const act = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    setError('');
    try {
      await fn();
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy('');
    }
  };
  const chat = () =>
    act('chat', async () => {
      const c = unwrap(await api.POST('/conversations', { body: { listing_id: order.listing_id } }));
      router.push(`/messages/${c.id}`);
    });

  return (
    <div className="container container--narrow stack">
      <div className="row row--wrap">
        <h1 className="page-title">Đơn hàng</h1>
        <span className="muted mono">{order.id}</span>
        <OrderStatus variant="badge" status={order.status as Status} />
      </div>
      <div className="two-col">
        <Card>
          <h2 className="card-title">Trạng thái</h2>
          <OrderStatus status={order.status as Status} events={eventText(order)} />
        </Card>
        <Card className="stack stack--sm">
          <div className="row">
            <div className="masm-thumb summary-thumb">
              <Icon name="package" size={26} />
            </div>
            <div>
              <Link href={`/listing/${order.listing_id}`} className="order-link">
                {order.listing_title || 'Tin đã mua'}
              </Link>
              <Price value={order.amount} size="sm" />
            </div>
          </div>
          <dl className="sum-lines">
            <div>
              <dt>Người nhận</dt>
              <dd>{order.receiver_name}</dd>
            </div>
            <div>
              <dt>Điện thoại</dt>
              <dd>{order.phone}</dd>
            </div>
            <div>
              <dt>Địa chỉ</dt>
              <dd>{order.address}</dd>
            </div>
          </dl>
          {isBuyer && (
            <div className="row">
              <Button variant="secondary" icon="message-circle" block loading={busy === 'chat'} onClick={chat}>
                Nhắn tin với người bán
              </Button>
              <Button
                block
                icon="package-check"
                disabled={order.status !== 'shipping'}
                loading={busy === 'confirm'}
                onClick={() => act('confirm', async () => unwrap(await api.POST('/orders/{id}/confirm-received', { params: { path: { id } } })))}
              >
                Đã nhận hàng
              </Button>
            </div>
          )}
          {isSeller && order.status === 'paid' && (
            <Button icon="truck" block loading={busy === 'ship'} onClick={() => act('ship', async () => unwrap(await api.POST('/orders/{id}/ship', { params: { path: { id } } })))}>
              Đánh dấu đang giao
            </Button>
          )}
          {isBuyer && <p className="muted small">Chỉ bấm “Đã nhận hàng” sau khi kiểm tra sản phẩm.</p>}
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
        </Card>
      </div>

      {order.status === 'delivered' && (
        <Card className="stack stack--sm" aria-labelledby="rv-h">
          <h2 className="card-title" id="rv-h">
            Đánh giá người bán
          </h2>
          {review ? (
            <div className="stack stack--xs">
              <div className="meta">
                <Icon name="star" size={14} style={{ color: 'var(--teal-500)' }} /> {review.rating}/5
              </div>
              {review.comment && <p>{review.comment}</p>}
            </div>
          ) : isBuyer ? (
            <>
              <Select
                label="Số sao"
                options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} sao` }))}
                value={rating}
                onChange={(e) => setRating(e.target.value)}
              />
              <Input label="Nhận xét (không bắt buộc)" multiline rows={3} value={comment} onChange={(e) => setComment(e.target.value)} />
              <Button
                className="self-start"
                loading={busy === 'review'}
                onClick={() => act('review', async () => unwrap(await api.POST('/orders/{id}/review', { params: { path: { id } }, body: { rating: Number(rating), comment: comment.trim() } })))}
              >
                Gửi đánh giá
              </Button>
            </>
          ) : (
            <p className="muted">Người mua chưa đánh giá đơn này.</p>
          )}
        </Card>
      )}

      {toast && (
        <div className="toast-slot" role="status">
          <Toast tone="success" title="Thanh toán thành công" message="Người bán đã được thông báo để chuẩn bị hàng." onClose={() => setToast(false)} />
        </div>
      )}
    </div>
  );
}
