'use client';
import { useRouter } from 'next/navigation';
import type { Listing } from '@api/index';
import { timeAgo } from '@/lib/format';
import { ListingCard } from './ds';
import { useSaved } from './Providers';

export function ListingGrid({ items, empty }: { items: Listing[]; empty?: string }) {
  const router = useRouter();
  const { saved, toggle } = useSaved();
  if (!items.length) {
    return <p className="muted empty">{empty ?? 'Chưa có tin phù hợp. Thử đổi từ khóa hoặc danh mục khác.'}</p>;
  }
  return (
    <div className="grid-listings">
      {items.map((l) => (
        <ListingCard
          key={l.id}
          title={l.title}
          price={l.price}
          original={l.original_price || undefined}
          condition={l.condition}
          location={l.location}
          postedAt={timeAgo(l.created_at)}
          image={l.images?.[0]?.thumb_url || undefined}
          placeholderIcon={l.icon || 'package'}
          sold={l.status === 'sold'}
          href={`/listing/${l.id}`}
          saved={saved.includes(l.id)}
          onSave={() => void toggle(l.id)}
          onClick={() => router.push(`/listing/${l.id}`)}
        />
      ))}
    </div>
  );
}
