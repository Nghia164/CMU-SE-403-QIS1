import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { publicProfile } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { Card, Icon } from '@/components/ds';
import { ListingGrid } from '@/components/ListingGrid';

// Không dùng ISR: tin bị Admin gỡ (hoặc đã bán) phải biến mất khỏi trang công khai ngay. Khi tái tạo trang lỗi (404), Next giữ bản cũ vô thời hạn
// (đã đo: trang tin đã gỡ vẫn hiện sau hơn 60 giây, H2). Dữ liệu lấy từ backend vốn đã có cache 30 giây ở lớp tìm kiếm.
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = await publicProfile(id).catch(() => null);
  return { title: p ? `Người bán ${p.name}` : 'Không tìm thấy người bán' };
}

export default async function SellerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await publicProfile(id);
  if (!p) notFound();
  const active = (p.listings ?? []).filter((l) => l.status === 'active' || l.status === 'sold');
  const reviews = (p.reviews ?? []).filter((r) => !r.hidden);

  return (
    <div className="container stack">
      <Card className="seller">
        <span className="avatar avatar--lg" aria-hidden="true">
          {(p.name || '?')[0]}
        </span>
        <div className="seller-info">
          <h1 className="page-title">{p.name}</h1>
          <div className="meta">
            {p.rating && (p.rating.count ?? 0) > 0 ? (
              <>
                <Icon name="star" size={14} style={{ color: 'var(--teal-500)' }} />
                {(p.rating.average ?? 0).toFixed(1)} ({p.rating.count} đánh giá)
              </>
            ) : (
              'Chưa có đánh giá'
            )}
            {p.joined_at ? ` · Tham gia ${new Date(p.joined_at).toLocaleDateString('vi-VN')}` : ''}
          </div>
          {p.bio && <p className="small">{p.bio}</p>}
        </div>
      </Card>

      <section className="stack stack--sm" aria-labelledby="sl-title">
        <h2 id="sl-title">Tin đang bán ({active.length})</h2>
        <ListingGrid items={active} empty="Người bán chưa có tin nào." />
      </section>

      <section className="stack stack--sm" aria-labelledby="rv-title">
        <h2 id="rv-title">Đánh giá ({reviews.length})</h2>
        {reviews.length === 0 ? (
          <p className="muted">Chưa có đánh giá nào.</p>
        ) : (
          <ul className="plain-list stack stack--sm">
            {reviews.map((r) => (
              <li key={r.id}>
                <Card className="stack stack--xs">
                  <div className="row row--wrap">
                    <strong>{r.buyer_name}</strong>
                    <span className="meta" aria-label={`${r.rating} trên 5 sao`}>
                      <Icon name="star" size={14} style={{ color: 'var(--teal-500)' }} /> {r.rating}/5
                    </span>
                    <span className="muted small">{dateTime(r.created_at)}</span>
                  </div>
                  {r.comment && <p className="small">{r.comment}</p>}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
