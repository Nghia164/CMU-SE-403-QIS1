import React from 'react';
import { Icon } from '../core/Icon.jsx';
// Thanh toán là giả lập (docs/adr/0004). Danh sách phương thức ứng với các PaymentProvider của Backend:
// hiện chỉ có "demo"; thêm cổng thật sau này chỉ cần thêm phần tử (QA-M2).
export const PAYMENT_METHODS = [
  { value: 'demo', name: 'Thanh toán giả lập', desc: 'Bấm Thanh toán là đơn chuyển sang Đã thanh toán. Không trừ tiền, không cần nhập thẻ.', icon: 'wallet' },
];
export function PaymentMethodPicker({ value, onChange, methods = PAYMENT_METHODS, name = 'payment', legend = 'Phương thức thanh toán' }) {
  const single = methods.length === 1;
  const tile = m => (
    <>
      <span className="masm-pay-logo" aria-hidden="true"><Icon name={m.icon || 'wallet'} size={22} /></span>
      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ font: 'var(--type-title)', color: 'var(--text-strong)' }}>{m.name}</span>
        {m.desc && <span style={{ font: '400 13px/1.4 var(--font-sans)', color: 'var(--text-muted)' }}>{m.desc}</span>}
      </span>
    </>
  );
  return (
    <fieldset style={{ border: 0, margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
      <legend style={{ font: 'var(--type-label)', color: 'var(--text-strong)', marginBottom: 8, padding: 0 }}>{legend}</legend>
      {single ? (
        <div className="masm-pay masm-pay--static">{tile(methods[0])}<Icon name="check" size={20} style={{ color: 'var(--primary)', flex: 'none' }} /></div>
      ) : methods.map(m => (
        <label key={m.value} className="masm-pay">
          <input type="radio" className="masm-sr" name={name} value={m.value} checked={value === m.value} disabled={m.disabled} onChange={() => onChange && onChange(m.value)} />
          {tile(m)}
          <span aria-hidden="true" style={{ width: 22, height: 22, borderRadius: '50%', flex: 'none', border: value === m.value ? '7px solid var(--primary)' : '1.5px solid var(--border-strong)', background: 'var(--surface-card)' }} />
        </label>
      ))}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, font: '400 12px/1.4 var(--font-sans)', color: 'var(--text-muted)', marginTop: 4 }}><Icon name="info" size={14} style={{ color: 'var(--info)' }} />Đây là đồ án demo: không có giao dịch tiền thật, không hoàn tiền, không hủy đơn.</div>
    </fieldset>
  );
}
