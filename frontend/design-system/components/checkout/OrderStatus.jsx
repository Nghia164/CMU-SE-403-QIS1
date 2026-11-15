import React from 'react';
import { Icon } from '../core/Icon.jsx';
import { Badge } from '../core/Badge.jsx';
// Đơn chỉ có ba trạng thái (docs/adr/0004): đơn sinh ra ở "paid" ngay khi bấm Thanh toán,
// người bán chuyển "shipping", người mua bấm "Đã nhận hàng" để "delivered". Không có chờ thanh toán, hủy, hoàn tiền.
export const ORDER_STEPS = [
  { key: 'paid', label: 'Đã thanh toán', icon: 'wallet' },
  { key: 'shipping', label: 'Đang giao hàng', icon: 'truck' },
  { key: 'delivered', label: 'Đã nhận hàng', icon: 'package-check' },
];
export const ORDER_BADGE = {
  paid: ['Đã thanh toán', 'info'], shipping: ['Đang giao', 'primary'], delivered: ['Hoàn tất', 'success'],
};
export function OrderStatus({ status = 'paid', variant = 'timeline', events = {} }) {
  if (variant === 'badge') { const [l, t] = ORDER_BADGE[status] || [status, 'neutral']; return <Badge tone={t}>{l}</Badge>; }
  const idx = Math.max(0, ORDER_STEPS.findIndex(s => s.key === status));
  return (
    <ol className="masm-otl" aria-label="Trạng thái đơn hàng">
      {ORDER_STEPS.map((s, i) => {
        const state = i < idx || (i === idx && status === 'delivered') ? 'done' : i === idx ? 'current' : 'upcoming';
        return (
          <li key={s.key} data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
            <span className="masm-otl-dot"><Icon name={state === 'done' ? 'check' : s.icon} size={16} /></span>
            <span><div className="masm-otl-t">{s.label}</div>{events[s.key] && <div className="masm-otl-s">{events[s.key]}</div>}</span>
          </li>
        );
      })}
    </ol>
  );
}
