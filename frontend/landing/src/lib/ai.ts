/**
 * Gọi AI qua Backend: tải ảnh lên (presign → PUT → complete), tạo job, hỏi tiến độ, tạo lại nội dung, xem hạn mức.
 * Backend không chạy AI nặng: POST /ai/jobs trả job_id ngay, client poll GET /ai/jobs/{id}.
 */
import type { AIJob, AIResult, Schemas } from '@api/index';
import { ApiError, api, unwrap } from './client';

export type { AIJob, AIResult };
export type AIProduct = Schemas['AIProduct'];

export interface Quota {
  used: number;
  limit: number;
  remaining: number;
  resets_at?: string;
}

export async function getQuota(): Promise<Quota | null> {
  const r = await api.GET('/me/ai-quota');
  if (!r.response.ok || !r.data) return null;
  const d = r.data;
  return { used: d.used ?? 0, limit: d.limit ?? 0, remaining: d.remaining ?? 0, resets_at: d.resets_at };
}

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Kiểm tra ảnh phía client trước khi tải (backend vẫn kiểm tra lại theo nội dung thật). */
export function checkImage(f: File): string | null {
  if (!TYPES.includes(f.type)) return `“${f.name}” không phải ảnh JPG, PNG hoặc WebP.`;
  if (f.size > MAX_BYTES) return `“${f.name}” lớn hơn 5 MB.`;
  return null;
}

/** Tải một ảnh lên R2 và nhờ backend làm sạch. Trả về key để gửi vào /ai/jobs. */
export async function uploadImage(file: File): Promise<string> {
  const bad = checkImage(file);
  if (bad) throw new ApiError(422, 'invalid_image', bad);
  const p = unwrap(await api.POST('/uploads/presign', { body: { content_type: file.type as 'image/jpeg', size: file.size } }));
  const put = await fetch(p.upload_url!, { method: p.method ?? 'PUT', headers: (p.headers ?? {}) as Record<string, string>, body: file });
  if (!put.ok) throw new ApiError(502, 'upload_failed', 'Không tải được ảnh lên. Bạn thử lại hoặc nhập thông tin thủ công.');
  const done = await api.POST('/uploads/complete', { body: { key: p.key! } });
  // 503 = máy chủ chưa cấu hình xử lý ảnh (môi trường dev): để /ai/jobs quyết định. Lỗi khác (ảnh hỏng, có mã độc...) thì dừng.
  if (!done.response.ok && done.response.status !== 503) unwrap(done);
  return p.key!;
}

export async function startJob(imageKeys: string[], opts: { hint?: string; category?: string; condition?: string } = {}): Promise<string> {
  const r = unwrap(await api.POST('/ai/jobs', { body: { image_keys: imageKeys, ...opts } }));
  return r.job_id!;
}

export async function getJob(id: string): Promise<AIJob> {
  return unwrap(await api.GET('/ai/jobs/{id}', { params: { path: { id } } }));
}

export async function regenerate(product: AIProduct, priceOptimal: number | undefined, variant: number) {
  return unwrap(await api.POST('/ai/regenerate', { body: { product, price_optimal: priceOptimal, variant } }));
}
