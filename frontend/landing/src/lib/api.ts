/**
 * Lớp dữ liệu của web: gọi Backend (Go) qua client sinh từ OpenAPI.
 * Dùng được ở server (trang SSR/ISR, chỉ API công khai) và ở trình duyệt.
 */
import type { Listing, Schemas } from '@api/index';
import { api, unwrap } from './client';

export type { Listing };
export type SortKey = 'newest' | 'price_asc' | 'price_desc';
export type Category = Schemas['Category'];
export type PublicProfile = Schemas['PublicProfile'];

export interface ListingQuery {
  q?: string;
  cat?: string;
  sort?: SortKey;
  condition?: string;
  priceMin?: number;
  priceMax?: number;
  page?: number;
  pageSize?: number;
}

export const PAGE_SIZE = 24;

export interface ListingPage {
  items: Listing[];
  total: number;
  page: number;
  pageSize: number;
}

export async function listListings(p: ListingQuery = {}): Promise<ListingPage> {
  const page = p.page && p.page > 0 ? p.page : 1;
  const pageSize = p.pageSize ?? PAGE_SIZE;
  const r = unwrap(
    await api.GET('/listings', {
      params: {
        query: {
          q: p.q || undefined,
          cat: p.cat && p.cat !== 'all' ? p.cat : undefined,
          sort: p.sort && p.sort !== 'newest' ? p.sort : undefined,
          condition: (p.condition || undefined) as never,
          price_min: p.priceMin || undefined,
          price_max: p.priceMax || undefined,
          page,
          page_size: pageSize,
        },
      },
    }),
  );
  return { items: r.items ?? [], total: r.total ?? 0, page: r.page ?? page, pageSize: r.page_size ?? pageSize };
}

export async function getListing(id: string): Promise<Listing | null> {
  const r = await api.GET('/listings/{id}', { params: { path: { id } } });
  if (r.response.status === 404) return null;
  return unwrap(r);
}

export async function similarListings(id: string): Promise<Listing[]> {
  const r = await api.GET('/listings/{id}/similar', { params: { path: { id } } });
  if (!r.response.ok) return [];
  return r.data?.items ?? [];
}

export async function listCategories(): Promise<Category[]> {
  const r = await api.GET('/categories');
  const rows = r.response.ok ? (r.data ?? []) : [];
  return [{ value: 'all', label: 'Tất cả', icon: 'layout-grid' }, ...rows];
}

export async function publicProfile(id: string): Promise<PublicProfile | null> {
  const r = await api.GET('/users/{id}/profile', { params: { path: { id } } });
  if (r.response.status === 404) return null;
  return unwrap(r);
}

export const categoryLabel = (cats: Category[], value: string) => cats.find((c) => c.value === value)?.label ?? '';
