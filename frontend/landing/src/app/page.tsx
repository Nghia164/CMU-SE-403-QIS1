import Link from '@/components/ClientLink';
import { Suspense } from 'react';
import { listCategories, listListings, type SortKey } from '@/lib/api';
import { Button } from '@/components/ds';
import { Filters } from '@/components/Filters';
import { ListingGrid } from '@/components/ListingGrid';

interface HomeProps {
  searchParams: Promise<{ q?: string; cat?: string; sort?: string; condition?: string; min?: string; max?: string; page?: string }>; // Next 15+: searchParams là Promise
}

export default async function HomePage({ searchParams }: HomeProps) {
  const sp = await searchParams;
  const cat = sp.cat ?? 'all';
  const q = sp.q ?? '';
  const sort = (['price_asc', 'price_desc'].includes(sp.sort ?? '') ? sp.sort : 'newest') as SortKey;
  const page = Math.max(1, parseInt(sp.page ?? '1', 10) || 1);
  const priceMin = parseInt(sp.min ?? '', 10) || undefined;
  const priceMax = parseInt(sp.max ?? '', 10) || undefined;

  const [categories, result] = await Promise.all([
    listCategories(),
    listListings({ q, cat, sort, condition: sp.condition, priceMin, priceMax, page }),
  ]);
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));

  // Giữ nguyên mọi bộ lọc khi đổi danh mục hoặc trang
  const hrefWith = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string | undefined> = { q, cat: cat === 'all' ? undefined : cat, sort: sort === 'newest' ? undefined : sort, condition: sp.condition, min: sp.min, max: sp.max, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    return '/' + (p.toString() ? `?${p}` : '');
  };

  return (
    <div className="container stack">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-text">
          <h1 id="hero-title">Đồ cũ, giá đúng, bán nhanh</h1>
          <p>Chụp vài tấm ảnh. AI nhận diện sản phẩm, gợi ý giá và soạn sẵn tin đăng. Bạn chỉ cần duyệt và bấm đăng.</p>
        </div>
        <Button size="lg" icon="camera" as={Link} href="/sell">
          Đăng tin ngay
        </Button>
      </section>

      <nav className="chips" aria-label="Danh mục">
        {categories.map((c) => (
          <Button
            key={c.value}
            size="sm"
            icon={c.icon}
            variant={cat === c.value ? 'primary' : 'secondary'}
            as={Link}
            href={hrefWith({ cat: c.value === 'all' ? undefined : c.value, page: undefined })}
            aria-current={cat === c.value ? 'true' : undefined}
            className="chip"
          >
            {c.label}
          </Button>
        ))}
      </nav>

      <Suspense fallback={null}>
        <Filters />
      </Suspense>

      <div className="list-head">
        <h2>
          {q ? `Kết quả cho “${q}”` : 'Tin mới gần bạn'} <span className="muted small">· {result.total} tin</span>
        </h2>
      </div>

      <ListingGrid
        items={result.items}
        empty={q || sp.condition || priceMin || priceMax ? 'Không có tin nào khớp. Thử bỏ bớt bộ lọc hoặc đổi từ khóa.' : undefined}
      />

      {pages > 1 && (
        <nav className="pager" aria-label="Phân trang">
          {page > 1 ? (
            <Button variant="secondary" size="sm" icon="chevron-left" as={Link} href={hrefWith({ page: String(page - 1) })}>
              Trang trước
            </Button>
          ) : (
            <span />
          )}
          <span className="muted small">
            Trang {page} / {pages}
          </span>
          {page < pages ? (
            <Button variant="secondary" size="sm" iconRight="chevron-right" as={Link} href={hrefWith({ page: String(page + 1) })}>
              Trang sau
            </Button>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
