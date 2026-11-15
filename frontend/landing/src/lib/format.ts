/** 1450000 -> "1.450.000 ₫" */
export const vnd = (n: number) => new Intl.NumberFormat('vi-VN').format(n) + ' ₫';

/** Chuỗi số có dấu chấm ngăn nghìn dùng cho ô nhập giá */
export const fmtNum = (n: number) => (n ? new Intl.NumberFormat('vi-VN').format(n) : '');

/** "2 giờ trước", "Hôm qua"... từ chuỗi ISO */
export function timeAgo(iso?: string): string {
  if (!iso) return '';
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'Vừa xong';
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`;
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`;
  const d = Math.floor(s / 86400);
  if (d === 1) return 'Hôm qua';
  if (d < 30) return `${d} ngày trước`;
  return new Date(iso).toLocaleDateString('vi-VN');
}

/** "09:15 · 08/11/2026" */
export function dateTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())} · ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** Số điện thoại Việt Nam: 0xxxxxxxxx hoặc +84xxxxxxxxx */
export const isPhone = (s: string) => /^(0|\+84)\d{9,10}$/.test(s.replace(/\s/g, ''));
