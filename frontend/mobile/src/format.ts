/** Định dạng hiển thị theo DESIGN-SYSTEM: giá `1.450.000 ₫`, thời gian tiếng Việt. Cùng quy tắc với frontend/landing/src/lib/format.ts. */

/** 1450000 -> "1.450.000 ₫". Tự ghép dấu chấm (Hermes trên một số máy Android không có đủ dữ liệu vi-VN của Intl). */
export function vnd(n: number): string {
  const s = String(Math.round(Math.abs(n)));
  return (n < 0 ? "-" : "") + s.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " ₫";
}

/** Chuỗi số có dấu chấm ngăn nghìn cho ô nhập giá; 0 thì để trống. */
export const fmtNum = (n: number): string => (n ? vnd(n).replace(" ₫", "") : "");

/** Đọc lại số từ ô nhập giá ("1.450.000" -> 1450000); ký tự không phải số bị bỏ. */
export const parseNum = (s: string): number => Number(s.replace(/\D/g, "")) || 0;

/** "2 giờ trước", "Hôm qua"... từ chuỗi ISO. `now` để test. */
export function timeAgo(iso?: string, now: number = Date.now()): string {
  if (!iso) return "";
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  if (s < 60) return "Vừa xong";
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`;
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`;
  const d = Math.floor(s / 86400);
  if (d === 1) return "Hôm qua";
  if (d < 30) return `${d} ngày trước`;
  return dateOnly(iso);
}

const p2 = (n: number) => String(n).padStart(2, "0");

export function dateOnly(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** "09:15 · 08/11/2026" */
export function dateTime(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  return `${p2(d.getHours())}:${p2(d.getMinutes())} · ${dateOnly(iso)}`;
}

/** Số điện thoại Việt Nam: 0xxxxxxxxx hoặc +84xxxxxxxxx */
export const isPhone = (s: string): boolean => /^(0|\+84)\d{9,10}$/.test(s.replace(/\s/g, ""));

export const ORDER_STATUS: Record<string, string> = { paid: "Đã thanh toán", shipping: "Đang giao", delivered: "Đã nhận hàng" };
export const LISTING_STATUS: Record<string, string> = {
  draft: "Nháp", active: "Đang bán", sold: "Đã bán", hidden: "Đã ẩn", removed: "Đã bị gỡ", pending_review: "Chờ duyệt", rejected: "Bị từ chối",
};
