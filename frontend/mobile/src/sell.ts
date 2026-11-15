/** Logic thuần của luồng đăng bán (F3): kiểm tra ảnh, hashtag, form đăng tin. Quy tắc khớp backend (internal/httpapi/listings.go). */

export const CONDITIONS = ["Mới", "Như mới", "Tốt", "Khá", "Cũ"] as const;
export type Condition = (typeof CONDITIONS)[number];
export const MAX_PHOTOS = 5; // giới hạn của POST /ai/jobs
export const MAX_BYTES = 5 * 1024 * 1024; // giới hạn của POST /uploads/presign
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export interface PickedPhoto {
  uri: string;
  mimeType?: string | null;
  fileSize?: number | null;
  fileName?: string | null;
}

/** Kiểm tra ảnh phía máy khách; backend vẫn kiểm tra lại theo nội dung thật. Trả null nếu hợp lệ. */
export function checkPhoto(p: PickedPhoto): string | null {
  const name = p.fileName ? `“${p.fileName}”` : "Ảnh này";
  if (!p.mimeType || !(PHOTO_TYPES as readonly string[]).includes(p.mimeType)) return `${name} không phải ảnh JPG, PNG hoặc WebP.`;
  if (p.fileSize != null && p.fileSize > MAX_BYTES) return `${name} lớn hơn 5 MB.`;
  return null;
}

/** "#may-anh  #cu\n#sale" -> ["#may-anh","#cu","#sale"]; chỉ giữ từ bắt đầu bằng #, tối đa 10. */
export function parseHashtags(s: string): string[] {
  return s.split(/\s+/).filter((t) => t.length > 1 && t.startsWith("#")).slice(0, 10);
}

export interface ListingForm {
  title: string;
  desc: string;
  price: number;
  category: string;
  location: string;
  confirmed: boolean;
}
export type ListingErrors = Partial<Record<"title" | "desc" | "price" | "category" | "confirmed", string>>;

export function validateListing(f: ListingForm): ListingErrors {
  const e: ListingErrors = {};
  const n = [...f.title.trim()].length;
  if (n < 5 || n > 120) e.title = "Tiêu đề cần từ 5 đến 120 ký tự";
  if ([...f.desc.trim()].length > 2000) e.desc = "Mô tả tối đa 2000 ký tự";
  if (!(f.price > 0) || f.price > 1_000_000_000) e.price = "Giá cần lớn hơn 0 và nhỏ hơn 1.000.000.000 ₫";
  if (!f.category) e.category = "Chọn danh mục";
  // Người bán phải tự xem lại nội dung AI gợi ý trước khi đăng (không tick sẵn).
  if (!f.confirmed) e.confirmed = "Bạn cần xác nhận đã xem lại nội dung trước khi đăng";
  return e;
}

/** Bản nháp của wizard: lưu lên máy chủ (PUT /drafts) và, khi mất mạng, lưu cục bộ để không mất công. */
export interface WizardState {
  step: number;
  manual: boolean;
  title: string;
  desc: string;
  tags: string;
  price: number;
  category: string;
  cond: Condition;
  location: string;
  keys: string[];
  jobId: string | null;
  draftId: string | null;
}

export function emptyWizard(): WizardState {
  return { step: 0, manual: false, title: "", desc: "", tags: "", price: 0, category: "khac", cond: "Tốt", location: "", keys: [], jobId: null, draftId: null };
}

/** Đọc lại JSON cục bộ; dữ liệu hỏng hoặc sai kiểu thì trả null thay vì làm app lỗi. */
export function parseWizard(raw: string | null): WizardState | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as Partial<WizardState>;
    if (typeof o !== "object" || o === null || typeof o.title !== "string") return null;
    const d = emptyWizard();
    return {
      ...d,
      ...o,
      step: Math.min(Math.max(Number(o.step) || 0, 0), 3),
      price: Number(o.price) || 0,
      cond: (CONDITIONS as readonly string[]).includes(String(o.cond)) ? (o.cond as Condition) : "Tốt",
      keys: Array.isArray(o.keys) ? o.keys.filter((k): k is string => typeof k === "string") : [],
    };
  } catch {
    return null;
  }
}

/** Bản nháp lưu trên máy chủ (cùng định dạng `form` với web) thành trạng thái wizard. */
export function draftToWizard(d: { id?: string; job_id?: string; image_keys?: string[]; form?: unknown }): WizardState {
  const f = (d.form && typeof d.form === "object" ? d.form : {}) as Record<string, unknown>;
  const base = parseWizard(JSON.stringify({ ...f, title: String(f.title ?? ""), keys: d.image_keys ?? [] })) ?? emptyWizard();
  return {
    ...base,
    desc: String(f.desc ?? ""),
    tags: String(f.tags ?? ""),
    location: String(f.location ?? ""),
    category: String(f.category ?? "khac"),
    manual: Boolean(f.manual),
    step: Math.min(Math.max(Number(f.step ?? 2) || 2, 2), 3),
    jobId: d.job_id ?? null,
    draftId: d.id ?? null,
  };
}

/** Đổi đường dẫn trong thông báo (do backend tạo cho web) sang route của app. */
export function linkToRoute(link: string | undefined): string | null {
  if (!link) return null;
  const path = link.split("?")[0];
  let m = /^\/listing\/([\w-]+)$/.exec(path);
  if (m) return `/listing/${m[1]}`;
  m = /^\/orders\/([\w-]+)$/.exec(path);
  if (m) return `/orders/${m[1]}`;
  m = /^\/messages\/([\w-]+)$/.exec(path);
  if (m) return `/chat/${m[1]}`;
  m = /^\/profile\/([\w-]+)$/.exec(path);
  if (m) return `/seller/${m[1]}`;
  if (path === "/sell") return "/sell/new";
  if (path === "/my/listings") return "/sell"; // tin bị Admin gỡ: mở tab Bán hàng, nơi có danh sách tin của tôi
  return null;
}
