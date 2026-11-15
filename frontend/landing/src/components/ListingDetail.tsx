'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Listing } from '@api/index';
import { api, errorMessage, hasSession, unwrap } from '@/lib/client';
import { timeAgo } from '@/lib/format';
import { Badge, Button, Card, Dialog, Icon, IconButton, Input, Price } from './ds';
import { ListingGrid } from './ListingGrid';
import { useAuth, useCart, useSaved } from './Providers';

/** Ảnh sản phẩm: ảnh lớn kèm dải ảnh nhỏ; không có ảnh (hoặc ảnh lỗi) thì dùng biểu tượng theo danh mục. */
function Gallery({ listing: l, categoryLabel }: { listing: Listing; categoryLabel: string }) {
  const images = l.images ?? [];
  const [i, setI] = useState(0);
  const [broken, setBroken] = useState<Record<string, boolean>>({});
  const cur = images[i];
  const showImg = cur && !broken[cur.url ?? ''];
  return (
    <>
      <div className="detail-photo" role={showImg ? undefined : 'img'} aria-label={showImg ? undefined : `Ảnh minh họa ${categoryLabel}`}>
        {showImg ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="detail-img" src={cur.url} alt={`${l.title}, ảnh ${i + 1}/${images.length}`} onError={() => setBroken((b) => ({ ...b, [cur.url ?? '']: true }))} />
        ) : (
          <Icon name={l.icon || 'package'} size={96} />
        )}
        {images.length > 1 && <span className="detail-count badge-count">{i + 1}/{images.length}</span>}
      </div>
      {images.length > 1 && (
        <div className="thumb-row" role="group" aria-label="Chọn ảnh">
          {images.map((im, n) => (
            <button key={im.url} type="button" className="thumb-btn" aria-pressed={n === i} aria-label={`Xem ảnh ${n + 1}`} onClick={() => setI(n)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="thumb-img" src={im.thumb_url} alt="" />
            </button>
          ))}
        </div>
      )}
    </>
  );
}

interface SellerStats {
  rating: number;
  reviews: number;
  sold: number;
}

