import type { MetadataRoute } from 'next';
import { listListings } from '@/lib/api';

const base = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [
    { url: base, changeFrequency: 'hourly', priority: 1 },
    { url: `${base}/terms`, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${base}/privacy`, changeFrequency: 'yearly', priority: 0.2 },
  ];
  try {
    const { items } = await listListings({ pageSize: 60 });
    return [...pages, ...items.map((l) => ({ url: `${base}/listing/${l.id}`, lastModified: l.created_at, changeFrequency: 'daily' as const, priority: 0.7 }))];
  } catch {
    return pages; // backend chưa chạy lúc build: vẫn trả các trang tĩnh
  }
}
