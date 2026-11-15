export type Tone = 'success' | 'danger' | 'warning' | 'info' | 'neutral';

/** 1450000 -> "1.450.000 ₫" */
export const vnd = (n: number) => new Intl.NumberFormat('vi-VN').format(n) + ' ₫';

/** "09:15 · 08/11/2026" */
export function dateTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())} · ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export const dateOnly = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('vi-VN') : '');

/** Bỏ dấu, chữ thường: so khớp tìm kiếm không dấu */
export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').toLowerCase();

export const ROLE_LABEL: Record<string, string> = { admin: 'Quản trị viên', seller: 'Người bán', buyer: 'Người mua' };
export const USER_STATUS: Record<string, [string, Tone]> = { active: ['Hoạt động', 'success'], locked: ['Đã khóa', 'danger'], pending: ['Chờ xác minh', 'warning'], deleted: ['Đã xóa', 'neutral'] };
export const LISTING_STATUS: Record<string, [string, Tone]> = {
  active: ['Đang bán', 'success'],
  sold: ['Đã bán', 'info'],
  hidden: ['Người bán ẩn', 'neutral'],
  removed: ['Đã gỡ', 'danger'],
  draft: ['Nháp', 'neutral'],
};
export const REPORT_STATUS: Record<string, [string, Tone]> = { new: ['Mới', 'danger'], progress: ['Đang xử lý', 'info'], done: ['Đã xử lý', 'neutral'] };
export const ORDER_STATUS: Record<string, [string, Tone]> = { paid: ['Đã thanh toán', 'info'], shipping: ['Đang giao', 'warning'], delivered: ['Hoàn tất', 'success'] };
export const REPORT_ACTION: Record<string, string> = { remove: 'Gỡ tin', warn: 'Cảnh cáo', lock: 'Khóa tài khoản', ignore: 'Bỏ qua' };

/** Tên hành động trong nhật ký quản trị */
export const AUDIT_LABEL: Record<string, string> = {
  'user.locked': 'Khóa tài khoản',
  'user.active': 'Mở khóa tài khoản',
  'listing.removed': 'Gỡ tin (Admin)',
  'listing.restored': 'Khôi phục tin',
  'listing.edited': 'Người bán sửa tin',
  'listing.withdrawn': 'Người bán gỡ tin',
  'listing.hidden': 'Người bán ẩn tin',
  'listing.unhidden': 'Người bán hiện lại tin',
  'listing.ai_job': 'Dùng gợi ý AI cho tin',
  'report.remove': 'Xử lý báo cáo: gỡ tin',
  'report.warn': 'Xử lý báo cáo: cảnh cáo',
  'report.lock': 'Xử lý báo cáo: khóa tài khoản',
  'report.ignore': 'Xử lý báo cáo: bỏ qua',
  'review.hidden': 'Ẩn đánh giá',
  'review.unhidden': 'Hiện lại đánh giá',
  'category.create': 'Thêm danh mục',
  'category.update': 'Sửa danh mục',
  'category.delete': 'Xóa danh mục',
  'ai_quota.set': 'Đổi hạn mức AI',
  'ai_quota.clear': 'Xóa hạn mức AI riêng',
};