export function ListingDetail({
  listing: l,
  categoryLabel,
  similar,
  seller,
}: {
  listing: Listing;
  categoryLabel: string;
  similar: Listing[];
  seller: SellerStats | null;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { saved, toggle } = useSaved();
  const cart = useCart();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [reportErr, setReportErr] = useState('');
  const [reported, setReported] = useState(false);

  const sold = l.status === 'sold';
  const mine = user?.id === l.seller_id;
  const inCart = cart.ids.includes(l.id);
  const isSaved = saved.includes(l.id);
  const loginFirst = () => router.push(`/login?next=${encodeURIComponent(`/listing/${l.id}`)}`);

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setError('');
    setNote('');
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy('');
    }
  };

  const buyNow = () =>
    run('buy', async () => {
      if (!hasSession()) return loginFirst();
      if (!inCart) await cart.add(l.id);
      router.push('/checkout');
    });
  const addToCart = () =>
    run('cart', async () => {
      if (!hasSession()) return loginFirst();
      await cart.add(l.id);
      setNote('Đã thêm vào giỏ hàng.');
    });
  const chat = () =>
    run('chat', async () => {
      if (!hasSession()) return loginFirst();
      const c = unwrap(await api.POST('/conversations', { body: { listing_id: l.id } }));
      router.push(`/messages/${c.id}`);
    });
  const sendReport = async () => {
    if (reason.trim().length < 5) return setReportErr('Bạn mô tả lý do ít nhất 5 ký tự.');
    setBusy('report');
    setReportErr('');
    try {
      unwrap(await api.POST('/reports', { body: { target_type: 'listing', target_id: l.id, reason: reason.trim() } }));
      setReported(true);
      setReportOpen(false);
    } catch (e) {
      setReportErr(errorMessage(e));
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="container stack">
      <nav aria-label="Đường dẫn" className="crumbs">
        <Link href="/">Trang chủ</Link>
        <Icon name="chevron-right" size={14} />
        <Link href={`/?cat=${l.category}`}>{categoryLabel || 'Danh mục'}</Link>
        <Icon name="chevron-right" size={14} />
        <span aria-current="page">{l.title}</span>
      </nav>

      <div className="detail-grid">
        <div className="stack stack--sm">
          <Gallery listing={l} categoryLabel={categoryLabel} />
          <Card>
            <h2 className="card-title">Mô tả</h2>
            <p className="desc">{l.description || 'Người bán chưa thêm mô tả.'}</p>
            {!!l.hashtags?.length && <p className="tags">{l.hashtags.join(' ')}</p>}
          </Card>
        </div>

        <aside className="detail-side stack">
          <div className="row row--wrap">
            <Badge tone="primary">{l.condition}</Badge>
            {l.ai_generated && <Badge tone="neutral">Soạn với AI, người bán đã duyệt</Badge>}
            <span className="meta">
              <Icon name="map-pin" size={14} />
              {l.location || 'Toàn quốc'} · {timeAgo(l.created_at)}
            </span>
          </div>
          <h1 className="detail-title">{l.title}</h1>
          <Price value={l.price} original={l.original_price || undefined} size="lg" />

          {mine ? (
            <div className="notice">
              <Icon name="info" size={18} />
              Đây là tin của bạn. Quản lý tại{' '}
              <Link href="/my/listings">Tin của tôi</Link>.
            </div>
          ) : (
            <div className="actions">
              <Button size="lg" block disabled={sold || l.status !== 'active'} loading={busy === 'buy'} onClick={buyNow}>
                {sold ? 'Đã bán' : 'Mua ngay'}
              </Button>
              <Button size="lg" variant="secondary" icon="shopping-cart" disabled={sold || l.status !== 'active' || inCart} loading={busy === 'cart'} onClick={addToCart}>
                {inCart ? 'Đã trong giỏ' : 'Thêm vào giỏ'}
              </Button>
              <Button size="lg" variant="secondary" icon="message-circle" loading={busy === 'chat'} onClick={chat}>
                Nhắn tin
              </Button>
              <IconButton
                icon="heart"
                label={isSaved ? 'Bỏ lưu tin' : 'Lưu tin'}
                variant="secondary"
                pressed={isSaved}
                onClick={() => void toggle(l.id)}
              />
            </div>
          )}
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          {note && (
            <p className="muted small" role="status">
              {note} <Link href="/cart">Xem giỏ hàng</Link>
            </p>
          )}

          <div className="notice">
            <Icon name="shield-check" size={18} />
            Thanh toán trên MASM là giả lập cho đồ án: không có tiền thật được chuyển.
          </div>

          <Card className="seller">
            <span className="avatar avatar--lg" aria-hidden="true">
              {(l.seller_name || '?')[0]}
            </span>
            <div className="seller-info">
              <div className="seller-name">{l.seller_name}</div>
              <div className="meta">
                {seller && seller.reviews > 0 ? (
                  <>
                    <Icon name="star" size={14} style={{ color: 'var(--teal-500)' }} />
                    {seller.rating.toFixed(1)} ({seller.reviews} đánh giá) · {seller.sold} đã bán
                  </>
                ) : (
                  'Chưa có đánh giá'
                )}
              </div>
            </div>
            <Button variant="ghost" size="sm" as={Link} href={`/seller/${l.seller_id}`}>
              Xem trang
            </Button>
          </Card>

          {reported ? (
            <p className="muted small" role="status">
              Cảm ơn bạn. Chúng tôi sẽ xem xét tin đăng này.
            </p>
          ) : (
            !mine && (
              <Button variant="quiet" size="sm" icon="flag" onClick={() => (hasSession() ? setReportOpen(true) : loginFirst())} className="self-start">
                Báo cáo tin đăng
              </Button>
            )
          )}
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="stack stack--sm" aria-labelledby="similar-title">
          <h2 id="similar-title">Sản phẩm tương tự</h2>
          <ListingGrid items={similar} />
        </section>
      )}

      <Dialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Báo cáo tin đăng"
        footer={
          <>
            <Button variant="quiet" onClick={() => setReportOpen(false)}>
              Hủy
            </Button>
            <Button onClick={sendReport} loading={busy === 'report'}>
              Gửi báo cáo
            </Button>
          </>
        }
      >
        <Input label="Lý do báo cáo" multiline rows={4} value={reason} onChange={(e) => setReason(e.target.value)} error={reportErr} hint="Ví dụ: hàng giả, sai mô tả, nghi lừa đảo." />
      </Dialog>
    </div>
  );
}
