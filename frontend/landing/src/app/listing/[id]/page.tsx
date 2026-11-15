import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { categoryLabel, getListing, listCategories, publicProfile, similarListings } from '@/lib/api';
import { ListingDetail } from '@/components/ListingDetail';
import { vnd } from '@/lib/format';

// Không dùng ISR: tin bị Admin gỡ (hoặc đã bán) phải biến mất khỏi trang công khai ngay. Khi tái tạo trang lỗi (404), Next giữ bản cũ vô thời hạn
// (đã đo: trang tin đã gỡ vẫn hiện sau hơn 60 giây, H2). Dữ liệu lấy từ backend vốn đã có cache 30 giây ở lớp tìm kiếm.
export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ id: string }>; // Next 15+: params là Promise
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const l = await getListing(id).catch(() => null);
  if (!l) return { title: 'Không tìm thấy tin' };
  const description = `${vnd(l.price)} · ${l.condition} · ${l.location || 'Toàn quốc'}. ${(l.description ?? '').slice(0, 140)}`;
  return {
    title: l.title,
    description,
    openGraph: { title: l.title, description, type: 'website', locale: 'vi_VN' },
    alternates: { canonical: `/listing/${l.id}` },
  };
}

export default async function ListingPage({ params }: Props) {
  const { id } = await params;
  const l = await getListing(id);
  if (!l) notFound();
  const [cats, similar, seller] = await Promise.all([listCategories(), similarListings(l.id), publicProfile(l.seller_id)]);

  // Dữ liệu có cấu trúc cho công cụ tìm kiếm (Product + Offer)
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: l.title,
    description: l.description,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'VND',
      price: l.price,
      itemCondition: 'https://schema.org/UsedCondition',
      availability: l.status === 'sold' ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <ListingDetail
        listing={l}
        categoryLabel={categoryLabel(cats, l.category)}
        similar={similar.filter((s) => s.id !== l.id).slice(0, 8)}
        seller={seller ? { rating: seller.rating?.average ?? 0, reviews: seller.rating?.count ?? 0, sold: (seller.listings ?? []).filter((x) => x.status === 'sold').length } : null}
      />
    </>
  );
}
