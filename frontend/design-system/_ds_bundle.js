/* @ds-bundle: {"format":4,"namespace":"MASMDesignSystem_18ce8c","components":[{"name":"DataTable","sourcePath":"components/admin/DataTable.jsx"},{"name":"StatCard","sourcePath":"components/admin/StatCard.jsx"},{"name":"AiBadge","sourcePath":"components/ai/AiBadge.jsx"},{"name":"AiPriceRange","sourcePath":"components/ai/AiPriceRange.jsx"},{"name":"AiProgress","sourcePath":"components/ai/AiProgress.jsx"},{"name":"AiSuggestion","sourcePath":"components/ai/AiSuggestion.jsx"},{"name":"ConfidenceBar","sourcePath":"components/ai/ConfidenceBar.jsx"},{"name":"ORDER_STEPS","sourcePath":"components/checkout/OrderStatus.jsx"},{"name":"ORDER_BADGE","sourcePath":"components/checkout/OrderStatus.jsx"},{"name":"OrderStatus","sourcePath":"components/checkout/OrderStatus.jsx"},{"name":"PAYMENT_METHODS","sourcePath":"components/checkout/PaymentMethodPicker.jsx"},{"name":"PaymentMethodPicker","sourcePath":"components/checkout/PaymentMethodPicker.jsx"},{"name":"Badge","sourcePath":"components/core/Badge.jsx"},{"name":"Button","sourcePath":"components/core/Button.jsx"},{"name":"Card","sourcePath":"components/core/Card.jsx"},{"name":"Icon","sourcePath":"components/core/Icon.jsx"},{"name":"IconButton","sourcePath":"components/core/IconButton.jsx"},{"name":"Dialog","sourcePath":"components/feedback/Dialog.jsx"},{"name":"Spinner","sourcePath":"components/feedback/Spinner.jsx"},{"name":"Toast","sourcePath":"components/feedback/Toast.jsx"},{"name":"Tooltip","sourcePath":"components/feedback/Tooltip.jsx"},{"name":"Checkbox","sourcePath":"components/forms/Checkbox.jsx"},{"name":"Input","sourcePath":"components/forms/Input.jsx"},{"name":"Radio","sourcePath":"components/forms/Radio.jsx"},{"name":"Select","sourcePath":"components/forms/Select.jsx"},{"name":"Switch","sourcePath":"components/forms/Switch.jsx"},{"name":"SELL_STEPS","sourcePath":"components/listing/ListingWizard.jsx"},{"name":"ListingWizard","sourcePath":"components/listing/ListingWizard.jsx"},{"name":"PhotoUploader","sourcePath":"components/listing/PhotoUploader.jsx"},{"name":"PublishConfirm","sourcePath":"components/listing/PublishConfirm.jsx"},{"name":"ListingCard","sourcePath":"components/marketplace/ListingCard.jsx"},{"name":"Price","sourcePath":"components/marketplace/Price.jsx"},{"name":"Stepper","sourcePath":"components/navigation/Stepper.jsx"},{"name":"Tabs","sourcePath":"components/navigation/Tabs.jsx"}],"sourceHashes":{"components/admin/DataTable.jsx":"b8db8a3463a4","components/admin/StatCard.jsx":"25665c5d3d27","components/ai/AiBadge.jsx":"0aa65a98929f","components/ai/AiPriceRange.jsx":"9ba0272f5a31","components/ai/AiProgress.jsx":"1b2bb5a554d0","components/ai/AiSuggestion.jsx":"f54c8129934b","components/ai/ConfidenceBar.jsx":"b0abf027b793","components/checkout/OrderStatus.jsx":"361743dedee2","components/checkout/PaymentMethodPicker.jsx":"4b0cbb83ce44","components/core/Badge.jsx":"2fdbaac55210","components/core/Button.jsx":"5197097454e3","components/core/Card.jsx":"c0843b77f5fd","components/core/Icon.jsx":"afed3d229d66","components/core/IconButton.jsx":"e3498bde1bc6","components/feedback/Dialog.jsx":"187a400d00e2","components/feedback/Spinner.jsx":"895a42911543","components/feedback/Toast.jsx":"8ee4ee0cc038","components/feedback/Tooltip.jsx":"bf52b5bf37f4","components/forms/Checkbox.jsx":"0f85363fea8a","components/forms/Input.jsx":"ccdba4b9468e","components/forms/Radio.jsx":"7e2c51fc2042","components/forms/Select.jsx":"faa5c0a9c2a8","components/forms/Switch.jsx":"fcea909604e1","components/listing/ListingWizard.jsx":"8627e96477b3","components/listing/PhotoUploader.jsx":"832b0c48820a","components/listing/PublishConfirm.jsx":"74ad82b0b3d6","components/marketplace/ListingCard.jsx":"a275c1e57851","components/marketplace/Price.jsx":"193ba55b78ba","components/navigation/Stepper.jsx":"c7c6acbb7ced","components/navigation/Tabs.jsx":"bbcea8267c68","ui_kits/admin/screens.jsx":"6b88c568d86e","ui_kits/mobile/data.jsx":"1f50b331a492","ui_kits/mobile/doc-page.js":"f52ae9c02fca","ui_kits/mobile/ios-frame.jsx":"24642b887be3","ui_kits/mobile/screens.jsx":"a82e89c5f724","ui_kits/mobile/sell-flow.jsx":"45c1e0cf619c","ui_kits/web/chrome.jsx":"f5f33abc169a","ui_kits/web/pages.jsx":"f0841ad45068"},"inlinedExternals":[],"unexposedExports":[{"name":"confidenceLevel","sourcePath":"components/ai/ConfidenceBar.jsx"},{"name":"formatVND","sourcePath":"components/marketplace/Price.jsx"}]} */

(() => {

const __ds_ns = (window.MASMDesignSystem_18ce8c = window.MASMDesignSystem_18ce8c || {});

const __ds_scope = {};

(__ds_ns.__errors = __ds_ns.__errors || []);

// components/ai/ConfidenceBar.jsx
try { (() => {
const confidenceLevel = v => v >= 75 ? 'Cao' : v >= 50 ? 'Trung bình' : 'Thấp';
function ConfidenceBar({
  value = 0,
  label = 'Độ tin cậy',
  note
}) {
  const v = Math.max(0, Math.min(100, value));
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      gap: 8,
      font: 'var(--type-body-sm)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--text-muted)'
    }
  }, label), /*#__PURE__*/React.createElement("span", {
    className: "masm-num",
    style: {
      fontWeight: 600,
      color: 'var(--ai-text)'
    }
  }, v, "% \xB7 ", confidenceLevel(v))), /*#__PURE__*/React.createElement("div", {
    className: "masm-meter",
    role: "meter",
    "aria-label": label,
    "aria-valuemin": 0,
    "aria-valuemax": 100,
    "aria-valuenow": v,
    "aria-valuetext": v + '%, ' + confidenceLevel(v)
  }, /*#__PURE__*/React.createElement("i", {
    style: {
      width: v + '%'
    }
  })), note && /*#__PURE__*/React.createElement("div", {
    style: {
      font: '400 12px/1.4 var(--font-sans)',
      color: 'var(--text-muted)'
    }
  }, note));
}
Object.assign(__ds_scope, { confidenceLevel, ConfidenceBar });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/ai/ConfidenceBar.jsx", error: String((e && e.message) || e) }); }

// components/core/Card.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const cx = (...a) => a.filter(Boolean).join(' ');
function Card({
  padding = 16,
  interactive,
  flat,
  as: Tag = 'div',
  className,
  style,
  children,
  ...rest
}) {
  return /*#__PURE__*/React.createElement(Tag, _extends({
    className: cx('masm-card', interactive && 'masm-card--interactive', flat && 'masm-card--flat', className),
    style: {
      padding,
      ...style
    }
  }, rest), children);
}
Object.assign(__ds_scope, { Card });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Card.jsx", error: String((e && e.message) || e) }); }

// components/core/Icon.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const BASE = 'https://unpkg.com/lucide-static@0.460.0/icons/';
/** Lucide icon rendered via CSS mask so it inherits currentColor. */
function Icon({
  name,
  size = 20,
  label,
  className,
  style,
  ...rest
}) {
  const a11y = label ? {
    role: 'img',
    'aria-label': label
  } : {
    'aria-hidden': true
  };
  return /*#__PURE__*/React.createElement("span", _extends({
    className: 'masm-icon' + (className ? ' ' + className : ''),
    style: {
      width: size,
      height: size,
      '--masm-icon': `url(${BASE}${name}.svg)`,
      ...style
    }
  }, a11y, rest));
}
Object.assign(__ds_scope, { Icon });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Icon.jsx", error: String((e && e.message) || e) }); }

// components/admin/StatCard.jsx
try { (() => {
function StatCard({
  label,
  value,
  delta,
  deltaTone = 'success',
  icon,
  hint
}) {
  const col = deltaTone === 'danger' ? 'var(--danger-text)' : deltaTone === 'neutral' ? 'var(--text-muted)' : 'var(--success-text)';
  return /*#__PURE__*/React.createElement("div", {
    className: "masm-card",
    style: {
      padding: 16,
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      font: '500 13px/1.3 var(--font-sans)',
      color: 'var(--text-muted)'
    }
  }, icon && /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: icon,
    size: 16
  }), label), /*#__PURE__*/React.createElement("div", {
    className: "masm-num",
    style: {
      font: 'var(--type-h2)',
      color: 'var(--text-strong)'
    }
  }, value), (delta || hint) && /*#__PURE__*/React.createElement("div", {
    style: {
      font: '400 12px/1.3 var(--font-sans)',
      color: 'var(--text-muted)'
    }
  }, delta && /*#__PURE__*/React.createElement("span", {
    className: "masm-num",
    style: {
      color: col,
      fontWeight: 600
    }
  }, delta), " ", hint));
}
Object.assign(__ds_scope, { StatCard });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/admin/StatCard.jsx", error: String((e && e.message) || e) }); }

// components/ai/AiProgress.jsx
try { (() => {
function AiProgress({
  title = 'AI đang phân tích ảnh của bạn',
  steps = [],
  progress,
  onCancel
}) {
  const pct = progress != null ? progress : Math.round(steps.filter(s => s.status === 'done').length / Math.max(1, steps.length) * 100);
  return /*#__PURE__*/React.createElement("section", {
    className: "masm-ai",
    "aria-label": title
  }, /*#__PURE__*/React.createElement("div", {
    className: "masm-ai-head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "masm-ai-kicker"
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "sparkles",
    size: 16
  }), title), /*#__PURE__*/React.createElement("span", {
    className: "masm-num",
    style: {
      marginLeft: 'auto',
      font: '700 14px/1 var(--font-sans)',
      color: 'var(--ai-text)'
    }
  }, pct, "%")), /*#__PURE__*/React.createElement("div", {
    className: "masm-meter",
    role: "progressbar",
    "aria-label": title,
    "aria-valuemin": 0,
    "aria-valuemax": 100,
    "aria-valuenow": pct
  }, /*#__PURE__*/React.createElement("i", {
    style: {
      width: pct + '%'
    }
  })), /*#__PURE__*/React.createElement("ol", {
    "aria-live": "polite",
    style: {
      listStyle: 'none',
      margin: 0,
      padding: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, steps.map((s, i) => /*#__PURE__*/React.createElement("li", {
    key: i,
    style: {
      display: 'flex',
      alignItems: 'flex-start',
      gap: 10,
      font: 'var(--type-body-sm)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 20,
      height: 20,
      flex: 'none',
      display: 'grid',
      placeItems: 'center',
      color: s.status === 'done' ? 'var(--primary)' : 'var(--ai-icon)'
    }
  }, s.status === 'done' ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "circle-check",
    size: 20
  }) : s.status === 'running' ? /*#__PURE__*/React.createElement("span", {
    className: "masm-spinner",
    style: {
      width: 16,
      height: 16
    }
  }) : s.status === 'error' ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "circle-alert",
    size: 20,
    style: {
      color: 'var(--danger)'
    }
  }) : /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "circle",
    size: 18,
    style: {
      color: 'var(--ai-border)'
    }
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 2,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: s.status === 'running' ? 600 : 500,
      color: s.status === 'pending' ? 'var(--text-subtle)' : 'var(--text-strong)'
    }
  }, s.label), s.detail && /*#__PURE__*/React.createElement("span", {
    style: {
      font: '400 12px/1.4 var(--font-sans)',
      color: 'var(--text-muted)'
    }
  }, s.detail))))), onCancel && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "masm-btn masm-v-quiet masm-btn--sm",
    style: {
      alignSelf: 'flex-start',
      color: 'var(--ai-text)'
    },
    onClick: onCancel
  }, "Hu\u1EF7 v\xE0 nh\u1EADp th\u1EE7 c\xF4ng"));
}
Object.assign(__ds_scope, { AiProgress });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/ai/AiProgress.jsx", error: String((e && e.message) || e) }); }

// components/checkout/PaymentMethodPicker.jsx
try { (() => {
// Thanh toán là giả lập (docs/adr/0004). Danh sách phương thức ứng với các PaymentProvider của Backend:
// hiện chỉ có "demo"; thêm cổng thật sau này chỉ cần thêm phần tử (QA-M2).
const PAYMENT_METHODS = [{
  value: 'demo',
  name: 'Thanh toán giả lập',
  desc: 'Bấm Thanh toán là đơn chuyển sang Đã thanh toán. Không trừ tiền, không cần nhập thẻ.',
  icon: 'wallet'
}];
function PaymentMethodPicker({
  value,
  onChange,
  methods = PAYMENT_METHODS,
  name = 'payment',
  legend = 'Phương thức thanh toán'
}) {
  const single = methods.length === 1;
  const tile = m => /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
    className: "masm-pay-logo",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: m.icon || 'wallet',
    size: 22
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 2
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-title)',
      color: 'var(--text-strong)'
    }
  }, m.name), m.desc && /*#__PURE__*/React.createElement("span", {
    style: {
      font: '400 13px/1.4 var(--font-sans)',
      color: 'var(--text-muted)'
    }
  }, m.desc)));
  return /*#__PURE__*/React.createElement("fieldset", {
    style: {
      border: 0,
      margin: 0,
      padding: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("legend", {
    style: {
      font: 'var(--type-label)',
      color: 'var(--text-strong)',
      marginBottom: 8,
      padding: 0
    }
  }, legend), single ? /*#__PURE__*/React.createElement("div", {
    className: "masm-pay masm-pay--static"
  }, tile(methods[0]), /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "check",
    size: 20,
    style: {
      color: 'var(--primary)',
      flex: 'none'
    }
  })) : methods.map(m => /*#__PURE__*/React.createElement("label", {
    key: m.value,
    className: "masm-pay"
  }, /*#__PURE__*/React.createElement("input", {
    type: "radio",
    className: "masm-sr",
    name: name,
    value: m.value,
    checked: value === m.value,
    disabled: m.disabled,
    onChange: () => onChange && onChange(m.value)
  }), tile(m), /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      width: 22,
      height: 22,
      borderRadius: '50%',
      flex: 'none',
      border: value === m.value ? '7px solid var(--primary)' : '1.5px solid var(--border-strong)',
      background: 'var(--surface-card)'
    }
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      font: '400 12px/1.4 var(--font-sans)',
      color: 'var(--text-muted)',
      marginTop: 4
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "info",
    size: 14,
    style: {
      color: 'var(--info)'
    }
  }), "\u0110\xE2y l\xE0 \u0111\u1ED3 \xE1n demo: kh\xF4ng c\xF3 giao d\u1ECBch ti\u1EC1n th\u1EADt, kh\xF4ng ho\xE0n ti\u1EC1n, kh\xF4ng h\u1EE7y \u0111\u01A1n."));
}
Object.assign(__ds_scope, { PAYMENT_METHODS, PaymentMethodPicker });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/checkout/PaymentMethodPicker.jsx", error: String((e && e.message) || e) }); }

// components/core/Badge.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const cx = (...a) => a.filter(Boolean).join(' ');
function Badge({
  tone = 'neutral',
  size = 'md',
  icon,
  children,
  className,
  ...rest
}) {
  return /*#__PURE__*/React.createElement("span", _extends({
    className: cx('masm-badge', 'masm-tone-' + tone, size === 'sm' && 'masm-badge--sm', className)
  }, rest), icon && /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: icon,
    size: size === 'sm' ? 12 : 14
  }), children);
}
Object.assign(__ds_scope, { Badge });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Badge.jsx", error: String((e && e.message) || e) }); }

// components/ai/AiBadge.jsx
try { (() => {
function AiBadge({
  children = 'AI gợi ý',
  size = 'md'
}) {
  return /*#__PURE__*/React.createElement(__ds_scope.Badge, {
    tone: "ai",
    icon: "sparkles",
    size: size
  }, children);
}
Object.assign(__ds_scope, { AiBadge });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/ai/AiBadge.jsx", error: String((e && e.message) || e) }); }

// components/checkout/OrderStatus.jsx
try { (() => {
// Đơn chỉ có ba trạng thái (docs/adr/0004): đơn sinh ra ở "paid" ngay khi bấm Thanh toán,
// người bán chuyển "shipping", người mua bấm "Đã nhận hàng" để "delivered". Không có chờ thanh toán, hủy, hoàn tiền.
const ORDER_STEPS = [{
  key: 'paid',
  label: 'Đã thanh toán',
  icon: 'wallet'
}, {
  key: 'shipping',
  label: 'Đang giao hàng',
  icon: 'truck'
}, {
  key: 'delivered',
  label: 'Đã nhận hàng',
  icon: 'package-check'
}];
const ORDER_BADGE = {
  paid: ['Đã thanh toán', 'info'],
  shipping: ['Đang giao', 'primary'],
  delivered: ['Hoàn tất', 'success']
};
function OrderStatus({
  status = 'paid',
  variant = 'timeline',
  events = {}
}) {
  if (variant === 'badge') {
    const [l, t] = ORDER_BADGE[status] || [status, 'neutral'];
    return /*#__PURE__*/React.createElement(__ds_scope.Badge, {
      tone: t
    }, l);
  }
  const idx = Math.max(0, ORDER_STEPS.findIndex(s => s.key === status));
  return /*#__PURE__*/React.createElement("ol", {
    className: "masm-otl",
    "aria-label": "Tr\u1EA1ng th\xE1i \u0111\u01A1n h\xE0ng"
  }, ORDER_STEPS.map((s, i) => {
    const state = i < idx || i === idx && status === 'delivered' ? 'done' : i === idx ? 'current' : 'upcoming';
    return /*#__PURE__*/React.createElement("li", {
      key: s.key,
      "data-state": state,
      "aria-current": state === 'current' ? 'step' : undefined
    }, /*#__PURE__*/React.createElement("span", {
      className: "masm-otl-dot"
    }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
      name: state === 'done' ? 'check' : s.icon,
      size: 16
    })), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("div", {
      className: "masm-otl-t"
    }, s.label), events[s.key] && /*#__PURE__*/React.createElement("div", {
      className: "masm-otl-s"
    }, events[s.key])));
  }));
}
Object.assign(__ds_scope, { ORDER_STEPS, ORDER_BADGE, OrderStatus });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/checkout/OrderStatus.jsx", error: String((e && e.message) || e) }); }

// components/core/Button.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const cx = (...a) => a.filter(Boolean).join(' ');
function Button({
  variant = 'primary',
  size = 'md',
  block,
  icon,
  iconRight,
  loading,
  disabled,
  children,
  className,
  as,
  type = 'button',
  ...rest
}) {
  const Tag = as || (rest.href ? 'a' : 'button');
  const isz = size === 'lg' ? 20 : 18;
  return /*#__PURE__*/React.createElement(Tag, _extends({
    type: Tag === 'button' ? type : undefined,
    disabled: Tag === 'button' ? disabled || loading : undefined,
    "aria-busy": loading || undefined,
    className: cx('masm-btn', 'masm-v-' + variant, size !== 'md' && 'masm-btn--' + size, block && 'masm-btn--block', className)
  }, rest), loading ? /*#__PURE__*/React.createElement("span", {
    className: "masm-spinner",
    style: {
      width: 16,
      height: 16
    },
    "aria-hidden": "true"
  }) : icon && /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: icon,
    size: isz
  }), children, iconRight && !loading && /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: iconRight,
    size: isz
  }));
}
Object.assign(__ds_scope, { Button });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/Button.jsx", error: String((e && e.message) || e) }); }

// components/ai/AiSuggestion.jsx
try { (() => {
function AiSuggestion({
  label,
  children,
  onEdit,
  onRegenerate,
  regenerating,
  editLabel = 'Sửa',
  regenerateLabel = 'Tạo lại',
  footer
}) {
  return /*#__PURE__*/React.createElement("section", {
    className: "masm-ai",
    "aria-busy": regenerating || undefined
  }, /*#__PURE__*/React.createElement("div", {
    className: "masm-ai-head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "masm-ai-kicker"
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "sparkles",
    size: 16
  }), "AI g\u1EE3i \xFD", label && /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--text-muted)',
      fontWeight: 600
    }
  }, "\xB7 ", label)), /*#__PURE__*/React.createElement("span", {
    className: "masm-ai-actions"
  }, onEdit && /*#__PURE__*/React.createElement(__ds_scope.Button, {
    variant: "quiet",
    size: "sm",
    icon: "pencil",
    onClick: onEdit
  }, editLabel), onRegenerate && /*#__PURE__*/React.createElement(__ds_scope.Button, {
    variant: "quiet",
    size: "sm",
    icon: "refresh-cw",
    onClick: onRegenerate,
    loading: regenerating
  }, regenerateLabel))), regenerating ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "masm-shimmer",
    style: {
      height: 14,
      width: '90%'
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "masm-shimmer",
    style: {
      height: 14,
      width: '70%'
    }
  })) : /*#__PURE__*/React.createElement("div", {
    style: {
      color: 'var(--text-strong)'
    }
  }, children), footer);
}
Object.assign(__ds_scope, { AiSuggestion });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/ai/AiSuggestion.jsx", error: String((e && e.message) || e) }); }

// components/core/IconButton.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const cx = (...a) => a.filter(Boolean).join(' ');
function IconButton({
  icon,
  label,
  variant = 'quiet',
  size = 'md',
  round,
  float,
  pressed,
  className,
  type = 'button',
  ...rest
}) {
  return /*#__PURE__*/React.createElement("button", _extends({
    type: type,
    "aria-label": label,
    title: label,
    "aria-pressed": pressed,
    className: cx('masm-iconbtn', !float && 'masm-v-' + variant, size === 'sm' && 'masm-iconbtn--sm', (round || float) && 'masm-iconbtn--round', float && 'masm-iconbtn--float', className)
  }, rest), /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: icon,
    size: size === 'sm' ? 18 : 20
  }));
}
Object.assign(__ds_scope, { IconButton });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/core/IconButton.jsx", error: String((e && e.message) || e) }); }

// components/feedback/Dialog.jsx
try { (() => {
function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  width = 480
}) {
  const ref = React.useRef(null);
  const tid = React.useId();
  React.useEffect(() => {
    if (!open) return;
    const prev = document.activeElement;
    const el = ref.current;
    el && el.focus();
    const onKey = e => {
      if (e.key === 'Escape') onClose && onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev && prev.focus && prev.focus();
    };
  }, [open]);
  if (!open) return null;
  return /*#__PURE__*/React.createElement("div", {
    className: "masm-overlay",
    onMouseDown: e => {
      if (e.target === e.currentTarget) onClose && onClose();
    }
  }, /*#__PURE__*/React.createElement("div", {
    ref: ref,
    tabIndex: -1,
    role: "dialog",
    "aria-modal": "true",
    "aria-labelledby": tid,
    className: "masm-dialog",
    style: {
      maxWidth: width,
      outline: 'none'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("h2", {
    id: tid,
    className: "masm-dialog-title",
    style: {
      flex: 1
    }
  }, title), onClose && /*#__PURE__*/React.createElement(__ds_scope.IconButton, {
    icon: "x",
    label: "\u0110\xF3ng",
    size: "sm",
    onClick: onClose
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      font: 'var(--type-body-sm)'
    }
  }, children), footer && /*#__PURE__*/React.createElement("div", {
    className: "masm-dialog-foot"
  }, footer)));
}
Object.assign(__ds_scope, { Dialog });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/Dialog.jsx", error: String((e && e.message) || e) }); }

// components/feedback/Spinner.jsx
try { (() => {
function Spinner({
  size = 20,
  label = 'Đang tải',
  style
}) {
  return /*#__PURE__*/React.createElement("span", {
    role: "status",
    "aria-label": label,
    className: "masm-spinner",
    style: {
      width: size,
      height: size,
      ...style
    }
  });
}
Object.assign(__ds_scope, { Spinner });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/Spinner.jsx", error: String((e && e.message) || e) }); }

// components/feedback/Toast.jsx
try { (() => {
const TONE_ICON = {
  success: ['circle-check', 'var(--teal-300)'],
  danger: ['circle-x', '#F5A49C'],
  info: ['info', '#A9CBF0'],
  ai: ['sparkles', 'var(--amber-300)']
};
function Toast({
  tone = 'success',
  title,
  message,
  actionLabel,
  onAction,
  onClose,
  style
}) {
  const [ic, col] = TONE_ICON[tone] || TONE_ICON.info;
  return /*#__PURE__*/React.createElement("div", {
    className: "masm-toast",
    role: "status",
    "aria-live": "polite",
    style: style
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: ic,
    size: 20,
    style: {
      color: col,
      marginTop: 1
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, title && /*#__PURE__*/React.createElement("b", null, title), message), actionLabel && /*#__PURE__*/React.createElement("button", {
    className: "masm-btn masm-v-ghost",
    style: {
      background: 'none'
    },
    onClick: onAction
  }, actionLabel), onClose && /*#__PURE__*/React.createElement("button", {
    className: "masm-btn masm-v-ghost",
    "aria-label": "\u0110\xF3ng",
    onClick: onClose,
    style: {
      background: 'none',
      color: 'inherit',
      padding: 4
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "x",
    size: 16
  })));
}
Object.assign(__ds_scope, { Toast });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/Toast.jsx", error: String((e && e.message) || e) }); }

// components/feedback/Tooltip.jsx
try { (() => {
function Tooltip({
  content,
  children
}) {
  const id = React.useId();
  return /*#__PURE__*/React.createElement("span", {
    className: "masm-tip"
  }, React.isValidElement(children) ? React.cloneElement(children, {
    'aria-describedby': id
  }) : children, /*#__PURE__*/React.createElement("span", {
    role: "tooltip",
    id: id,
    className: "masm-tip-bubble"
  }, content));
}
Object.assign(__ds_scope, { Tooltip });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/feedback/Tooltip.jsx", error: String((e && e.message) || e) }); }

// components/forms/Checkbox.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
function Checkbox({
  label,
  description,
  className,
  ...rest
}) {
  return /*#__PURE__*/React.createElement("label", {
    className: 'masm-choice' + (className ? ' ' + className : '')
  }, /*#__PURE__*/React.createElement("input", _extends({
    type: "checkbox",
    className: "masm-check"
  }, rest)), (label || description) && /*#__PURE__*/React.createElement("span", {
    className: "masm-choice-text"
  }, label && /*#__PURE__*/React.createElement("b", null, label), description && /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--text-muted)'
    }
  }, description)));
}
Object.assign(__ds_scope, { Checkbox });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Checkbox.jsx", error: String((e && e.message) || e) }); }

// components/admin/DataTable.jsx
try { (() => {
function DataTable({
  columns = [],
  rows = [],
  rowKey = 'id',
  selectable,
  selected = [],
  onSelectedChange,
  dense,
  caption,
  empty = 'Không có dữ liệu'
}) {
  const key = r => r[rowKey];
  const all = rows.length > 0 && rows.every(r => selected.includes(key(r)));
  const toggle = k => onSelectedChange && onSelectedChange(selected.includes(k) ? selected.filter(x => x !== k) : [...selected, k]);
  return /*#__PURE__*/React.createElement("div", {
    className: "masm-table-wrap"
  }, /*#__PURE__*/React.createElement("table", {
    className: 'masm-table' + (dense ? ' masm-table--dense' : '')
  }, caption && /*#__PURE__*/React.createElement("caption", {
    className: "masm-sr"
  }, caption), /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, selectable && /*#__PURE__*/React.createElement("th", {
    style: {
      width: 44
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Checkbox, {
    "aria-label": "Ch\u1ECDn t\u1EA5t c\u1EA3",
    checked: all,
    onChange: () => onSelectedChange && onSelectedChange(all ? [] : rows.map(key))
  })), columns.map(c => /*#__PURE__*/React.createElement("th", {
    key: c.key,
    style: {
      width: c.width,
      textAlign: c.align || 'left'
    },
    scope: "col"
  }, c.header)))), /*#__PURE__*/React.createElement("tbody", null, rows.length === 0 && /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("td", {
    colSpan: columns.length + (selectable ? 1 : 0),
    style: {
      textAlign: 'center',
      padding: 32,
      color: 'var(--text-muted)'
    }
  }, empty)), rows.map(r => /*#__PURE__*/React.createElement("tr", {
    key: key(r),
    "aria-selected": selectable ? selected.includes(key(r)) : undefined
  }, selectable && /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement(__ds_scope.Checkbox, {
    "aria-label": "Ch\u1ECDn d\xF2ng",
    checked: selected.includes(key(r)),
    onChange: () => toggle(key(r))
  })), columns.map(c => /*#__PURE__*/React.createElement("td", {
    key: c.key,
    style: {
      textAlign: c.align || 'left'
    }
  }, c.render ? c.render(r) : r[c.key])))))));
}
Object.assign(__ds_scope, { DataTable });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/admin/DataTable.jsx", error: String((e && e.message) || e) }); }

// components/forms/Input.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const cx = (...a) => a.filter(Boolean).join(' ');
function Input({
  label,
  hint,
  error,
  icon,
  suffix,
  multiline,
  ai,
  id,
  className,
  required,
  labelExtra,
  ...rest
}) {
  const auto = React.useId();
  const fid = id || auto;
  const desc = error ? fid + '-err' : hint ? fid + '-hint' : undefined;
  const Tag = multiline ? 'textarea' : 'input';
  return /*#__PURE__*/React.createElement("div", {
    className: cx('masm-field', className)
  }, label && /*#__PURE__*/React.createElement("label", {
    className: "masm-label",
    htmlFor: fid
  }, label, required && /*#__PURE__*/React.createElement("span", {
    "aria-hidden": "true",
    style: {
      color: 'var(--danger)'
    }
  }, "*"), labelExtra), /*#__PURE__*/React.createElement("div", {
    className: "masm-control"
  }, icon && !multiline && /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: icon,
    size: 20
  }), /*#__PURE__*/React.createElement(Tag, _extends({
    id: fid,
    required: required,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": desc,
    className: cx('masm-input', icon && !multiline && 'masm-input--lead', suffix && 'masm-input--trail', ai && 'masm-input--ai')
  }, rest)), suffix && /*#__PURE__*/React.createElement("span", {
    className: "masm-trail"
  }, suffix)), error ? /*#__PURE__*/React.createElement("div", {
    className: "masm-error",
    id: fid + '-err'
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "circle-alert",
    size: 14
  }), error) : hint && /*#__PURE__*/React.createElement("div", {
    className: "masm-hint",
    id: fid + '-hint'
  }, hint));
}
Object.assign(__ds_scope, { Input });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Input.jsx", error: String((e && e.message) || e) }); }

// components/forms/Radio.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
function Radio({
  label,
  description,
  className,
  ...rest
}) {
  return /*#__PURE__*/React.createElement("label", {
    className: 'masm-choice' + (className ? ' ' + className : '')
  }, /*#__PURE__*/React.createElement("input", _extends({
    type: "radio",
    className: "masm-radio"
  }, rest)), (label || description) && /*#__PURE__*/React.createElement("span", {
    className: "masm-choice-text"
  }, label && /*#__PURE__*/React.createElement("b", null, label), description && /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--text-muted)'
    }
  }, description)));
}
Object.assign(__ds_scope, { Radio });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Radio.jsx", error: String((e && e.message) || e) }); }

// components/forms/Select.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const cx = (...a) => a.filter(Boolean).join(' ');
function Select({
  label,
  hint,
  error,
  options = [],
  placeholder,
  id,
  className,
  ...rest
}) {
  const auto = React.useId();
  const fid = id || auto;
  return /*#__PURE__*/React.createElement("div", {
    className: cx('masm-field', className)
  }, label && /*#__PURE__*/React.createElement("label", {
    className: "masm-label",
    htmlFor: fid
  }, label), /*#__PURE__*/React.createElement("div", {
    className: "masm-control"
  }, /*#__PURE__*/React.createElement("select", _extends({
    id: fid,
    className: "masm-input",
    "aria-invalid": error ? true : undefined
  }, rest), placeholder && /*#__PURE__*/React.createElement("option", {
    value: "",
    disabled: true
  }, placeholder), options.map(o => typeof o === 'string' ? /*#__PURE__*/React.createElement("option", {
    key: o,
    value: o
  }, o) : /*#__PURE__*/React.createElement("option", {
    key: o.value,
    value: o.value
  }, o.label))), /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "chevron-down",
    size: 18,
    className: "masm-chev"
  })), error ? /*#__PURE__*/React.createElement("div", {
    className: "masm-error"
  }, error) : hint && /*#__PURE__*/React.createElement("div", {
    className: "masm-hint"
  }, hint));
}
Object.assign(__ds_scope, { Select });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Select.jsx", error: String((e && e.message) || e) }); }

// components/forms/Switch.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
function Switch({
  label,
  description,
  className,
  ...rest
}) {
  return /*#__PURE__*/React.createElement("label", {
    className: 'masm-choice' + (className ? ' ' + className : '')
  }, /*#__PURE__*/React.createElement("input", _extends({
    type: "checkbox",
    className: "masm-switch",
    role: "switch"
  }, rest)), (label || description) && /*#__PURE__*/React.createElement("span", {
    className: "masm-choice-text"
  }, label && /*#__PURE__*/React.createElement("b", null, label), description && /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--text-muted)'
    }
  }, description)));
}
Object.assign(__ds_scope, { Switch });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/forms/Switch.jsx", error: String((e && e.message) || e) }); }

// components/listing/PhotoUploader.jsx
try { (() => {
function PhotoUploader({
  photos = [],
  max = 8,
  onAdd,
  onRemove,
  hint = 'Tối đa 8 ảnh · JPG, PNG ≤ 10MB · Ảnh rõ, đủ sáng giúp AI nhận diện chính xác hơn'
}) {
  const input = React.useRef(null);
  const [over, setOver] = React.useState(false);
  const full = photos.length >= max;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 12
    }
  }, !full && /*#__PURE__*/React.createElement("button", {
    type: "button",
    className: "masm-drop",
    "data-over": over,
    onClick: () => input.current && input.current.click(),
    onDragOver: e => {
      e.preventDefault();
      setOver(true);
    },
    onDragLeave: () => setOver(false),
    onDrop: e => {
      e.preventDefault();
      setOver(false);
      onAdd && onAdd(Array.from(e.dataTransfer.files));
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 48,
      height: 48,
      borderRadius: '50%',
      background: 'var(--primary-soft)',
      color: 'var(--primary-text)',
      display: 'grid',
      placeItems: 'center'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "camera",
    size: 24
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-title)',
      color: 'var(--text-strong)'
    }
  }, "Ch\u1EE5p ho\u1EB7c t\u1EA3i \u1EA3nh l\xEAn"), /*#__PURE__*/React.createElement("span", {
    style: {
      font: '400 13px/1.45 var(--font-sans)',
      color: 'var(--text-muted)',
      maxWidth: 320
    }
  }, hint)), /*#__PURE__*/React.createElement("input", {
    ref: input,
    type: "file",
    accept: "image/*",
    multiple: true,
    capture: "environment",
    hidden: true,
    onChange: e => {
      onAdd && onAdd(Array.from(e.target.files));
      e.target.value = '';
    }
  }), photos.length > 0 && /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      font: '500 13px/1.3 var(--font-sans)',
      color: 'var(--text-muted)',
      marginBottom: 8
    },
    className: "masm-num"
  }, photos.length, "/", max, " \u1EA3nh"), /*#__PURE__*/React.createElement("ul", {
    className: "masm-thumbs",
    style: {
      listStyle: 'none',
      margin: 0,
      padding: 0
    }
  }, photos.map((p, i) => /*#__PURE__*/React.createElement("li", {
    key: p.id || i,
    className: "masm-thumb"
  }, p.src ? /*#__PURE__*/React.createElement("img", {
    src: p.src,
    alt: p.alt || 'Ảnh ' + (i + 1)
  }) : /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: p.icon || 'image',
    size: 28
  }), i === 0 && /*#__PURE__*/React.createElement("span", {
    className: "masm-thumb-cover"
  }, /*#__PURE__*/React.createElement(__ds_scope.Badge, {
    tone: "solid",
    size: "sm"
  }, "\u1EA2nh b\xECa")), onRemove && /*#__PURE__*/React.createElement(__ds_scope.IconButton, {
    icon: "x",
    label: 'Xoá ảnh ' + (i + 1),
    float: true,
    onClick: () => onRemove(p.id || i)
  }))))));
}
Object.assign(__ds_scope, { PhotoUploader });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/listing/PhotoUploader.jsx", error: String((e && e.message) || e) }); }

// components/listing/PublishConfirm.jsx
try { (() => {
function PublishConfirm({
  confirmed,
  onConfirmedChange,
  onPublish,
  publishing,
  children,
  confirmLabel = 'Tôi đã kiểm tra và xác nhận thông tin tin đăng là chính xác',
  confirmDescription = 'Nội dung do AI gợi ý chỉ mang tính tham khảo. Tôi chịu trách nhiệm về tin đăng này.',
  publishLabel = 'Đăng tin'
}) {
  const hid = React.useId();
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 12
    }
  }, children, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 14,
      borderRadius: 'var(--radius-lg)',
      border: '1.5px solid ' + (confirmed ? 'var(--primary)' : 'var(--border-strong)'),
      background: confirmed ? 'var(--primary-soft)' : 'var(--surface-card)',
      transition: 'all var(--dur-fast)'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Checkbox, {
    checked: !!confirmed,
    onChange: e => onConfirmedChange && onConfirmedChange(e.target.checked),
    label: confirmLabel,
    description: confirmDescription
  })), /*#__PURE__*/React.createElement(__ds_scope.Button, {
    size: "lg",
    block: true,
    icon: "send",
    disabled: !confirmed,
    loading: publishing,
    onClick: onPublish,
    "aria-describedby": !confirmed ? hid : undefined
  }, publishLabel), !confirmed && /*#__PURE__*/React.createElement("div", {
    id: hid,
    style: {
      font: '400 12px/1.4 var(--font-sans)',
      color: 'var(--text-muted)',
      textAlign: 'center'
    }
  }, "Tick x\xE1c nh\u1EADn \u1EDF tr\xEAn \u0111\u1EC3 b\u1EADt n\xFAt \u0110\u0103ng"));
}
Object.assign(__ds_scope, { PublishConfirm });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/listing/PublishConfirm.jsx", error: String((e && e.message) || e) }); }

// components/marketplace/Price.jsx
try { (() => {
const formatVND = n => new Intl.NumberFormat('vi-VN').format(Math.round(n)) + ' ₫';
const SIZES = {
  sm: 'var(--type-label)',
  md: 'var(--type-price)',
  lg: 'var(--type-price-lg)'
};
function Price({
  value,
  original,
  size = 'md',
  tone = 'strong',
  style
}) {
  const color = tone === 'primary' ? 'var(--primary-text)' : tone === 'ai' ? 'var(--ai-text)' : 'var(--text-strong)';
  return /*#__PURE__*/React.createElement("span", {
    className: "masm-num",
    style: {
      display: 'inline-flex',
      alignItems: 'baseline',
      gap: 8,
      flexWrap: 'wrap',
      ...style
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: SIZES[size],
      color
    }
  }, formatVND(value)), original != null && /*#__PURE__*/React.createElement("s", {
    style: {
      font: '400 13px/1 var(--font-sans)',
      color: 'var(--text-subtle)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "masm-sr"
  }, "Gi\xE1 g\u1ED1c "), formatVND(original)));
}
Object.assign(__ds_scope, { formatVND, Price });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/marketplace/Price.jsx", error: String((e && e.message) || e) }); }

// components/ai/AiPriceRange.jsx
try { (() => {
function Tile({
  title,
  price,
  eta,
  active,
  onClick
}) {
  return /*#__PURE__*/React.createElement("button", {
    type: "button",
    onClick: onClick,
    "aria-pressed": active,
    style: {
      textAlign: 'left',
      padding: 12,
      borderRadius: 'var(--radius-md)',
      border: active ? '2px solid var(--ai-accent)' : '1px solid var(--ai-border)',
      background: active ? 'var(--surface-card)' : 'rgba(255,255,255,.5)',
      cursor: onClick ? 'pointer' : 'default',
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
      font: 'inherit',
      color: 'inherit',
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      font: '600 12px/1.2 var(--font-sans)',
      color: 'var(--ai-text)'
    }
  }, title, active && /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "circle-check",
    size: 14,
    style: {
      marginLeft: 'auto'
    }
  })), /*#__PURE__*/React.createElement("span", {
    className: "masm-num",
    style: {
      font: 'var(--type-price)',
      color: 'var(--text-strong)'
    }
  }, __ds_scope.formatVND(price)), eta && /*#__PURE__*/React.createElement("span", {
    style: {
      font: '400 12px/1.3 var(--font-sans)',
      color: 'var(--text-muted)'
    }
  }, eta));
}
function AiPriceRange({
  quick,
  optimal,
  quickEta = 'Dự kiến bán trong ~3 ngày',
  optimalEta = 'Dự kiến bán trong ~10 ngày',
  confidence,
  basis,
  sources = [],
  selected,
  onSelect,
  onEdit,
  onRegenerate,
  regenerating,
  maxSources = 4
}) {
  const [all, setAll] = React.useState(false);
  const shown = all ? sources : sources.slice(0, maxSources);
  const prices = sources.map(s => s.price).concat([quick, optimal]);
  const lo = Math.min(...prices),
    hi = Math.max(...prices),
    pos = p => hi === lo ? 50 : (p - lo) / (hi - lo) * 100;
  return /*#__PURE__*/React.createElement("section", {
    className: "masm-ai",
    "aria-label": "Kho\u1EA3ng gi\xE1 AI \u0111\u1EC1 xu\u1EA5t",
    "aria-busy": regenerating || undefined
  }, /*#__PURE__*/React.createElement("div", {
    className: "masm-ai-head"
  }, /*#__PURE__*/React.createElement("span", {
    className: "masm-ai-kicker"
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "sparkles",
    size: 16
  }), "AI \u0111\u1EC1 xu\u1EA5t gi\xE1"), /*#__PURE__*/React.createElement("span", {
    className: "masm-ai-actions"
  }, onEdit && /*#__PURE__*/React.createElement(__ds_scope.Button, {
    variant: "quiet",
    size: "sm",
    icon: "pencil",
    onClick: onEdit
  }, "T\u1EF1 nh\u1EADp gi\xE1"), onRegenerate && /*#__PURE__*/React.createElement(__ds_scope.Button, {
    variant: "quiet",
    size: "sm",
    icon: "refresh-cw",
    onClick: onRegenerate,
    loading: regenerating
  }, "T\u1EA1o l\u1EA1i"))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)',
      gap: 8,
      opacity: regenerating ? .5 : 1
    }
  }, /*#__PURE__*/React.createElement(Tile, {
    title: "B\xE1n nhanh",
    price: quick,
    eta: quickEta,
    active: selected === 'quick',
    onClick: onSelect && (() => onSelect('quick'))
  }), /*#__PURE__*/React.createElement(Tile, {
    title: "Gi\xE1 t\u1ED1i \u01B0u",
    price: optimal,
    eta: optimalEta,
    active: selected === 'optimal',
    onClick: onSelect && (() => onSelect('optimal'))
  })), sources.length > 1 && /*#__PURE__*/React.createElement("div", {
    "aria-hidden": "true",
    style: {
      padding: '6px 4px 0'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      height: 8,
      borderRadius: 999,
      background: 'var(--ai-bg-strong)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: pos(Math.min(quick, optimal)) + '%',
      width: Math.abs(pos(optimal) - pos(quick)) + '%',
      background: 'var(--ai-accent)',
      borderRadius: 999
    }
  }), sources.map((s, i) => /*#__PURE__*/React.createElement("span", {
    key: i,
    style: {
      position: 'absolute',
      top: 1,
      left: `calc(${pos(s.price)}% - 3px)`,
      width: 6,
      height: 6,
      borderRadius: 3,
      background: 'var(--surface-card)',
      border: '1px solid var(--ai-text)'
    }
  }))), /*#__PURE__*/React.createElement("div", {
    className: "masm-num",
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      font: '400 11px/1.6 var(--font-sans)',
      color: 'var(--text-muted)'
    }
  }, /*#__PURE__*/React.createElement("span", null, __ds_scope.formatVND(lo)), /*#__PURE__*/React.createElement("span", null, __ds_scope.formatVND(hi)))), confidence != null && /*#__PURE__*/React.createElement(__ds_scope.ConfidenceBar, {
    value: confidence,
    note: basis
  }), sources.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 0,
      borderTop: '1px solid var(--ai-border)',
      paddingTop: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      font: '600 13px/1.3 var(--font-sans)',
      color: 'var(--text-strong)',
      padding: '2px 0 6px'
    }
  }, "Ngu\u1ED3n so s\xE1nh (", sources.length, ")"), /*#__PURE__*/React.createElement("ul", {
    style: {
      listStyle: 'none',
      margin: 0,
      padding: 0
    }
  }, shown.map((s, i) => /*#__PURE__*/React.createElement("li", {
    key: i,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      padding: '7px 0',
      borderTop: i ? '1px dashed var(--ai-border)' : 'none',
      font: 'var(--type-body-sm)'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Badge, {
    size: "sm"
  }, s.source), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      minWidth: 0,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      color: 'var(--text-body)'
    }
  }, s.url ? /*#__PURE__*/React.createElement("a", {
    href: s.url,
    target: "_blank",
    rel: "noreferrer",
    style: {
      color: 'inherit'
    }
  }, s.title) : s.title, s.condition && /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--text-subtle)'
    }
  }, " \xB7 ", s.condition)), /*#__PURE__*/React.createElement("span", {
    className: "masm-num",
    style: {
      fontWeight: 600,
      color: 'var(--text-strong)'
    }
  }, __ds_scope.formatVND(s.price))))), sources.length > maxSources && /*#__PURE__*/React.createElement(__ds_scope.Button, {
    variant: "quiet",
    size: "sm",
    onClick: () => setAll(!all),
    iconRight: all ? 'chevron-up' : 'chevron-down',
    style: {
      alignSelf: 'flex-start',
      color: 'var(--ai-text)',
      paddingLeft: 0
    }
  }, all ? 'Thu gọn' : `Xem thêm ${sources.length - maxSources} nguồn`)), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      font: '400 12px/1.4 var(--font-sans)',
      color: 'var(--ai-text)'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "info",
    size: 14,
    style: {
      marginTop: 1
    }
  }), "AI ch\u1EC9 \u0111\u1EC1 xu\u1EA5t. B\u1EA1n l\xE0 ng\u01B0\u1EDDi quy\u1EBFt \u0111\u1ECBnh gi\xE1 b\xE1n cu\u1ED1i c\xF9ng."));
}
Object.assign(__ds_scope, { AiPriceRange });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/ai/AiPriceRange.jsx", error: String((e && e.message) || e) }); }

// components/marketplace/ListingCard.jsx
try { (() => {
const COND_TONE = {
  'Mới': 'primary',
  'Như mới': 'primary'
};
function ListingCard({
  title,
  price,
  original,
  condition,
  location,
  postedAt,
  image,
  placeholderIcon = 'image',
  href = '#',
  saved,
  onSave,
  sold,
  onClick,
  style
}) {
  return /*#__PURE__*/React.createElement("article", {
    className: "masm-card masm-card--interactive masm-lc",
    style: style,
    onClick: onClick
  }, /*#__PURE__*/React.createElement("div", {
    className: "masm-lc-media"
  }, image ? /*#__PURE__*/React.createElement("img", {
    src: image,
    alt: ""
  }) : /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: placeholderIcon,
    size: 40
  }), sold && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      background: 'rgba(20,19,16,.45)',
      display: 'grid',
      placeItems: 'center'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Badge, {
    tone: "solid"
  }, "\u0110\xE3 b\xE1n"))), onSave && /*#__PURE__*/React.createElement(__ds_scope.IconButton, {
    icon: "heart",
    label: saved ? 'Bỏ lưu tin' : 'Lưu tin',
    float: true,
    pressed: !!saved,
    onClick: e => {
      e.stopPropagation();
      onSave();
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "masm-lc-body"
  }, /*#__PURE__*/React.createElement(__ds_scope.Price, {
    value: price,
    original: original,
    size: "sm",
    tone: "primary",
    style: {
      fontSize: 16
    }
  }), /*#__PURE__*/React.createElement("a", {
    className: "masm-lc-title",
    href: href,
    onClick: e => {
      if (onClick) e.preventDefault();
    }
  }, title), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      marginTop: 2,
      minWidth: 0
    }
  }, condition && /*#__PURE__*/React.createElement(__ds_scope.Badge, {
    size: "sm",
    tone: COND_TONE[condition] || 'neutral'
  }, condition), /*#__PURE__*/React.createElement("span", {
    className: "masm-lc-meta"
  }, location && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: "map-pin",
    size: 12
  }), location), postedAt && /*#__PURE__*/React.createElement(React.Fragment, null, " \xB7 ", postedAt)))));
}
Object.assign(__ds_scope, { ListingCard });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/marketplace/ListingCard.jsx", error: String((e && e.message) || e) }); }

// components/navigation/Stepper.jsx
try { (() => {
function Stepper({
  steps = [],
  current = 0,
  label = 'Tiến trình'
}) {
  return /*#__PURE__*/React.createElement("ol", {
    className: "masm-stepper",
    "aria-label": label
  }, steps.map((s, i) => {
    const state = i < current ? 'done' : i === current ? 'current' : 'upcoming';
    return /*#__PURE__*/React.createElement("li", {
      key: i,
      className: "masm-step",
      "data-state": state,
      "aria-current": state === 'current' ? 'step' : undefined
    }, /*#__PURE__*/React.createElement("span", {
      className: "masm-step-bar"
    }), /*#__PURE__*/React.createElement("span", {
      className: "masm-step-label"
    }, /*#__PURE__*/React.createElement("span", {
      className: "masm-step-num"
    }, state === 'done' ? /*#__PURE__*/React.createElement(__ds_scope.Icon, {
      name: "check",
      size: 12
    }) : i + 1), /*#__PURE__*/React.createElement("span", {
      className: "masm-step-text"
    }, s)));
  }));
}
Object.assign(__ds_scope, { Stepper });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/Stepper.jsx", error: String((e && e.message) || e) }); }

// components/listing/ListingWizard.jsx
try { (() => {
const SELL_STEPS = ['Ảnh', 'AI phân tích', 'Duyệt & sửa', 'Đăng'];
function ListingWizard({
  steps = SELL_STEPS,
  current = 0,
  title = 'Đăng tin bán',
  onBack,
  onClose,
  onNext,
  nextLabel = 'Tiếp tục',
  nextDisabled,
  hideFooter,
  children,
  style
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      minHeight: 0,
      height: '100%',
      background: 'var(--bg-app)',
      ...style
    }
  }, /*#__PURE__*/React.createElement("header", {
    style: {
      padding: '8px 8px 12px',
      background: 'var(--surface-card)',
      borderBottom: '1px solid var(--border-default)',
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 4
    }
  }, current > 0 && onBack ? /*#__PURE__*/React.createElement(__ds_scope.IconButton, {
    icon: "arrow-left",
    label: "Quay l\u1EA1i",
    onClick: onBack
  }) : /*#__PURE__*/React.createElement(__ds_scope.IconButton, {
    icon: "x",
    label: "\u0110\xF3ng",
    onClick: onClose
  }), /*#__PURE__*/React.createElement("h1", {
    style: {
      flex: 1,
      margin: 0,
      font: 'var(--type-title)',
      color: 'var(--text-strong)'
    }
  }, title), /*#__PURE__*/React.createElement("span", {
    className: "masm-num",
    style: {
      font: '500 13px/1 var(--font-sans)',
      color: 'var(--text-muted)',
      paddingRight: 8
    }
  }, "B\u01B0\u1EDBc ", current + 1, "/", steps.length)), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 8px'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Stepper, {
    steps: steps,
    current: current
  }))), /*#__PURE__*/React.createElement("main", {
    style: {
      flex: 1,
      overflow: 'auto',
      padding: 16,
      display: 'flex',
      flexDirection: 'column',
      gap: 16
    }
  }, children), !hideFooter && onNext && /*#__PURE__*/React.createElement("footer", {
    style: {
      padding: '12px 16px',
      background: 'var(--surface-card)',
      borderTop: '1px solid var(--border-default)'
    }
  }, /*#__PURE__*/React.createElement(__ds_scope.Button, {
    size: "lg",
    block: true,
    onClick: onNext,
    disabled: nextDisabled,
    iconRight: "arrow-right"
  }, nextLabel)));
}
Object.assign(__ds_scope, { SELL_STEPS, ListingWizard });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/listing/ListingWizard.jsx", error: String((e && e.message) || e) }); }

// components/navigation/Tabs.jsx
try { (() => {
function Tabs({
  items = [],
  value,
  onChange,
  variant = 'line',
  label
}) {
  const refs = React.useRef([]);
  const idx = items.findIndex(i => i.value === value);
  const onKey = e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const n = (idx + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length;
    onChange && onChange(items[n].value);
    refs.current[n] && refs.current[n].focus();
  };
  return /*#__PURE__*/React.createElement("div", {
    role: "tablist",
    "aria-label": label,
    className: 'masm-tabs' + (variant === 'pill' ? ' masm-tabs--pill' : ''),
    onKeyDown: onKey
  }, items.map((it, i) => /*#__PURE__*/React.createElement("button", {
    key: it.value,
    ref: el => refs.current[i] = el,
    role: "tab",
    type: "button",
    "aria-selected": it.value === value,
    tabIndex: it.value === value ? 0 : -1,
    className: "masm-tab",
    onClick: () => onChange && onChange(it.value)
  }, it.icon && /*#__PURE__*/React.createElement(__ds_scope.Icon, {
    name: it.icon,
    size: 18
  }), it.label, it.count != null && /*#__PURE__*/React.createElement("span", {
    className: "masm-tab-count"
  }, it.count))));
}
Object.assign(__ds_scope, { Tabs });
})(); } catch (e) { __ds_ns.__errors.push({ path: "components/navigation/Tabs.jsx", error: String((e && e.message) || e) }); }

// ui_kits/admin/screens.jsx
try { (() => {
const A_USERS = [{
  id: 'u1',
  name: 'Nguyễn Minh Anh',
  email: 'minhanh@gmail.com',
  role: 'Người bán',
  joined: '12/03/2026',
  listings: 23,
  status: 'active'
}, {
  id: 'u2',
  name: 'Trần Quốc Bảo',
  email: 'bao.tran@gmail.com',
  role: 'Người mua',
  joined: '02/07/2026',
  listings: 0,
  status: 'locked'
}, {
  id: 'u3',
  name: 'Lê Thu Hà',
  email: 'thuha.le@gmail.com',
  role: 'Người bán',
  joined: '28/10/2026',
  listings: 4,
  status: 'pending'
}, {
  id: 'u4',
  name: 'Phạm Gia Huy',
  email: 'giahuy.p@gmail.com',
  role: 'Người bán',
  joined: '15/01/2026',
  listings: 18,
  status: 'active'
}, {
  id: 'u5',
  name: 'Võ Ngọc Trâm',
  email: 'ngoctram.vo@gmail.com',
  role: 'Người mua',
  joined: '09/11/2026',
  listings: 0,
  status: 'active'
}];
// Tin đã đăng (hiển thị ngay, không duyệt trước: docs/adr/0001). Admin gỡ kèm lý do hoặc khôi phục.
const A_LISTINGS = [{
  id: 'm1',
  title: 'Xe đạp Asama 26 inch, mới thay lốp',
  icon: 'bike',
  seller: 'Nguyễn Minh Anh',
  price: 1450000,
  ai: true,
  reports: 0,
  status: 'active',
  at: '5 phút trước'
}, {
  id: 'm2',
  title: 'Túi xách hàng hiệu like auth giá rẻ',
  icon: 'shopping-bag',
  seller: 'Shop Thanh Lý 247',
  price: 350000,
  ai: false,
  reports: 4,
  status: 'active',
  at: '12 phút trước'
}, {
  id: 'm3',
  title: 'Máy ảnh Fujifilm X-T20 kèm lens',
  icon: 'camera',
  seller: 'Lê Thu Hà',
  price: 8900000,
  ai: true,
  reports: 0,
  status: 'active',
  at: '18 phút trước'
}, {
  id: 'm4',
  title: 'Thuốc giảm cân nhập khẩu',
  icon: 'pill',
  seller: 'Bảo An Store',
  price: 220000,
  ai: false,
  reports: 3,
  status: 'removed',
  reason: 'Hàng cấm kinh doanh',
  at: '25 phút trước'
}, {
  id: 'm5',
  title: 'Ghế gỗ sồi phong cách Bắc Âu',
  icon: 'armchair',
  seller: 'Phạm Gia Huy',
  price: 650000,
  ai: true,
  reports: 0,
  status: 'active',
  at: '40 phút trước'
}];
const L_ST = {
  active: ['Đang hiển thị', 'success'],
  removed: ['Đã gỡ', 'danger'],
  hidden: ['Người bán ẩn', 'neutral'],
  sold: ['Đã bán', 'info']
};
const A_REPORTS = [{
  id: 'BC-1093',
  target: 'Túi xách hàng hiệu like auth',
  kind: 'Tin đăng',
  reason: 'Hàng giả, nhái thương hiệu',
  reporter: 'Võ Ngọc Trâm',
  count: 4,
  status: 'new'
}, {
  id: 'BC-1092',
  target: 'Shop Thanh Lý 247',
  kind: 'Tài khoản',
  reason: 'Lừa đảo, không giao hàng',
  reporter: 'Trần Quốc Bảo',
  count: 2,
  status: 'progress'
}, {
  id: 'BC-1088',
  target: 'iPhone 12 128GB pin 86%',
  kind: 'Tin đăng',
  reason: 'Mô tả sai tình trạng',
  reporter: 'Phạm Gia Huy',
  count: 1,
  status: 'new'
}, {
  id: 'BC-1081',
  target: 'Đàn guitar Yamaha F310',
  kind: 'Tin đăng',
  reason: 'Spam, đăng trùng lặp',
  reporter: 'Lê Thu Hà',
  count: 1,
  status: 'done'
}];
const U_ST = {
  active: ['Hoạt động', 'success'],
  locked: ['Đã khoá', 'danger'],
  pending: ['Chờ xác minh', 'warning']
};
const R_ST = {
  new: ['Mới', 'danger'],
  progress: ['Đang xử lý', 'info'],
  done: ['Đã xử lý', 'neutral']
};
const vndA = n => new Intl.NumberFormat('vi-VN').format(n) + ' ₫';
function ASidebar({
  section,
  setSection,
  counts
}) {
  const {
    Icon
  } = window.MASM;
  const items = [['overview', 'Tổng quan', 'layout-dashboard'], ['acc', 'Tài khoản', 'users'], ['mod', 'Quản lý tin', 'file-text', counts.mod], ['rep', 'Báo cáo vi phạm', 'flag', counts.rep], ['orders', 'Đơn hàng', 'receipt'], ['settings', 'Cài đặt', 'settings']];
  return /*#__PURE__*/React.createElement("aside", {
    style: {
      width: 240,
      flex: 'none',
      background: 'var(--surface-card)',
      borderRight: '1px solid var(--border-default)',
      display: 'flex',
      flexDirection: 'column',
      padding: '16px 12px',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '4px 12px 16px',
      display: 'flex',
      alignItems: 'baseline',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '800 22px/1 var(--font-sans)',
      letterSpacing: '-0.03em',
      color: 'var(--teal-700)'
    }
  }, "MASM"), /*#__PURE__*/React.createElement("span", {
    style: {
      font: '600 12px/1 var(--font-sans)',
      color: 'var(--text-muted)',
      textTransform: 'uppercase',
      letterSpacing: 'var(--ls-caps)'
    }
  }, "Admin")), items.map(([k, l, ic, n]) => {
    const on = section === k || section === 'overview' && false;
    return /*#__PURE__*/React.createElement("button", {
      key: k,
      onClick: () => setSection(k),
      "aria-current": section === k ? 'page' : undefined,
      style: {
        all: 'unset',
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        height: 40,
        padding: '0 12px',
        borderRadius: 'var(--radius-md)',
        cursor: 'pointer',
        font: (section === k ? 600 : 500) + ' 14px/1 var(--font-sans)',
        color: section === k ? 'var(--primary-text)' : 'var(--text-body)',
        background: section === k ? 'var(--primary-soft)' : 'transparent'
      }
    }, /*#__PURE__*/React.createElement(Icon, {
      name: ic,
      size: 18
    }), /*#__PURE__*/React.createElement("span", {
      style: {
        flex: 1
      }
    }, l), n ? /*#__PURE__*/React.createElement("span", {
      className: "masm-tab-count",
      style: {
        background: 'var(--danger-bg)',
        color: 'var(--danger-text)'
      }
    }, n) : null);
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 'auto',
      padding: 12,
      font: '400 12px/1.4 var(--font-sans)',
      color: 'var(--text-subtle)'
    }
  }, "\u0110\u1ED3 \xE1n CMU-SE 403"));
}
function ATopbar({
  theme,
  setTheme
}) {
  const {
    Input,
    IconButton
  } = window.MASM;
  return /*#__PURE__*/React.createElement("header", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      padding: '10px 24px',
      background: 'var(--surface-card)',
      borderBottom: '1px solid var(--border-default)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 360
    }
  }, /*#__PURE__*/React.createElement(Input, {
    icon: "search",
    placeholder: "T\xECm ng\u01B0\u1EDDi d\xF9ng, tin \u0111\u0103ng, m\xE3 b\xE1o c\xE1o\u2026",
    "aria-label": "T\xECm ki\u1EBFm"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginLeft: 'auto',
      display: 'flex',
      alignItems: 'center',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement(IconButton, {
    icon: theme === 'dark' ? 'sun' : 'moon',
    label: theme === 'dark' ? 'Chế độ sáng' : 'Chế độ tối',
    onClick: () => setTheme(theme === 'dark' ? 'light' : 'dark')
  }), /*#__PURE__*/React.createElement(IconButton, {
    icon: "bell",
    label: "Th\xF4ng b\xE1o"
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      paddingLeft: 8,
      font: '600 14px/1.2 var(--font-sans)',
      color: 'var(--text-strong)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 32,
      height: 32,
      borderRadius: '50%',
      background: 'var(--surface-inverse)',
      color: 'var(--text-inverse)',
      display: 'grid',
      placeItems: 'center',
      font: '700 13px/1 var(--font-sans)'
    }
  }, "QT"), "Qu\u1EA3n tr\u1ECB vi\xEAn")));
}
function AAccounts({
  users,
  setUsers
}) {
  const {
    DataTable,
    Badge,
    Button
  } = window.MASM;
  const [confirm, setConfirm] = React.useState(null);
  const {
    Dialog
  } = window.MASM;
  const flip = u => setUsers(us => us.map(x => x.id === u.id ? {
    ...x,
    status: x.status === 'locked' ? 'active' : 'locked'
  } : x));
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(DataTable, {
    caption: "Danh s\xE1ch t\xE0i kho\u1EA3n",
    rows: users,
    columns: [{
      key: 'name',
      header: 'Người dùng',
      render: r => /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
        style: {
          fontWeight: 600,
          color: 'var(--text-strong)'
        }
      }, r.name), /*#__PURE__*/React.createElement("div", {
        style: {
          fontSize: 12,
          color: 'var(--text-muted)'
        }
      }, r.email))
    }, {
      key: 'role',
      header: 'Vai trò'
    }, {
      key: 'joined',
      header: 'Ngày tham gia'
    }, {
      key: 'listings',
      header: 'Tin đăng',
      align: 'right'
    }, {
      key: 'status',
      header: 'Trạng thái',
      render: r => /*#__PURE__*/React.createElement(Badge, {
        size: "sm",
        tone: U_ST[r.status][1]
      }, U_ST[r.status][0])
    }, {
      key: 'a',
      header: '',
      align: 'right',
      render: r => /*#__PURE__*/React.createElement("div", {
        style: {
          display: 'flex',
          gap: 4,
          justifyContent: 'flex-end'
        }
      }, /*#__PURE__*/React.createElement(Button, {
        size: "sm",
        variant: "quiet"
      }, "Chi ti\u1EBFt"), r.status === 'locked' ? /*#__PURE__*/React.createElement(Button, {
        size: "sm",
        variant: "secondary",
        icon: "lock-open",
        onClick: () => flip(r)
      }, "M\u1EDF kho\xE1") : /*#__PURE__*/React.createElement(Button, {
        size: "sm",
        variant: "secondary",
        icon: "lock",
        onClick: () => setConfirm(r)
      }, "Kho\xE1"))
    }]
  }), /*#__PURE__*/React.createElement(Dialog, {
    open: !!confirm,
    onClose: () => setConfirm(null),
    title: "Kho\xE1 t\xE0i kho\u1EA3n?",
    footer: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(Button, {
      variant: "secondary",
      onClick: () => setConfirm(null)
    }, "Hu\u1EF7"), /*#__PURE__*/React.createElement(Button, {
      variant: "danger",
      icon: "lock",
      onClick: () => {
        flip(confirm);
        setConfirm(null);
      }
    }, "Kho\xE1 t\xE0i kho\u1EA3n"))
  }, confirm && /*#__PURE__*/React.createElement(React.Fragment, null, "T\xE0i kho\u1EA3n ", /*#__PURE__*/React.createElement("b", null, confirm.name), " s\u1EBD kh\xF4ng th\u1EC3 \u0111\u0103ng nh\u1EADp, \u0111\u0103ng tin hay \u0111\u1EB7t mua cho \u0111\u1EBFn khi \u0111\u01B0\u1EE3c m\u1EDF kho\xE1. C\xE1c tin \u0111ang hi\u1EC3n th\u1ECB s\u1EBD b\u1ECB \u1EA9n.")));
}
function AListings({
  rows,
  setRows
}) {
  const {
    DataTable,
    Badge,
    Button,
    Icon,
    Dialog,
    Input
  } = window.MASM;
  const [target, setTarget] = React.useState(null);
  const [reason, setReason] = React.useState('');
  const valid = reason.trim().length >= 5;
  const setStatus = (id, status, why) => setRows(rs => rs.map(r => r.id === id ? {
    ...r,
    status,
    reason: why
  } : r));
  const active = rows.filter(r => r.status === 'active').length;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      font: 'var(--type-body-sm)',
      color: 'var(--text-muted)',
      minHeight: 36,
      display: 'flex',
      alignItems: 'center'
    }
  }, active, " tin \u0111ang hi\u1EC3n th\u1ECB \xB7 Tin hi\u1EC7n ngay khi ng\u01B0\u1EDDi b\xE1n x\xE1c nh\u1EADn; qu\u1EA3n tr\u1ECB vi\xEAn g\u1EE1 tin vi ph\u1EA1m (k\xE8m l\xFD do) v\xE0 c\xF3 th\u1EC3 kh\xF4i ph\u1EE5c."), /*#__PURE__*/React.createElement(DataTable, {
    caption: "Qu\u1EA3n l\xFD tin \u0111\u0103ng",
    rows: rows,
    empty: "Ch\u01B0a c\xF3 tin \u0111\u0103ng.",
    columns: [{
      key: 'title',
      header: 'Tin đăng',
      render: r => /*#__PURE__*/React.createElement("div", {
        style: {
          display: 'flex',
          alignItems: 'center',
          gap: 10
        }
      }, /*#__PURE__*/React.createElement("div", {
        className: "masm-thumb",
        style: {
          width: 44,
          flex: 'none'
        }
      }, /*#__PURE__*/React.createElement(Icon, {
        name: r.icon,
        size: 20
      })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
        style: {
          fontWeight: 600,
          color: 'var(--text-strong)'
        }
      }, r.title), /*#__PURE__*/React.createElement("div", {
        style: {
          fontSize: 12,
          color: 'var(--text-muted)'
        }
      }, r.seller, " \xB7 ", r.at)))
    }, {
      key: 'price',
      header: 'Giá',
      align: 'right',
      render: r => /*#__PURE__*/React.createElement("span", {
        className: "masm-num",
        style: {
          fontWeight: 600
        }
      }, vndA(r.price))
    }, {
      key: 'ai',
      header: 'Nội dung',
      render: r => r.ai ? /*#__PURE__*/React.createElement(Badge, {
        size: "sm",
        tone: "ai",
        icon: "sparkles"
      }, "C\xF3 d\xF9ng g\u1EE3i \xFD AI") : /*#__PURE__*/React.createElement(Badge, {
        size: "sm"
      }, "Ng\u01B0\u1EDDi b\xE1n t\u1EF1 nh\u1EADp")
    }, {
      key: 'reports',
      header: 'Báo cáo',
      align: 'right',
      render: r => /*#__PURE__*/React.createElement("span", {
        className: "masm-num",
        style: {
          fontWeight: r.reports > 2 ? 700 : 400,
          color: r.reports > 2 ? 'var(--danger-text)' : 'inherit'
        }
      }, r.reports)
    }, {
      key: 'status',
      header: 'Trạng thái',
      render: r => /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(Badge, {
        size: "sm",
        tone: L_ST[r.status][1]
      }, L_ST[r.status][0]), r.reason && r.status === 'removed' && /*#__PURE__*/React.createElement("div", {
        style: {
          fontSize: 12,
          color: 'var(--text-muted)',
          marginTop: 4
        }
      }, r.reason))
    }, {
      key: 'a',
      header: '',
      align: 'right',
      render: r => /*#__PURE__*/React.createElement("div", {
        style: {
          display: 'flex',
          gap: 4,
          justifyContent: 'flex-end'
        }
      }, r.ai && /*#__PURE__*/React.createElement(Button, {
        size: "sm",
        variant: "quiet"
      }, "Xem b\u1EA3n AI"), r.status === 'removed' ? /*#__PURE__*/React.createElement(Button, {
        size: "sm",
        variant: "secondary",
        icon: "rotate-ccw",
        onClick: () => setStatus(r.id, 'active')
      }, "Kh\xF4i ph\u1EE5c") : r.status === 'active' && /*#__PURE__*/React.createElement(Button, {
        size: "sm",
        variant: "danger",
        icon: "eye-off",
        onClick: () => {
          setTarget(r);
          setReason('');
        }
      }, "G\u1EE1 tin"))
    }]
  }), /*#__PURE__*/React.createElement(Dialog, {
    open: !!target,
    onClose: () => setTarget(null),
    title: "G\u1EE1 tin \u0111\u0103ng?",
    footer: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(Button, {
      variant: "secondary",
      onClick: () => setTarget(null)
    }, "Hu\u1EF7"), /*#__PURE__*/React.createElement(Button, {
      variant: "danger",
      icon: "eye-off",
      disabled: !valid,
      onClick: () => {
        setStatus(target.id, 'removed', reason.trim());
        setTarget(null);
      }
    }, "G\u1EE1 tin"))
  }, target && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", null, "Tin ", /*#__PURE__*/React.createElement("b", {
    style: {
      color: 'var(--text-strong)'
    }
  }, target.title), " s\u1EBD kh\xF4ng c\xF2n hi\u1EC3n th\u1ECB. Ng\u01B0\u1EDDi b\xE1n nh\u1EADn th\xF4ng b\xE1o k\xE8m l\xFD do. B\u1EA1n c\xF3 th\u1EC3 kh\xF4i ph\u1EE5c sau."), /*#__PURE__*/React.createElement(Input, {
    label: "L\xFD do g\u1EE1",
    multiline: true,
    rows: 2,
    value: reason,
    onChange: e => setReason(e.target.value),
    placeholder: "V\xED d\u1EE5: H\xE0ng gi\u1EA3, nh\xE1i th\u01B0\u01A1ng hi\u1EC7u",
    hint: "T\u1EEB 5 \u0111\u1EBFn 300 k\xFD t\u1EF1. L\xFD do \u0111\u01B0\u1EE3c g\u1EEDi cho ng\u01B0\u1EDDi b\xE1n v\xE0 ghi v\xE0o nh\u1EADt k\xFD."
  }))));
}
function AReports({
  rows,
  setRows
}) {
  const {
    DataTable,
    Badge,
    Button,
    Dialog,
    Radio,
    Input
  } = window.MASM;
  const [open, setOpen] = React.useState(null);
  const [act, setAct] = React.useState('remove');
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(DataTable, {
    caption: "B\xE1o c\xE1o vi ph\u1EA1m",
    rows: rows,
    columns: [{
      key: 'id',
      header: 'Mã',
      render: r => /*#__PURE__*/React.createElement("span", {
        style: {
          font: 'var(--type-mono)',
          fontSize: 12
        }
      }, r.id)
    }, {
      key: 'target',
      header: 'Đối tượng',
      render: r => /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
        style: {
          fontWeight: 600,
          color: 'var(--text-strong)'
        }
      }, r.target), /*#__PURE__*/React.createElement("div", {
        style: {
          fontSize: 12,
          color: 'var(--text-muted)'
        }
      }, r.kind))
    }, {
      key: 'reason',
      header: 'Lý do'
    }, {
      key: 'reporter',
      header: 'Người báo cáo'
    }, {
      key: 'count',
      header: 'Số báo cáo',
      align: 'right',
      render: r => /*#__PURE__*/React.createElement("span", {
        className: "masm-num",
        style: {
          fontWeight: r.count > 2 ? 700 : 400,
          color: r.count > 2 ? 'var(--danger-text)' : 'inherit'
        }
      }, r.count)
    }, {
      key: 'status',
      header: 'Trạng thái',
      render: r => /*#__PURE__*/React.createElement(Badge, {
        size: "sm",
        tone: R_ST[r.status][1]
      }, R_ST[r.status][0])
    }, {
      key: 'a',
      header: '',
      align: 'right',
      render: r => r.status === 'done' ? /*#__PURE__*/React.createElement(Button, {
        size: "sm",
        variant: "quiet"
      }, "Xem l\u1ECBch s\u1EED") : /*#__PURE__*/React.createElement(Button, {
        size: "sm",
        onClick: () => {
          setOpen(r);
          setAct('remove');
        }
      }, "X\u1EED l\xFD")
    }]
  }), /*#__PURE__*/React.createElement(Dialog, {
    open: !!open,
    onClose: () => setOpen(null),
    title: open ? 'Xử lý báo cáo ' + open.id : '',
    footer: /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(Button, {
      variant: "secondary",
      onClick: () => setOpen(null)
    }, "Hu\u1EF7"), /*#__PURE__*/React.createElement(Button, {
      variant: act === 'ignore' ? 'primary' : 'danger',
      onClick: () => {
        setRows(rs => rs.map(x => x.id === open.id ? {
          ...x,
          status: 'done'
        } : x));
        setOpen(null);
      }
    }, "X\xE1c nh\u1EADn x\u1EED l\xFD"))
  }, open && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("b", {
    style: {
      color: 'var(--text-strong)'
    }
  }, open.target), " \u2014 ", open.reason, " (", open.count, " b\xE1o c\xE1o)"), /*#__PURE__*/React.createElement("div", {
    role: "radiogroup",
    "aria-label": "H\xECnh th\u1EE9c x\u1EED l\xFD",
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, [['remove', 'Gỡ tin đăng', 'Ẩn tin và thông báo cho người bán'], ['warn', 'Cảnh cáo người bán', 'Ghi nhận vi phạm, chưa gỡ tin'], ['lock', 'Khoá tài khoản', 'Áp dụng cho vi phạm nghiêm trọng hoặc tái phạm'], ['ignore', 'Bỏ qua', 'Báo cáo không hợp lệ']].map(([v, l, d]) => /*#__PURE__*/React.createElement(Radio, {
    key: v,
    name: "act",
    value: v,
    label: l,
    description: d,
    checked: act === v,
    onChange: () => setAct(v)
  }))), /*#__PURE__*/React.createElement(Input, {
    label: "Ghi ch\xFA n\u1ED9i b\u1ED9",
    multiline: true,
    rows: 2,
    placeholder: "L\xFD do quy\u1EBFt \u0111\u1ECBnh (ch\u1EC9 qu\u1EA3n tr\u1ECB vi\xEAn th\u1EA5y)"
  }))));
}
Object.assign(window, {
  A_USERS,
  A_LISTINGS,
  A_REPORTS,
  ASidebar,
  ATopbar,
  AAccounts,
  AListings,
  AReports
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/admin/screens.jsx", error: String((e && e.message) || e) }); }

// ui_kits/mobile/data.jsx
try { (() => {
// Mock data shared by mobile + web kits
const MASM_LISTINGS = [{
  id: 'l1',
  title: 'Xe đạp Asama 26 inch, mới thay lốp và xích',
  price: 1450000,
  condition: 'Tốt',
  location: 'Q.3, TP.HCM',
  postedAt: '2 giờ trước',
  icon: 'bike',
  cat: 'xe',
  seller: 'Minh Anh',
  rating: 4.8,
  sales: 23,
  desc: 'Xe dùng đi học 2 năm, vừa thay lốp và xích tháng trước. Khung chắc, không gỉ, phanh ăn. Có trầy nhẹ ở khung sau (xem ảnh 3). Ưu tiên giao dịch quanh Q.3.'
}, {
  id: 'l2',
  title: 'Máy ảnh Fujifilm X-T20 kèm lens 15-45mm, còn hộp',
  price: 8900000,
  original: 12500000,
  condition: 'Như mới',
  location: 'Cầu Giấy, Hà Nội',
  postedAt: 'Hôm qua',
  icon: 'camera',
  cat: 'dien-tu',
  seller: 'Thu Hà',
  rating: 4.9,
  sales: 41,
  desc: 'Shot count khoảng 4.000. Còn hộp, sạc, dây đeo zin. Lens không mốc, không rơ.'
}, {
  id: 'l3',
  title: 'Ghế gỗ sồi phong cách Bắc Âu',
  price: 650000,
  condition: 'Khá',
  location: 'Hải Châu, Đà Nẵng',
  postedAt: '3 ngày trước',
  icon: 'armchair',
  cat: 'nha',
  seller: 'Quốc Bảo',
  rating: 4.6,
  sales: 7,
  desc: 'Ghế chắc chắn, mặt ngồi có vài vết xước nhỏ.'
}, {
  id: 'l4',
  title: 'iPhone 12 128GB, pin 86%, máy zin',
  price: 6200000,
  condition: 'Tốt',
  location: 'Q.7, TP.HCM',
  postedAt: '5 giờ trước',
  icon: 'smartphone',
  cat: 'dien-tu',
  seller: 'Hoàng Long',
  rating: 4.7,
  sales: 12,
  desc: 'Máy zin chưa sửa chữa, Face ID nhạy.'
}, {
  id: 'l5',
  title: 'Áo khoác denim Levi’s size M',
  price: 320000,
  condition: 'Như mới',
  location: 'Ninh Kiều, Cần Thơ',
  postedAt: '1 ngày trước',
  icon: 'shirt',
  cat: 'thoi-trang',
  seller: 'Ngọc Trâm',
  rating: 5.0,
  sales: 3,
  desc: 'Mặc 2 lần, không phai màu.'
}, {
  id: 'l6',
  title: 'Bộ sách Harry Potter bản tiếng Việt (7 cuốn)',
  price: 480000,
  condition: 'Tốt',
  location: 'Thủ Đức, TP.HCM',
  postedAt: '6 giờ trước',
  icon: 'book-open',
  cat: 'sach',
  seller: 'Gia Huy',
  rating: 4.9,
  sales: 18,
  desc: 'Đủ 7 tập, gáy sách còn đẹp.'
}, {
  id: 'l7',
  title: 'Nồi chiên không dầu Philips 4.1L',
  price: 890000,
  condition: 'Tốt',
  location: 'Long Biên, Hà Nội',
  postedAt: '4 ngày trước',
  icon: 'cooking-pot',
  cat: 'nha',
  seller: 'Thanh Tâm',
  rating: 4.5,
  sales: 9,
  desc: 'Hoạt động tốt, lòng nồi chống dính còn mới.',
  sold: true
}, {
  id: 'l8',
  title: 'Đàn guitar acoustic Yamaha F310',
  price: 1750000,
  condition: 'Khá',
  location: 'Biên Hoà, Đồng Nai',
  postedAt: '1 tuần trước',
  icon: 'guitar',
  cat: 'khac',
  seller: 'Đức Minh',
  rating: 4.8,
  sales: 5,
  desc: 'Đàn tiếng ấm, có bao đàn.'
}];
const MASM_CATEGORIES = [{
  value: 'all',
  label: 'Tất cả',
  icon: 'layout-grid'
}, {
  value: 'dien-tu',
  label: 'Điện tử',
  icon: 'smartphone'
}, {
  value: 'xe',
  label: 'Xe cộ',
  icon: 'bike'
}, {
  value: 'nha',
  label: 'Nhà cửa',
  icon: 'sofa'
}, {
  value: 'thoi-trang',
  label: 'Thời trang',
  icon: 'shirt'
}, {
  value: 'sach',
  label: 'Sách',
  icon: 'book-open'
}, {
  value: 'khac',
  label: 'Khác',
  icon: 'package'
}];
const MASM_PRICE_SOURCES = [{
  source: 'Chợ Tốt',
  title: 'Asama 26" màu xanh, đi ít',
  price: 1300000,
  condition: 'Tốt'
}, {
  source: 'Facebook',
  title: 'Xe đạp Asama đi học',
  price: 1150000,
  condition: 'Khá'
}, {
  source: 'Chợ Tốt',
  title: 'Asama AMT 26 inch',
  price: 1600000,
  condition: 'Như mới'
}, {
  source: 'Shopee',
  title: 'Xe Asama cũ thanh lý',
  price: 1050000,
  condition: 'Cũ'
}, {
  source: 'Facebook',
  title: 'Asama mới 90%, có giỏ',
  price: 1700000,
  condition: 'Như mới'
}, {
  source: 'Chợ Tốt',
  title: 'Xe Asama nữ 26"',
  price: 1400000,
  condition: 'Tốt'
}];
const MASM_ORDERS = [{
  id: 'DH-2611-08427',
  listing: 'l2',
  status: 'shipping',
  method: 'demo',
  events: {
    paid: '09:16 · 08/11/2026 · thanh toán giả lập',
    shipping: '10:30 · 08/11 · người bán đã gửi hàng'
  }
}, {
  id: 'DH-2611-07911',
  listing: 'l6',
  status: 'delivered',
  method: 'demo',
  events: {
    paid: '14:03 · 02/11/2026 · thanh toán giả lập',
    shipping: '03/11',
    delivered: '05/11 · Đã xác nhận nhận hàng'
  }
}, {
  id: 'DH-2610-05530',
  listing: 'l3',
  status: 'paid',
  method: 'demo',
  events: {
    paid: '20:41 · 28/10/2026 · thanh toán giả lập'
  }
}];
Object.assign(window, {
  MASM_LISTINGS,
  MASM_CATEGORIES,
  MASM_PRICE_SOURCES,
  MASM_ORDERS
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/mobile/data.jsx", error: String((e && e.message) || e) }); }

// ui_kits/mobile/doc-page.js
try { (() => {
// @ds-adherence-ignore -- omelette starter scaffold (raw elements/hex/px by design)
// Copied omelette starter. Re-running copy_starter_component with this kind overwrites this file with the latest version (page content is unaffected).
/* BEGIN USAGE */
/**
 * <doc-page> — paged-document shell for printable HTML.
 *
 * FIRST, decide how the document paginates — up front, before building:
 *
 * - FLOWING document (the default): write the whole document as one
 *   normal HTML flow inside <doc-page>; the browser's print engine
 *   splits it onto pages at export. Use for long-form documents with a
 *   single text flow: reports, memos, letters, essays.
 * - EXPLICIT pagination: a fixed set of pre-paginated pages, one
 *   <section class="page"> child per page. Use when the user asks for a
 *   specific page count, or the design implies one: a one-page resume, a
 *   two-sided flier, a poster, a certificate, a brochure — any richly
 *   laid-out document without a single text flow.
 * - If in doubt, ask the user as part of the build.
 *
 * PAGE SIZING — paper differs by country (letter vs A4), so the printed
 * sheet is not one fixed truth:
 * - FLOWING documents pin NO paper size: the print engine paginates
 *   onto the user's real paper, and the content reflows to it.
 * - EXPLICITLY PAGINATED documents print each page at a FIXED page box
 *   with overflow hidden — letter by default, size="a4" for a clearly
 *   metric user, the user's chosen paper when they export. Design each
 *   page to FILL that box, fitting letter and A4 alike without overlap.
 * - width/height pin an explicit fixed size, ONLY when the user gives
 *   one.
 * Never write your own @page rule or hard-code paper dimensions in the
 * content.
 *
 * Sizing modes (attributes):
 *   (none)                      — portrait: flowing docs use the user's
 *           paper; explicitly paginated pages use the named size box
 *           (letter unless size="a4")
 *   orientation="landscape"     — the same, landscape
 *   width / height              — explicit fixed size, ONLY when the user
 *           gives one (e.g. width="22in" height="30in" for a 22×30
 *           poster): the page IS the design's size, printed at true
 *           dimensions (or scaled onto the user's paper at print time).
 *           Any absolute CSS length: px/in/mm/cm/pt/pc.
 * The component announces the chosen mode to the host app at runtime (a
 * meta tag it injects), so the print path can inject the user's true
 * paper size.
 *
 * On screen the document renders on a desk background: a flowing
 * document as one tall scrolling sheet (Google Docs' pageless view);
 * explicitly paginated documents as one card per page.
 *
 * EXPLICIT pagination usage:
 *   <style>doc-page:not(:defined){visibility:hidden}</style>
 *   <doc-page>
 *     <section class="page" id="p1">…one page's design…</section>
 *     <section class="page" id="p2">…</section>
 *   </doc-page>
 *   <script src="doc-page.js"></script>
 * How the page box works, concretely: each .page prints as ONE full-bleed
 * sheet at a FIXED physical size — letter by default (set size="a4" for
 * a clearly metric user), the user's chosen paper when they export —
 * with overflow hidden. Nothing scrolls and nothing reflows onto a next
 * sheet: content that misses the box is CLIPPED. Design each page to
 * FILL that page box, and to fit it — letter and A4 alike — without
 * overlap. Each page is a size container; don't size anything in
 * viewport units (they track the window, not the page), and never set
 * width or height on the .page section itself (the component sizes the
 * page box; an authored height like 100% is meaningless at print and is
 * overridden). The component owns the page box, the screen card chrome,
 * and the page breaks (never add your own break-before/after). Don't mix
 * .page sections with flowing content or header/footer slots in the same
 * document.
 *
 * FLOWING usage:
 *   <style>doc-page:not(:defined){visibility:hidden}</style>
 *   <doc-page margin="0.75in">
 *     <h1>Title</h1>
 *     <p>…body…</p>
 *   </doc-page>
 *   <script src="doc-page.js"></script>
 * There is no manual page-splitting — the browser's print engine
 * paginates at export. Standard break-hygiene rules (`break-inside:
 * avoid` on figures, code blocks, images and table rows; `orphans/
 * widows: 3`) are applied so paragraphs and groups split cleanly. On
 * screen and at print, headings default to `text-wrap: balance` and
 * body text to `text-wrap: pretty`; the defaults have zero specificity,
 * so any text-wrap you declare wins.
 *
 * Other attributes:
 *   size    — letter | a4 | legal (default letter). Flowing documents:
 *           preview proportion only — it does NOT pin their printed
 *           paper (the print dialog's paper governs); leave it alone
 *           there. Explicitly paginated documents: it sets the page box
 *           the cards and the pinned @page share (the export dialog's
 *           choice overrides both at print) — set size="a4" for a
 *           clearly metric user. Scaled-fit: names the sheet the fit is
 *           computed against, same a4-for-metric-users advice.
 *   content-width / content-height — the design's own fixed dimensions
 *           (CSS lengths), for scaling a fixed-size design ONTO the
 *           named sheet: content lays out at exactly this size, and the
 *           component scales it to fit that sheet's printable area
 *           (centered horizontally, top-aligned; the export dialog
 *           re-fits to the user's actual paper choice where available).
 *           Both must be set; they do not change the page box. For pages
 *           WITHOUT running header/footer slots.
 *   margin  — printable inset on every page of a FLOWING document
 *           (default 0.75in); margin="0" makes pages full-bleed.
 *           Explicitly paginated pages are always full-bleed.
 *
 * Running header/footer (flowing documents only): give an element
 * `slot="header"` or `slot="footer"` and it repeats on every printed
 * page via `position: fixed`. To keep body text from sliding under it,
 * the component prints inside a single-cell table whose <thead>/<tfoot>
 * are spacers sized to the header/footer height — browsers repeat
 * thead/tfoot on every page, so each sheet's content starts below the
 * header and ends above the footer. On screen the header/footer render
 * once at the top/bottom of the sheet.
 *
 * At print the component injects `@page { margin: 0 }` (which leaves
 * Chrome no margin box to draw its date/URL/page-count header in) and
 * moves the visual margin onto the sheet's own padding. It also marks
 * the document as owning its print CSS (a
 * `meta[name="omelette-owns-print"]` it injects at runtime), so the
 * PDF export never injects page-geometry CSS of its own on top.
 *
 * Print best practices for the content you author:
 * - Multi-column text: use CSS columns (`column-count` +
 *   `column-gap`), never side-by-side flex/grid columns — only real
 *   CSS columns flow and break across pages. `column-span: all` lets
 *   a heading span the columns; `hyphens: auto` (needs `lang` on
 *   the html element) keeps narrow columns readable.
 * - Page breaks in flowing documents: `break-before: page` on an
 *   element that must start a new page (a chapter, an appendix). Add
 *   your own kept-together blocks (callouts, stat tiles, cards) to a
 *   `break-inside: avoid` rule, and keep each one shorter than a page.
 * - Extend `orphans: 3; widows: 3` to any custom text blocks you add
 *   (p and li are covered by default).
 * - Give long tables a <thead> — browsers repeat it on every printed
 *   page.
 * - No `position: fixed`/`sticky` and no viewport units in content:
 *   fixed elements stamp every printed page (running headers/footers go
 *   in the component's slots) and `100vh` mis-sizes at print.
 *
 * Author content as static HTML so the user can click-to-edit any text
 * directly. Do not set width/padding/background on the document body —
 * the component owns the sheet box.
 */
/* END USAGE */

(() => {
  const PAPER = {
    letter: ['8.5in', '11in'],
    a4: ['210mm', '297mm'],
    legal: ['8.5in', '14in']
  };
  const CSS_LENGTH = /^\d+(\.\d+)?(px|in|mm|cm|pt|pc)$/;
  // Unitless "0" is a valid CSS length and the natural way to write
  // margin="0"; normalise it to 0px so max()/calc() (which reject a bare
  // number) keep working.
  const safeLen = (v, fb) => {
    v = (v || '').trim();
    return v === '0' ? '0px' : CSS_LENGTH.test(v) ? v : fb;
  };
  // WebKit (Safari and every iOS browser shell) never repeats a table's
  // thead/tfoot on printed pages (WebKit bug 17205), so the spacer-borne
  // vertical margins of a FLOWING document reach only the first page
  // there. Engine check, not browser check: vendor is 'Apple Computer,
  // Inc.' exactly for WebKit and 'Google Inc.' for Blink.
  const WK_PRINT = /apple/i.test(navigator.vendor || '');
  // CSS length → px number (CSS absolute units are exact: 1in = 96px).
  // Returns NaN for anything safeLen would reject — callers gate on it.
  const PX_PER = {
    px: 1,
    in: 96,
    mm: 96 / 25.4,
    cm: 96 / 2.54,
    pt: 96 / 72,
    pc: 16
  };
  const toPx = v => {
    const m = /^(\d+(?:\.\d+)?)(px|in|mm|cm|pt|pc)$/.exec((v || '').trim());
    return m ? parseFloat(m[1]) * PX_PER[m[2]] : NaN;
  };
  const stylesheet = `
    :host {
      position: relative;
      display: block;
      /* When the viewport is narrower than the page, grow to wrap the
       * sheet (plus this padding) instead of staying viewport-width, so
       * the desk background and right margin reach the sheet's far edge
       * in the horizontal scroll. */
      min-width: max-content;
      min-height: 100vh;
      background: #f5f5f4;
      padding: 48px 24px;
      box-sizing: border-box;
      font-family: -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif;
      --doc-page-w: 8.5in;
      --doc-page-h: 11in;
      --doc-page-margin: 0.75in;
      --doc-hdr-h: 0px;
      --doc-ftr-h: 0px;
      --doc-hdr-pad: 0px;
      --doc-ftr-pad: 0px;
    }
    .sheet {
      width: var(--doc-page-w);
      margin: 0 auto;
      background: #fff;
      box-shadow: 0 2px 10px rgba(20, 20, 19, 0.12);
      border-radius: 7px;
      box-sizing: border-box;
      padding: var(--doc-page-margin);
    }
    .frame { width: 100%; border-collapse: collapse; }
    /* Scaled-fit mode (content-width/content-height): the inner .fit box
     * lays the content out at its authored fixed size and scales it onto
     * the printable area; .fit-box reserves the scaled footprint in flow
     * (transforms don't affect layout) and centers it. Without the mode,
     * both divs are unstyled block pass-throughs. */
    /* Explicit pagination: direct .page children are the pages. The sheet
     * becomes a transparent stack and each page carries the card look on
     * screen; at print each page is exactly one full-bleed sheet. The
     * ::slotted defaults are deliberately weak (document CSS wins), so
     * authored page styling can override any of this. */
    .sheet.paginated {
      background: transparent;
      box-shadow: none;
      border-radius: 0;
      padding: 0;
    }
    .paginated ::slotted(.page) {
      position: relative;
      display: block;
      width: 100%;
      aspect-ratio: var(--doc-page-ar);
      container-type: size;
      overflow: hidden;
      box-sizing: border-box;
      background: #fff;
      border-radius: 7px;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
      break-inside: avoid;
    }
    .paginated ::slotted(.page:not(:first-child)) { margin-top: 1rem; }
    @media print {
      .sheet.paginated { padding: 0; }
      /* The flowing-document vertical inset lives on the repeating
       * thead/tfoot spacers, not the sheet padding — they must go too,
       * or each full-sheet .page is pushed ~margin down and spills onto
       * a second sheet. Paginated pages are full-bleed by definition
       * (content owns its insets). */
      .sheet.paginated .hdr-space,
      .sheet.paginated .ftr-space { height: 0; }
      .paginated ::slotted(.page) {
        border-radius: 0 !important;
        box-shadow: none !important;
        margin: 0 !important;
        /* Physical page-box sizing, no viewport units: Safari resolves
         * 100vh against the window, not the page box, so a vh-sized card
         * paginates wrong there. --doc-page-w/h are the named size by
         * default and are overridden to the user's chosen paper by the
         * export path, so every card is exactly one sheet either way.
         * Width + height (same source values as @page size) rather than
         * width + aspect-ratio: the ratio is a 6-decimal rounding of the
         * same division, and a few millionths of overflow would spill a
         * blank sheet after every page. The screen-only aspect-ratio
         * (preview proportions) must not leak into print. cqh typography
         * tracks the same box.
         *
         * Every declaration is !important: per CSS Scoping, unimportant
         * shadow ::slotted rules LOSE to the document context, so a page
         * section's authored inline style would silently beat this print
         * geometry. A model-authored height:100% did exactly that — the
         * percentage resolves as auto in the all-auto print ancestry, the
         * base rule's size containment turns auto into ZERO, and
         * overflow:hidden then paints nothing: a blank PDF with perfect
         * page boxes. At print the component's geometry is the design's
         * whole contract, so it must win over any authored sizing. */
        aspect-ratio: auto !important;
        width: var(--doc-page-w) !important;
        height: var(--doc-page-h) !important;
        overflow: hidden !important;
      }
      .paginated ::slotted(.page:not(:first-child)) {
        break-before: page !important;
        margin-top: 0 !important;
      }
    }
    .fit-mode .fit-box {
      width: calc(var(--doc-fit-w) * var(--doc-fit-scale));
      height: calc(var(--doc-fit-h) * var(--doc-fit-scale));
      margin: 0 auto;
      break-inside: avoid;
    }
    /* Monolithic at print: Blink slices a transform-scaled child at
     * fragmentainer boundaries mapped in UNSCALED layout coordinates
     * (transforms are paint-time), so the .fit box (authored size, e.g.
     * 1400x990) gets cut at the page's free block space and spills onto
     * a second sheet even though its SCALED footprint fits the page by
     * construction. overflow:hidden makes .fit-box a scroll container —
     * monolithic under fragmentation (css-break-3) — so the scaled
     * content prints atomically on one sheet. No clipping for content
     * within the authored box: .fit-box is calc-sized to exactly the
     * scaled footprint. (Content that bleeds past content-width/height
     * is clipped at the footprint — fit mode's contract; it previously
     * painted beyond it at print.) Print-only, so the screen rendering
     * keeps visible overflow for editor affordances.
     * The export path injects the same rule into frozen copies
     * (print-eval.ts om-print-fit-contain). The .fit-mode scope is
     * load-bearing: .fit-box wraps slotted content in EVERY mode, and an
     * unscoped overflow:hidden would make whole flowing documents
     * monolithic (one truncated sheet). overflow:hidden, never clip —
     * clip is not a scroll container, so not monolithic. */
    @media print {
      .fit-mode .fit-box { overflow: hidden; }
    }
    .fit-mode .fit {
      width: var(--doc-fit-w);
      height: var(--doc-fit-h);
      transform: scale(var(--doc-fit-scale));
      transform-origin: top left;
    }
    .frame td, .frame th { padding: 0; text-align: left; font-weight: inherit; }
    .hdr-space { height: var(--doc-hdr-h); }
    .ftr-space { height: var(--doc-ftr-h); }
    ::slotted([slot="header"]),
    ::slotted([slot="footer"]) { display: block; box-sizing: border-box; }
    @media print {
      :host { background: none; padding: 0; min-width: 0; min-height: 0; }
      .sheet {
        width: auto; margin: 0; box-shadow: none; border-radius: 0;
        padding: 0 var(--doc-page-margin);
      }
      /* The thead/tfoot spacers repeat on every page, so they carry the
       * vertical page margin (which the sheet's own padding cannot, since
       * that padding is consumed once on the first/last page). The running
       * header/footer are fixed inside that band. */
      /* The 0.35in is breathing room between a running header/footer and
       * the body; without one the spacer is exactly the page margin, so a
       * margin="0" full-bleed document gets truly full-bleed pages. */
      .hdr-space { height: max(var(--doc-page-margin), calc(var(--doc-hdr-h) + var(--doc-hdr-pad))); }
      .ftr-space { height: max(var(--doc-page-margin), calc(var(--doc-ftr-h) + var(--doc-ftr-pad))); }
      /* WebKit flowing documents: @page carries the vertical margin (see
       * _syncPrintPageRule), so the spacers keep only whatever a running
       * header/footer needs BEYOND it — page 1 would otherwise double its
       * top inset. Paginated sheets already zero their spacers above. */
      .sheet.wk-print:not(.paginated) .hdr-space { height: max(0px, calc(max(var(--doc-page-margin), calc(var(--doc-hdr-h) + var(--doc-hdr-pad))) - var(--doc-page-margin))); }
      .sheet.wk-print:not(.paginated) .ftr-space { height: max(0px, calc(max(var(--doc-page-margin), calc(var(--doc-ftr-h) + var(--doc-ftr-pad))) - var(--doc-page-margin))); }
      ::slotted([slot="header"]) {
        position: fixed; top: 0; left: 0; right: 0; margin: 0;
        padding: calc(var(--doc-page-margin) * 0.45) var(--doc-page-margin) 0;
      }
      ::slotted([slot="footer"]) {
        position: fixed; bottom: 0; left: 0; right: 0; margin: 0;
        padding: 0 var(--doc-page-margin) calc(var(--doc-page-margin) * 0.45);
      }
    }
  `;
  class DocPage extends HTMLElement {
    static get observedAttributes() {
      return ['size', 'width', 'height', 'margin', 'orientation', 'content-width', 'content-height'];
    }
    constructor() {
      super();
      this._root = this.attachShadow({
        mode: 'open'
      });
      this._mo = typeof MutationObserver === 'function' ? new MutationObserver(() => this._scheduleMeasure()) : null;
    }

    /** The named paper's [w, h], swapped when orientation="landscape".
     *  Only the named size swaps — explicit width/height are exact values
     *  the author already oriented. */
    _paperSize() {
      const named = PAPER[(this.getAttribute('size') || '').toLowerCase()] || PAPER.letter;
      const landscape = (this.getAttribute('orientation') || '').trim().toLowerCase() === 'landscape';
      return landscape ? [named[1], named[0]] : named;
    }
    get pageWidth() {
      return safeLen(this.getAttribute('width'), this._paperSize()[0]);
    }
    get pageHeight() {
      return safeLen(this.getAttribute('height'), this._paperSize()[1]);
    }
    get pageMargin() {
      return safeLen(this.getAttribute('margin'), '0.75in');
    }

    /** Scaled-fit mode's content box [w, h] as CSS lengths, or null when
     *  the mode is off (either attribute missing/invalid/zero — a partial
     *  declaration falls back to normal flow rather than guessing). */
    _contentFit() {
      const w = safeLen(this.getAttribute('content-width'), null);
      const h = safeLen(this.getAttribute('content-height'), null);
      if (!w || !h) return null;
      const wPx = toPx(w),
        hPx = toPx(h);
      return wPx > 0 && hPx > 0 ? [w, h, wPx, hPx] : null;
    }
    connectedCallback() {
      if (!this._sheet) this._render();
      this._syncSize();
      this._syncPrintPageRule();
      this._ensureTextWrapDefaults();
      this._ensureOwnsPrintMeta();
      this._syncFixedSizeMeta();
      this._syncPrintSizingMeta();
      if (this._mo) this._mo.observe(this, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true
      });
      this._onResize = () => this._scheduleMeasure();
      window.addEventListener('resize', this._onResize);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => this._scheduleMeasure());
      }
      this._scheduleMeasure();
    }
    disconnectedCallback() {
      window.removeEventListener('resize', this._onResize);
      if (this._mo) this._mo.disconnect();
      if (this._raf) {
        cancelAnimationFrame(this._raf);
        this._raf = null;
      }
      // Drop the head rules when the last doc-page leaves, so a deleted
      // document's @page geometry and text-wrap defaults can't apply to
      // whatever replaces it.
      const survivor = document.querySelector('doc-page');
      if (!survivor) {
        ['doc-page-print', 'doc-page-text-wrap', 'doc-page-owns-print', 'doc-page-fixed-size', 'doc-page-print-sizing'].forEach(id => {
          const tag = document.getElementById(id);
          if (tag) tag.remove();
        });
        // A live deck-stage deferred its own print-sizing meta to ours —
        // hand the page-global meta over so the deck isn't left unmarked.
        const deck = document.querySelector('deck-stage');
        if (deck && typeof deck._ensurePrintSizingMeta === 'function') {
          deck._ensurePrintSizingMeta();
        }
      } else {
        // A departed owner hands each page-global meta to whatever
        // doc-page remains (or it's removed).
        if (typeof survivor._syncFixedSizeMeta === 'function') {
          survivor._syncFixedSizeMeta();
        }
        if (typeof survivor._syncPrintSizingMeta === 'function') {
          survivor._syncPrintSizingMeta();
        }
      }
    }
    attributeChangedCallback() {
      if (!this._sheet) return;
      this._syncSize();
      this._syncPrintPageRule();
      this._syncFixedSizeMeta();
      this._syncPrintSizingMeta();
      this._scheduleMeasure();
    }
    _render() {
      this._root.innerHTML = `
        <style>${stylesheet}</style>
        <style id="vars"></style>
        <div class="sheet" data-screen-label="Document">
          <table class="frame" role="presentation">
            <thead><tr><th><div class="hdr-space"><slot name="header"></slot></div></th></tr></thead>
            <tbody><tr><td class="body"><div class="fit-box"><div class="fit"><slot></slot></div></div></td></tr></tbody>
            <tfoot><tr><td><div class="ftr-space"><slot name="footer"></slot></div></td></tr></tfoot>
          </table>
        </div>`;
      this._sheet = this._root.querySelector('.sheet');
      this._vars = this._root.getElementById('vars');
    }

    /** Runtime sizing lives in a shadow <style> :host rule, never on the
     *  light-DOM host element, so serialize-persist can't write it back. */
    _syncSize(hdrH, ftrH) {
      // Scaled-fit mode: content at its authored size, scaled onto the
      // printable area (page minus margins on both axes). The factor is a
      // plain number var so calc(length * number) stays valid; 4 decimals
      // keeps the shadow style stable across re-measures. Upscaling is
      // allowed — print transforms are vector, so text and CSS stay crisp
      // (raster images soften, which the catalog bullet warns about).
      const fit = this._contentFit();
      let fitVars = '';
      if (fit) {
        const marginPx = toPx(this.pageMargin) || 0;
        const availW = toPx(this.pageWidth) - 2 * marginPx;
        const availH = toPx(this.pageHeight) - 2 * marginPx;
        const scale = Math.min(availW / fit[2], availH / fit[3]);
        if (scale > 0 && Number.isFinite(scale)) {
          fitVars = '--doc-fit-w:' + fit[0] + ';' + '--doc-fit-h:' + fit[1] + ';' + '--doc-fit-scale:' + scale.toFixed(4) + ';';
        }
      }
      this._sheet.classList.toggle('fit-mode', !!fitVars);
      // Numeric w/h ratio for the paginated page cards' aspect-ratio —
      // aspect-ratio takes a number, not a length ratio, so compute it
      // here (CSS length division isn't portable). 6 decimals keeps the
      // shadow style stable across re-syncs.
      const arW = toPx(this.pageWidth);
      const arH = toPx(this.pageHeight);
      const ar = arW > 0 && arH > 0 ? (arW / arH).toFixed(6) : '0.772727';
      this._vars.textContent = ':host{' + fitVars + '--doc-page-ar:' + ar + ';' + '--doc-page-w:' + this.pageWidth + ';' + '--doc-page-h:' + this.pageHeight + ';' + '--doc-page-margin:' + this.pageMargin + ';' + '--doc-hdr-h:' + (hdrH || 0) + 'px;' + '--doc-ftr-h:' + (ftrH || 0) + 'px;' + '--doc-hdr-pad:' + (hdrH ? '0.35in' : '0px') + ';' + '--doc-ftr-pad:' + (ftrH ? '0.35in' : '0px') + '}';
    }

    /** @page is a no-op inside shadow DOM, so the rule lives in <head>.
     *  Re-appended on every sync so it stays last in source order — the
     *  @page cascade is source-order per descriptor, so this rule wins
     *  over any other @page rule in the document.
     *
     *  The @page SIZE is pinned where the page box IS part of the design:
     *  explicit-fixed-size mode (width + height authored), scaled-fit
     *  mode (the named sheet the fit targets), and explicit pagination
     *  (the named size the cards share — so card and sheet agree on
     *  every print path, and the export path's chosen paper overrides
     *  BOTH with one later rule). For FLOWING documents no paper size is
     *  emitted at all — the true size comes from the user's preference,
     *  injected by the export path or chosen in the print dialog — so a
     *  flowing document never fights the paper it lands on.
     *  margin: 0 is emitted in every mode: it leaves Chrome no margin box
     *  to draw its date/URL/page-count header in, and the visual margin
     *  lives on the sheet's own padding. */
    _syncPrintPageRule() {
      const id = 'doc-page-print';
      let tag = document.getElementById(id);
      if (!tag) {
        tag = document.createElement('style');
        tag.id = id;
      }
      document.head.appendChild(tag);
      // Three print-geometry regimes:
      // - true-size: the page IS the design — pin its exact size.
      // - scaled-fit (content-width/height): the fit factor is computed
      //   against the NAMED paper's printable area, so that paper must
      //   stay pinned or the scaled content overflows a smaller sheet
      //   (the export path re-fits and re-pins at print time on top).
      // - default modes: no paper size — but landscape still needs the
      //   paper-agnostic 'size: landscape' keyword, because the size
      //   descriptor is what carries orientation; without it a landscape
      //   document prints portrait whenever nothing injects a size.
      const landscape = (this.getAttribute('orientation') || '').trim().toLowerCase() === 'landscape';
      // Explicit pagination pins the page box to the SAME values that
      // size the cards (the named size by default, the export path's
      // chosen paper when its later rule overrides both) — card and
      // sheet agree on every print path, and a mismatched real paper
      // shrinks-to-fit in the dialog instead of clipping a Letter card
      // on A4. Declared before the paginated read below so both derive
      // from one check.
      const paginatedNow = this.querySelector(':scope > .page') !== null;
      const sizeDescriptor = this._trueSizePx() ? 'size: ' + this.pageWidth + ' ' + this.pageHeight + '; ' : this._contentFit() ? 'size: ' + this.pageWidth + ' ' + this.pageHeight + '; ' : paginatedNow ? 'size: ' + this.pageWidth + ' ' + this.pageHeight + '; ' : landscape ? 'size: landscape; ' : '';
      // WebKit never repeats the thead/tfoot spacers that carry a flowing
      // document's vertical page margins (see WK_PRINT above), so pages
      // after the first print edge-to-edge there. Carry the VERTICAL
      // margins on @page for WebKit instead, and the shadow print CSS
      // trims the first-page spacers by the same amount (.sheet.wk-print
      // rules). Horizontal inset stays on the sheet's own padding in
      // every engine. Blink keeps margin: 0 (a nonzero margin there
      // re-opens the box Chrome draws its header furniture in). One cost,
      // learned in testing: Safari's own date/URL headers are a USER
      // dialog setting ("Print headers and footers") that renders in the
      // margin area when room exists — margin: 0 only suppressed it by
      // leaving no room, and no CSS controls it. The export dialog's
      // Safari guide teaches turning the setting off for flowing
      // documents. Explicitly paginated and fixed-size documents keep
      // margin: 0 everywhere: their pages ARE the sheet.
      const wkFlowing = WK_PRINT && !paginatedNow && !this._trueSizePx() && !this._contentFit();
      const marginDescriptor = wkFlowing ? 'margin: ' + this.pageMargin + ' 0; ' : 'margin: 0; ';
      // Shadow-internal marker (never serialized), kept in lockstep with
      // the @page decision above: the print CSS trims the first-page
      // spacers ONLY while @page actually carries the margins — a
      // true-size or scaled-fit sheet keeps margin: 0 and must keep its
      // spacers too. Re-synced here so attribute changes and pagination
      // flips move both together.
      if (this._sheet) this._sheet.classList.toggle('wk-print', wkFlowing);
      tag.textContent = '@page { ' + sizeDescriptor + marginDescriptor + '} ' + '@media print { html, body { margin: 0 !important; padding: 0 !important; background: none !important; height: auto !important; overflow: visible !important; } ' + 'h1,h2,h3,h4,h5,h6 { break-after: avoid; } ' + 'figure,pre,blockquote,img,svg,tr { break-inside: avoid; } ' + 'p,li { orphans: 3; widows: 3; } ' + '* { -webkit-print-color-adjust: exact; print-color-adjust: exact; ' + 'backdrop-filter: none !important; -webkit-backdrop-filter: none !important; } ' + '*, *::before, *::after { animation-delay: -99s !important; animation-duration: .001s !important; ' + 'animation-iteration-count: 1 !important; animation-fill-mode: both !important; ' + 'animation-play-state: running !important; transition-duration: 0s !important; } }';
    }

    /** Typographic defaults for document text: balance headings, avoid
     *  widowed/orphaned words in body copy (browsers without text-wrap
     *  support drop the declarations). Zero-specificity via :where() so
     *  any text-wrap authored on those elements wins; document-level so the
     *  rules reach the slotted (light DOM) content — shadow styles can't.
     *  data-omelette-injected marks the tag for the host editor to strip
     *  at serialize, so it is never written back as authored source. */
    _ensureTextWrapDefaults() {
      if (document.getElementById('doc-page-text-wrap')) return;
      const tag = document.createElement('style');
      tag.id = 'doc-page-text-wrap';
      tag.setAttribute('data-omelette-injected', '');
      tag.textContent = ':where(h1,h2,h3,h4,h5,h6){text-wrap:balance}' + ':where(p,li,blockquote,figcaption){text-wrap:pretty}';
      document.head.appendChild(tag);
    }

    /** Declares that this document owns its print CSS. The instant-PDF
     *  export checks for the meta by NAME PRESENCE alone (content is
     *  ignored) and skips its automatic print-CSS injections, so the
     *  component's @page geometry is never overridden by a heuristic.
     *  data-omelette-injected keeps it out of serialized source. */
    _ensureOwnsPrintMeta() {
      if (document.getElementById('doc-page-owns-print')) return;
      const tag = document.createElement('meta');
      tag.id = 'doc-page-owns-print';
      tag.name = 'omelette-owns-print';
      tag.content = 'true';
      tag.setAttribute('data-omelette-injected', '');
      document.head.appendChild(tag);
    }

    /** This page's valid true-size page box (explicit width AND height)
     *  as [w, h] px ints, or null when the mode is off. */
    _trueSizePx() {
      if (!safeLen(this.getAttribute('width'), null) || !safeLen(this.getAttribute('height'), null)) return null;
      const w = Math.round(toPx(this.pageWidth));
      const h = Math.round(toPx(this.pageHeight));
      return w > 0 && h > 0 ? [w, h] : null;
    }

    /** True-size pages (explicit width AND height) also declare the page
     *  box as the preview size: the in-app preview reads
     *  meta[name="omelette-fixed-size"] (content "W,H" in px ints) and
     *  scales the sheet into view — without it an 18in poster previews at
     *  true size with scrollbars. Never overrides an author-set meta
     *  (only the component's own id is managed). The meta is page-global
     *  while doc-page instances are not, so every sync recomputes the
     *  page-wide owner — the first connected true-size doc-page — and a
     *  non-true-size sibling's sync can never delete the owner's meta.
     *  Removed when no true-size page remains (the owner's disconnect
     *  re-syncs via any survivor) or when an author-set meta exists. */
    _syncFixedSizeMeta() {
      const id = 'doc-page-fixed-size';
      const own = document.getElementById(id);
      const authored = document.querySelector('meta[name="omelette-fixed-size"]:not([data-omelette-injected])');
      // The page-wide owner, not this instance: an upgraded true-size page
      // anywhere in the document keeps the meta alive and sized.
      let box = null;
      for (const el of document.querySelectorAll('doc-page')) {
        box = typeof el._trueSizePx === 'function' ? el._trueSizePx() : null;
        if (box) break;
      }
      if (!box || authored) {
        if (own) own.remove();
        return;
      }
      const tag = own || document.createElement('meta');
      tag.id = id;
      tag.name = 'omelette-fixed-size';
      tag.content = box[0] + ',' + box[1];
      tag.setAttribute('data-omelette-injected', '');
      if (!own) document.head.appendChild(tag);
    }

    /** This page's print-sizing mode: 'fixed' when an explicit width AND
     *  height are authored (the page is the design's own size), else the
     *  default paper in the authored orientation. */
    _printSizingMode() {
      if (this._trueSizePx()) return 'fixed';
      const landscape = (this.getAttribute('orientation') || '').trim().toLowerCase() === 'landscape';
      return landscape ? 'default-landscape' : 'default-portrait';
    }

    /** Announces the print-sizing mode to the host app:
     *  meta[name="omelette-print-sizing"] with content 'default-portrait',
     *  'default-landscape', or 'fixed' (fixed pages also carry the
     *  omelette-fixed-size meta with the page box in px). The export path
     *  probes it to decide what true paper size to inject at print time —
     *  in the default modes the component emits no paper size of its own.
     *  Same page-global ownership rules as the fixed-size meta above:
     *  first connected doc-page owns it, an authored meta is never
     *  overridden, removed when no doc-page remains. */
    _syncPrintSizingMeta() {
      const id = 'doc-page-print-sizing';
      const own = document.getElementById(id);
      const authored = document.querySelector('meta[name="omelette-print-sizing"]:not([data-omelette-injected])');
      // A fixed page wins outright (mirroring the fixed-size loop above,
      // so the two metas can never contradict each other in a mixed
      // multi-page document); otherwise the first page's mode holds.
      let mode = null;
      for (const el of document.querySelectorAll('doc-page')) {
        if (typeof el._printSizingMode !== 'function') continue;
        const m = el._printSizingMode();
        if (m === 'fixed') {
          mode = m;
          break;
        }
        if (mode === null) mode = m;
      }
      if (!mode || authored) {
        if (own) own.remove();
        return;
      }
      // A deck-stage that connected first injected its own meta and
      // defers to any existing one — take it over, or the document ends
      // up with two conflicting injected metas (a doc-page page is the
      // document; the deck re-ensures its meta if every doc-page leaves).
      const deckMeta = document.getElementById('deck-stage-print-sizing');
      if (deckMeta) deckMeta.remove();
      const tag = own || document.createElement('meta');
      tag.id = id;
      tag.name = 'omelette-print-sizing';
      tag.content = mode;
      tag.setAttribute('data-omelette-injected', '');
      if (!own) document.head.appendChild(tag);
    }
    _scheduleMeasure() {
      if (this._raf) return;
      this._raf = requestAnimationFrame(() => {
        this._raf = null;
        this._measure();
      });
    }

    /** Slot heights feed the print spacers (--doc-hdr-h / --doc-ftr-h), so
     *  they re-measure on content mutation, resize, and font load. The
     *  same pass detects explicit pagination (direct .page children) and
     *  toggles the sheet between the flowing-document card and the
     *  page-per-card stack — content edits can add or remove pages at any
     *  time, so this tracks the same mutations the measurement does. */
    _measure() {
      const hdr = this.querySelector(':scope > [slot="header"]');
      const ftr = this.querySelector(':scope > [slot="footer"]');
      const wasPaginated = this._sheet.classList.contains('paginated');
      this._sheet.classList.toggle('paginated', this.querySelector(':scope > .page') !== null);
      // The WebKit @page margin is flowing-only, so a pagination flip
      // must re-emit the rule (content edits can add or remove .page
      // sections at any time).
      if (this._sheet.classList.contains('paginated') !== wasPaginated) {
        this._syncPrintPageRule();
      }
      this._syncSize(hdr ? hdr.offsetHeight : 0, ftr ? ftr.offsetHeight : 0);
    }
  }
  if (!customElements.get('doc-page')) {
    customElements.define('doc-page', DocPage);
  }
})();
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/mobile/doc-page.js", error: String((e && e.message) || e) }); }

// ui_kits/mobile/ios-frame.jsx
try { (() => {
// @ds-adherence-ignore -- omelette starter scaffold (raw elements/hex/px by design)
// Copied omelette starter. Re-running copy_starter_component with this kind overwrites this file with the latest version (page content is unaffected).

/* BEGIN USAGE */
// iOS.jsx — Simplified iOS 26 (Liquid Glass) device frame
// Based on the iOS 26 UI Kit + Figma status bar spec. No assets, no deps.
// Exports (to window): IOSDevice, IOSStatusBar, IOSNavBar, IOSGlassPill, IOSList, IOSListRow, IOSKeyboard
//
// Usage — wrap your screen content in <IOSDevice> to get the bezel, status bar
// and home indicator (props: title, dark, keyboard):
//
//   <IOSDevice title="Settings">
//     ...your screen content...
//   </IOSDevice>
//   <IOSDevice dark title="Search" keyboard>…</IOSDevice>
/* END USAGE */

// ─────────────────────────────────────────────────────────────
// Status bar
// ─────────────────────────────────────────────────────────────
function IOSStatusBar({
  dark = false,
  time = '9:41'
}) {
  const c = dark ? '#fff' : '#000';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 154,
      alignItems: 'center',
      justifyContent: 'center',
      padding: '21px 24px 19px',
      boxSizing: 'border-box',
      position: 'relative',
      zIndex: 20,
      width: '100%'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      height: 22,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      paddingTop: 1.5
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: '-apple-system, "SF Pro", system-ui',
      fontWeight: 590,
      fontSize: 17,
      lineHeight: '22px',
      color: c
    }
  }, time)), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      height: 22,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      paddingTop: 1,
      paddingRight: 1
    }
  }, /*#__PURE__*/React.createElement("svg", {
    width: "19",
    height: "12",
    viewBox: "0 0 19 12"
  }, /*#__PURE__*/React.createElement("rect", {
    x: "0",
    y: "7.5",
    width: "3.2",
    height: "4.5",
    rx: "0.7",
    fill: c
  }), /*#__PURE__*/React.createElement("rect", {
    x: "4.8",
    y: "5",
    width: "3.2",
    height: "7",
    rx: "0.7",
    fill: c
  }), /*#__PURE__*/React.createElement("rect", {
    x: "9.6",
    y: "2.5",
    width: "3.2",
    height: "9.5",
    rx: "0.7",
    fill: c
  }), /*#__PURE__*/React.createElement("rect", {
    x: "14.4",
    y: "0",
    width: "3.2",
    height: "12",
    rx: "0.7",
    fill: c
  })), /*#__PURE__*/React.createElement("svg", {
    width: "17",
    height: "12",
    viewBox: "0 0 17 12"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M8.5 3.2C10.8 3.2 12.9 4.1 14.4 5.6L15.5 4.5C13.7 2.7 11.2 1.5 8.5 1.5C5.8 1.5 3.3 2.7 1.5 4.5L2.6 5.6C4.1 4.1 6.2 3.2 8.5 3.2Z",
    fill: c
  }), /*#__PURE__*/React.createElement("path", {
    d: "M8.5 6.8C9.9 6.8 11.1 7.3 12 8.2L13.1 7.1C11.8 5.9 10.2 5.1 8.5 5.1C6.8 5.1 5.2 5.9 3.9 7.1L5 8.2C5.9 7.3 7.1 6.8 8.5 6.8Z",
    fill: c
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "8.5",
    cy: "10.5",
    r: "1.5",
    fill: c
  })), /*#__PURE__*/React.createElement("svg", {
    width: "27",
    height: "13",
    viewBox: "0 0 27 13"
  }, /*#__PURE__*/React.createElement("rect", {
    x: "0.5",
    y: "0.5",
    width: "23",
    height: "12",
    rx: "3.5",
    stroke: c,
    strokeOpacity: "0.35",
    fill: "none"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "2",
    y: "2",
    width: "20",
    height: "9",
    rx: "2",
    fill: c
  }), /*#__PURE__*/React.createElement("path", {
    d: "M25 4.5V8.5C25.8 8.2 26.5 7.2 26.5 6.5C26.5 5.8 25.8 4.8 25 4.5Z",
    fill: c,
    fillOpacity: "0.4"
  }))));
}

// ─────────────────────────────────────────────────────────────
// Liquid glass pill — blur + tint + shine
// ─────────────────────────────────────────────────────────────
function IOSGlassPill({
  children,
  dark = false,
  style = {}
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      height: 44,
      minWidth: 44,
      borderRadius: 9999,
      position: 'relative',
      overflow: 'hidden',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: dark ? '0 2px 6px rgba(0,0,0,0.35), 0 6px 16px rgba(0,0,0,0.2)' : '0 1px 3px rgba(0,0,0,0.07), 0 3px 10px rgba(0,0,0,0.06)',
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      borderRadius: 9999,
      backdropFilter: 'blur(12px) saturate(180%)',
      WebkitBackdropFilter: 'blur(12px) saturate(180%)',
      background: dark ? 'rgba(120,120,128,0.28)' : 'rgba(255,255,255,0.5)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      borderRadius: 9999,
      boxShadow: dark ? 'inset 1.5px 1.5px 1px rgba(255,255,255,0.15), inset -1px -1px 1px rgba(255,255,255,0.08)' : 'inset 1.5px 1.5px 1px rgba(255,255,255,0.7), inset -1px -1px 1px rgba(255,255,255,0.4)',
      border: dark ? '0.5px solid rgba(255,255,255,0.15)' : '0.5px solid rgba(0,0,0,0.06)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      zIndex: 1,
      display: 'flex',
      alignItems: 'center',
      padding: '0 4px'
    }
  }, children));
}

// ─────────────────────────────────────────────────────────────
// Navigation bar — glass pills + large title
// ─────────────────────────────────────────────────────────────
function IOSNavBar({
  title = 'Title',
  dark = false,
  trailingIcon = true
}) {
  const muted = dark ? 'rgba(255,255,255,0.6)' : '#404040';
  const text = dark ? '#fff' : '#000';
  const pillIcon = content => /*#__PURE__*/React.createElement(IOSGlassPill, {
    dark: dark
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 36,
      height: 36,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, content));
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
      paddingTop: 62,
      paddingBottom: 10,
      position: 'relative',
      zIndex: 5
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 16px'
    }
  }, pillIcon(/*#__PURE__*/React.createElement("svg", {
    width: "12",
    height: "20",
    viewBox: "0 0 12 20",
    fill: "none",
    style: {
      marginLeft: -1
    }
  }, /*#__PURE__*/React.createElement("path", {
    d: "M10 2L2 10l8 8",
    stroke: muted,
    strokeWidth: "2.5",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }))), trailingIcon && pillIcon(/*#__PURE__*/React.createElement("svg", {
    width: "22",
    height: "6",
    viewBox: "0 0 22 6"
  }, /*#__PURE__*/React.createElement("circle", {
    cx: "3",
    cy: "3",
    r: "2.5",
    fill: muted
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "11",
    cy: "3",
    r: "2.5",
    fill: muted
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "19",
    cy: "3",
    r: "2.5",
    fill: muted
  })))), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 16px',
      fontFamily: '-apple-system, system-ui',
      fontSize: 34,
      fontWeight: 700,
      lineHeight: '41px',
      color: text,
      letterSpacing: 0.4
    }
  }, title));
}

// ─────────────────────────────────────────────────────────────
// Grouped list (inset card, r:26) + row (52px)
// ─────────────────────────────────────────────────────────────
function IOSListRow({
  title,
  detail,
  icon,
  chevron = true,
  isLast = false,
  dark = false
}) {
  const text = dark ? '#fff' : '#000';
  const sec = dark ? 'rgba(235,235,245,0.6)' : 'rgba(60,60,67,0.6)';
  const ter = dark ? 'rgba(235,235,245,0.3)' : 'rgba(60,60,67,0.3)';
  const sep = dark ? 'rgba(84,84,88,0.65)' : 'rgba(60,60,67,0.12)';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      minHeight: 52,
      padding: '0 16px',
      position: 'relative',
      fontFamily: '-apple-system, system-ui',
      fontSize: 17,
      letterSpacing: -0.43
    }
  }, icon && /*#__PURE__*/React.createElement("div", {
    style: {
      width: 30,
      height: 30,
      borderRadius: 7,
      background: icon,
      marginRight: 12,
      flexShrink: 0
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      color: text
    }
  }, title), detail && /*#__PURE__*/React.createElement("span", {
    style: {
      color: sec,
      marginRight: 6
    }
  }, detail), chevron && /*#__PURE__*/React.createElement("svg", {
    width: "8",
    height: "14",
    viewBox: "0 0 8 14",
    style: {
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("path", {
    d: "M1 1l6 6-6 6",
    stroke: ter,
    strokeWidth: "2",
    fill: "none",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  })), !isLast && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      bottom: 0,
      right: 0,
      left: icon ? 58 : 16,
      height: 0.5,
      background: sep
    }
  }));
}
function IOSList({
  header,
  children,
  dark = false
}) {
  const hc = dark ? 'rgba(235,235,245,0.6)' : 'rgba(60,60,67,0.6)';
  const bg = dark ? '#1C1C1E' : '#fff';
  return /*#__PURE__*/React.createElement("div", null, header && /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: '-apple-system, system-ui',
      fontSize: 13,
      color: hc,
      textTransform: 'uppercase',
      padding: '8px 36px 6px',
      letterSpacing: -0.08
    }
  }, header), /*#__PURE__*/React.createElement("div", {
    style: {
      background: bg,
      borderRadius: 26,
      margin: '0 16px',
      overflow: 'hidden'
    }
  }, children));
}

// ─────────────────────────────────────────────────────────────
// Device frame
// ─────────────────────────────────────────────────────────────
function IOSDevice({
  children,
  width = 402,
  height = 874,
  dark = false,
  title,
  keyboard = false
}) {
  return (
    /*#__PURE__*/
    // data-om-starter: inert presence marker — Claude Design's starter-usage
    // probe reads it; it renders nothing. Keep it on this root element.
    React.createElement("div", {
      "data-om-starter": "ios-frame",
      style: {
        width,
        height,
        borderRadius: 48,
        overflow: 'hidden',
        position: 'relative',
        background: dark ? '#000' : '#F2F2F7',
        boxShadow: '0 40px 80px rgba(0,0,0,0.18), 0 0 0 1px rgba(0,0,0,0.12)',
        fontFamily: '-apple-system, system-ui, sans-serif',
        WebkitFontSmoothing: 'antialiased'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        position: 'absolute',
        top: 11,
        left: '50%',
        transform: 'translateX(-50%)',
        width: 126,
        height: 37,
        borderRadius: 24,
        background: '#000',
        zIndex: 50
      }
    }), /*#__PURE__*/React.createElement("div", {
      style: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 10
      }
    }, /*#__PURE__*/React.createElement(IOSStatusBar, {
      dark: dark
    })), /*#__PURE__*/React.createElement("div", {
      style: {
        height: '100%',
        display: 'flex',
        flexDirection: 'column'
      }
    }, title !== undefined && /*#__PURE__*/React.createElement(IOSNavBar, {
      title: title,
      dark: dark
    }), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1,
        overflow: 'auto'
      }
    }, children), keyboard && /*#__PURE__*/React.createElement(IOSKeyboard, {
      dark: dark
    })), /*#__PURE__*/React.createElement("div", {
      style: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 60,
        height: 34,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-end',
        paddingBottom: 8,
        pointerEvents: 'none'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        width: 139,
        height: 5,
        borderRadius: 100,
        background: dark ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.25)'
      }
    })))
  );
}

// ─────────────────────────────────────────────────────────────
// Keyboard — iOS 26 liquid glass
// ─────────────────────────────────────────────────────────────
function IOSKeyboard({
  dark = false
}) {
  const glyph = dark ? 'rgba(255,255,255,0.7)' : '#595959';
  const sugg = dark ? 'rgba(255,255,255,0.6)' : '#333';
  const keyBg = dark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.85)';

  // special-key icons
  const icons = {
    shift: /*#__PURE__*/React.createElement("svg", {
      width: "19",
      height: "17",
      viewBox: "0 0 19 17"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M9.5 1L1 9.5h4.5V16h8V9.5H18L9.5 1z",
      fill: glyph
    })),
    del: /*#__PURE__*/React.createElement("svg", {
      width: "23",
      height: "17",
      viewBox: "0 0 23 17"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M7 1h13a2 2 0 012 2v11a2 2 0 01-2 2H7l-6-7.5L7 1z",
      fill: "none",
      stroke: glyph,
      strokeWidth: "1.6",
      strokeLinejoin: "round"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M10 5l7 7M17 5l-7 7",
      stroke: glyph,
      strokeWidth: "1.6",
      strokeLinecap: "round"
    })),
    ret: /*#__PURE__*/React.createElement("svg", {
      width: "20",
      height: "14",
      viewBox: "0 0 20 14"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M18 1v6H4m0 0l4-4M4 7l4 4",
      fill: "none",
      stroke: "#fff",
      strokeWidth: "1.8",
      strokeLinecap: "round",
      strokeLinejoin: "round"
    }))
  };
  const key = (content, {
    w,
    flex,
    ret,
    fs = 25,
    k
  } = {}) => /*#__PURE__*/React.createElement("div", {
    key: k,
    style: {
      height: 42,
      borderRadius: 8.5,
      flex: flex ? 1 : undefined,
      width: w,
      minWidth: 0,
      background: ret ? '#08f' : keyBg,
      boxShadow: '0 1px 0 rgba(0,0,0,0.075)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: '-apple-system, "SF Compact", system-ui',
      fontSize: fs,
      fontWeight: 458,
      color: ret ? '#fff' : glyph
    }
  }, content);
  const row = (keys, pad = 0) => /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6.5,
      justifyContent: 'center',
      padding: `0 ${pad}px`
    }
  }, keys.map(l => key(l, {
    flex: true,
    k: l
  })));
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      zIndex: 15,
      borderRadius: 27,
      overflow: 'hidden',
      padding: '11px 0 2px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      boxShadow: dark ? '0 -2px 20px rgba(0,0,0,0.09)' : '0 -1px 6px rgba(0,0,0,0.018), 0 -3px 20px rgba(0,0,0,0.012)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      borderRadius: 27,
      backdropFilter: 'blur(12px) saturate(180%)',
      WebkitBackdropFilter: 'blur(12px) saturate(180%)',
      background: dark ? 'rgba(120,120,128,0.14)' : 'rgba(255,255,255,0.25)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      borderRadius: 27,
      boxShadow: dark ? 'inset 1.5px 1.5px 1px rgba(255,255,255,0.15)' : 'inset 1.5px 1.5px 1px rgba(255,255,255,0.7), inset -1px -1px 1px rgba(255,255,255,0.4)',
      border: dark ? '0.5px solid rgba(255,255,255,0.15)' : '0.5px solid rgba(0,0,0,0.06)',
      pointerEvents: 'none'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 20,
      alignItems: 'center',
      padding: '8px 22px 13px',
      width: '100%',
      boxSizing: 'border-box',
      position: 'relative'
    }
  }, ['"The"', 'the', 'to'].map((w, i) => /*#__PURE__*/React.createElement(React.Fragment, {
    key: i
  }, i > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      width: 1,
      height: 25,
      background: '#ccc',
      opacity: 0.3
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      textAlign: 'center',
      fontFamily: '-apple-system, system-ui',
      fontSize: 17,
      color: sugg,
      letterSpacing: -0.43,
      lineHeight: '22px'
    }
  }, w)))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 13,
      padding: '0 6.5px',
      width: '100%',
      boxSizing: 'border-box',
      position: 'relative'
    }
  }, row(['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p']), row(['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'], 20), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 14.25,
      alignItems: 'center'
    }
  }, key(icons.shift, {
    w: 45,
    k: 'shift'
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6.5,
      flex: 1
    }
  }, ['z', 'x', 'c', 'v', 'b', 'n', 'm'].map(l => key(l, {
    flex: true,
    k: l
  }))), key(icons.del, {
    w: 45,
    k: 'del'
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      alignItems: 'center'
    }
  }, key('ABC', {
    w: 92.25,
    fs: 18,
    k: 'abc'
  }), key('', {
    flex: true,
    k: 'space'
  }), key(icons.ret, {
    w: 92.25,
    ret: true,
    k: 'ret'
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      height: 56,
      width: '100%',
      position: 'relative'
    }
  }));
}
Object.assign(window, {
  IOSDevice,
  IOSStatusBar,
  IOSNavBar,
  IOSGlassPill,
  IOSList,
  IOSListRow,
  IOSKeyboard
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/mobile/ios-frame.jsx", error: String((e && e.message) || e) }); }

// ui_kits/mobile/screens.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
// Mobile buyer screens: Home, Detail, Checkout, Orders
function MHeader({
  title,
  onBack,
  right
}) {
  const {
    IconButton
  } = window.MASM;
  return /*#__PURE__*/React.createElement("header", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 4,
      padding: '4px 8px',
      background: 'var(--surface-card)',
      borderBottom: '1px solid var(--border-default)',
      minHeight: 52
    }
  }, onBack && /*#__PURE__*/React.createElement(IconButton, {
    icon: "arrow-left",
    label: "Quay l\u1EA1i",
    onClick: onBack
  }), /*#__PURE__*/React.createElement("h1", {
    style: {
      flex: 1,
      margin: 0,
      padding: onBack ? 0 : '0 8px',
      font: 'var(--type-title)',
      color: 'var(--text-strong)'
    }
  }, title), right);
}
function MHome({
  onOpen,
  saved,
  toggleSave
}) {
  const {
    Input,
    ListingCard,
    Button,
    IconButton
  } = window.MASM;
  const [cat, setCat] = React.useState('all');
  const list = MASM_LISTINGS.filter(l => cat === 'all' || l.cat === cat);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      paddingBottom: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '8px 16px 12px',
      background: 'var(--surface-card)',
      borderBottom: '1px solid var(--border-default)',
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      font: '800 22px/1 var(--font-sans)',
      letterSpacing: '-0.03em',
      color: 'var(--teal-700)'
    }
  }, "MASM"), /*#__PURE__*/React.createElement(IconButton, {
    icon: "message-circle",
    label: "Tin nh\u1EAFn"
  }), /*#__PURE__*/React.createElement(IconButton, {
    icon: "bell",
    label: "Th\xF4ng b\xE1o"
  })), /*#__PURE__*/React.createElement(Input, {
    icon: "search",
    placeholder: "T\xECm xe \u0111\u1EA1p, m\xE1y \u1EA3nh, s\xE1ch\u2026",
    "aria-label": "T\xECm ki\u1EBFm"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      overflowX: 'auto',
      padding: '0 16px',
      scrollbarWidth: 'none'
    }
  }, MASM_CATEGORIES.map(c => /*#__PURE__*/React.createElement(Button, {
    key: c.value,
    size: "sm",
    icon: c.icon,
    variant: cat === c.value ? 'primary' : 'secondary',
    onClick: () => setCat(c.value),
    "aria-pressed": cat === c.value,
    style: {
      borderRadius: 999
    }
  }, c.label))), /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: '4px 16px 0',
      font: 'var(--type-title)',
      color: 'var(--text-strong)'
    }
  }, "G\u1EE3i \xFD cho b\u1EA1n"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(2,minmax(0,1fr))',
      gap: 10,
      padding: '0 16px'
    }
  }, list.map(l => /*#__PURE__*/React.createElement(ListingCard, _extends({
    key: l.id
  }, l, {
    placeholderIcon: l.icon,
    saved: saved.includes(l.id),
    onSave: () => toggleSave(l.id),
    onClick: () => onOpen(l.id)
  })))));
}
function MDetail({
  id,
  onBack,
  onBuy,
  saved,
  toggleSave
}) {
  const {
    Icon,
    IconButton,
    Price,
    Badge,
    Card,
    Button
  } = window.MASM;
  const l = MASM_LISTINGS.find(x => x.id === id);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      height: '100%'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      overflow: 'auto'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      aspectRatio: '1',
      background: 'var(--surface-sunken)',
      display: 'grid',
      placeItems: 'center',
      color: 'var(--sand-400)'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: l.icon,
    size: 72
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: 8,
      left: 8,
      right: 8,
      display: 'flex',
      justifyContent: 'space-between'
    }
  }, /*#__PURE__*/React.createElement(IconButton, {
    icon: "arrow-left",
    label: "Quay l\u1EA1i",
    float: true,
    onClick: onBack
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement(IconButton, {
    icon: "share-2",
    label: "Chia s\u1EBB",
    float: true
  }), /*#__PURE__*/React.createElement(IconButton, {
    icon: "heart",
    label: "L\u01B0u tin",
    float: true,
    pressed: saved.includes(id),
    onClick: () => toggleSave(id)
  }))), /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      bottom: 10,
      right: 10
    }
  }, /*#__PURE__*/React.createElement(Badge, {
    tone: "solid",
    size: "sm"
  }, "1/5"))), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 16,
      display: 'flex',
      flexDirection: 'column',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement(Price, {
    value: l.price,
    original: l.original,
    size: "lg"
  }), /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      font: '600 18px/1.4 var(--font-sans)',
      color: 'var(--text-strong)'
    }
  }, l.title), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      alignItems: 'center',
      font: 'var(--type-body-sm)',
      color: 'var(--text-muted)'
    }
  }, /*#__PURE__*/React.createElement(Badge, {
    tone: "primary"
  }, l.condition), /*#__PURE__*/React.createElement(Icon, {
    name: "map-pin",
    size: 14
  }), l.location, " \xB7 ", l.postedAt), /*#__PURE__*/React.createElement(Card, {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 44,
      height: 44,
      borderRadius: '50%',
      background: 'var(--teal-100)',
      color: 'var(--teal-800)',
      display: 'grid',
      placeItems: 'center',
      font: '700 16px/1 var(--font-sans)'
    }
  }, l.seller[0]), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      font: 'var(--type-title)',
      color: 'var(--text-strong)'
    }
  }, l.seller), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 4,
      font: '400 13px/1.3 var(--font-sans)',
      color: 'var(--text-muted)'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "star",
    size: 14,
    style: {
      color: 'var(--teal-500)'
    }
  }), l.rating, " \xB7 ", l.sales, " \u0111\xE3 b\xE1n \xB7 ", /*#__PURE__*/React.createElement(Icon, {
    name: "badge-check",
    size: 14,
    style: {
      color: 'var(--primary)'
    }
  }), "\u0110\xE3 x\xE1c minh"))), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: '0 0 6px',
      font: 'var(--type-title)',
      color: 'var(--text-strong)'
    }
  }, "M\xF4 t\u1EA3"), /*#__PURE__*/React.createElement("p", {
    style: {
      margin: 0,
      font: 'var(--type-body-sm)',
      lineHeight: 1.6
    }
  }, l.desc)), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: 12,
      borderRadius: 'var(--radius-md)',
      background: 'var(--primary-soft)',
      color: 'var(--primary-text)',
      font: '500 13px/1.4 var(--font-sans)'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "shield-check",
    size: 18
  }), "Thanh to\xE1n qua MASM: ti\u1EC1n \u0111\u01B0\u1EE3c gi\u1EEF \u0111\u1EBFn khi b\u1EA1n nh\u1EADn h\xE0ng."))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      padding: '12px 16px 30px',
      background: 'var(--surface-card)',
      borderTop: '1px solid var(--border-default)'
    }
  }, /*#__PURE__*/React.createElement(Button, {
    variant: "secondary",
    icon: "message-circle",
    size: "lg"
  }, "Chat"), /*#__PURE__*/React.createElement(Button, {
    size: "lg",
    block: true,
    onClick: onBuy,
    disabled: l.sold
  }, l.sold ? 'Đã bán' : 'Mua ngay')));
}
function MCheckout({
  id,
  onBack,
  onPaid
}) {
  const {
    PaymentMethodPicker,
    Card,
    Price,
    Button,
    Icon,
    Radio,
    Input
  } = window.MASM;
  const l = MASM_LISTINGS.find(x => x.id === id);
  const [m, setM] = React.useState('demo');
  const [paying, setPaying] = React.useState(false);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      height: '100%'
    }
  }, /*#__PURE__*/React.createElement(MHeader, {
    title: "Thanh to\xE1n",
    onBack: onBack
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      overflow: 'auto',
      padding: 16,
      display: 'flex',
      flexDirection: 'column',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement(Card, {
    style: {
      display: 'flex',
      gap: 12,
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "masm-thumb",
    style: {
      width: 64,
      flex: 'none'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: l.icon,
    size: 24
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      font: '500 14px/1.4 var(--font-sans)',
      color: 'var(--text-strong)'
    }
  }, l.title), /*#__PURE__*/React.createElement(Price, {
    value: l.price,
    size: "sm"
  }))), /*#__PURE__*/React.createElement(Card, {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      font: 'var(--type-label)',
      color: 'var(--text-strong)'
    }
  }, "Nh\u1EADn h\xE0ng"), /*#__PURE__*/React.createElement("div", {
    style: {
      font: 'var(--type-body-sm)',
      color: 'var(--text-muted)'
    }
  }, "Nguy\u1EC5n V\u0103n An \xB7 0912 345 678 \xB7 12 L\xEA L\u1EE3i, Q.1, TP.HCM")), /*#__PURE__*/React.createElement(PaymentMethodPicker, {
    value: m,
    onChange: setM
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      font: 'var(--type-body-sm)'
    },
    className: "masm-num"
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between'
    }
  }, /*#__PURE__*/React.createElement("span", null, "Gi\xE1 s\u1EA3n ph\u1EA9m"), /*#__PURE__*/React.createElement("span", null, new Intl.NumberFormat('vi-VN').format(l.price), " \u20AB")))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      padding: '12px 16px 30px',
      background: 'var(--surface-card)',
      borderTop: '1px solid var(--border-default)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      font: 'var(--type-caption)',
      color: 'var(--text-muted)'
    }
  }, "T\u1ED5ng thanh to\xE1n"), /*#__PURE__*/React.createElement(Price, {
    value: l.price
  })), /*#__PURE__*/React.createElement(Button, {
    size: "lg",
    loading: paying,
    onClick: () => {
      setPaying(true);
      setTimeout(() => onPaid(m), 700);
    }
  }, "Thanh to\xE1n")));
}
function MOrders({
  extra
}) {
  const {
    Tabs,
    Card,
    OrderStatus,
    Icon,
    Price,
    Button
  } = window.MASM;
  const orders = extra ? [extra, ...MASM_ORDERS] : MASM_ORDERS;
  const [open, setOpen] = React.useState(orders[0].id);
  const [tab, setTab] = React.useState('buy');
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      minHeight: '100%'
    }
  }, /*#__PURE__*/React.createElement(MHeader, {
    title: "\u0110\u01A1n h\xE0ng"
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '12px 16px',
      display: 'flex',
      flexDirection: 'column',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement(Tabs, {
    variant: "pill",
    label: "Lo\u1EA1i \u0111\u01A1n",
    value: tab,
    onChange: setTab,
    items: [{
      value: 'buy',
      label: 'Đơn mua',
      count: orders.length
    }, {
      value: 'sell',
      label: 'Đơn bán',
      count: 0
    }]
  }), tab === 'sell' && /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'center',
      padding: 32,
      color: 'var(--text-muted)',
      font: 'var(--type-body-sm)'
    }
  }, "B\u1EA1n ch\u01B0a c\xF3 \u0111\u01A1n b\xE1n n\xE0o."), tab === 'buy' && orders.map(o => {
    const l = MASM_LISTINGS.find(x => x.id === o.listing);
    const isOpen = open === o.id;
    return /*#__PURE__*/React.createElement(Card, {
      key: o.id,
      padding: 0
    }, /*#__PURE__*/React.createElement("button", {
      onClick: () => setOpen(isOpen ? null : o.id),
      "aria-expanded": isOpen,
      style: {
        all: 'unset',
        boxSizing: 'border-box',
        width: '100%',
        display: 'flex',
        gap: 12,
        padding: 14,
        cursor: 'pointer',
        alignItems: 'center'
      }
    }, /*#__PURE__*/React.createElement("div", {
      className: "masm-thumb",
      style: {
        width: 56,
        flex: 'none'
      }
    }, /*#__PURE__*/React.createElement(Icon, {
      name: l.icon,
      size: 22
    })), /*#__PURE__*/React.createElement("div", {
      style: {
        flex: 1,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 4
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        display: 'flex',
        justifyContent: 'space-between',
        gap: 8
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        font: 'var(--type-mono)',
        fontSize: 12,
        color: 'var(--text-muted)'
      }
    }, o.id), /*#__PURE__*/React.createElement(OrderStatus, {
      variant: "badge",
      status: o.status
    })), /*#__PURE__*/React.createElement("div", {
      style: {
        font: '500 14px/1.35 var(--font-sans)',
        color: 'var(--text-strong)',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis'
      }
    }, l.title), /*#__PURE__*/React.createElement(Price, {
      value: l.price,
      size: "sm"
    }))), isOpen && /*#__PURE__*/React.createElement("div", {
      style: {
        padding: '4px 14px 14px',
        borderTop: '1px solid var(--border-default)',
        paddingTop: 14,
        display: 'flex',
        flexDirection: 'column',
        gap: 14
      }
    }, /*#__PURE__*/React.createElement(OrderStatus, {
      status: o.status,
      events: o.events
    }), o.status === 'shipping' && /*#__PURE__*/React.createElement(Button, {
      block: true,
      variant: "primary",
      icon: "package-check"
    }, "\u0110\xE3 nh\u1EADn \u0111\u01B0\u1EE3c h\xE0ng"), o.status === 'delivered' && /*#__PURE__*/React.createElement(Button, {
      block: true,
      variant: "secondary",
      icon: "star"
    }, "\u0110\xE1nh gi\xE1 ng\u01B0\u1EDDi b\xE1n")));
  })));
}
function MTabBar({
  tab,
  setTab,
  onSell
}) {
  const {
    Icon
  } = window.MASM;
  const items = [['home', 'Trang chủ', 'house'], ['saved', 'Đã lưu', 'heart'], ['sell', 'Đăng tin', 'camera'], ['orders', 'Đơn hàng', 'package'], ['me', 'Tài khoản', 'user']];
  return /*#__PURE__*/React.createElement("nav", {
    "aria-label": "\u0110i\u1EC1u h\u01B0\u1EDBng ch\xEDnh",
    style: {
      display: 'flex',
      padding: '6px 4px 28px',
      background: 'var(--surface-card)',
      borderTop: '1px solid var(--border-default)'
    }
  }, items.map(([k, l, ic]) => k === 'sell' ? /*#__PURE__*/React.createElement("button", {
    key: k,
    onClick: onSell,
    style: {
      all: 'unset',
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 2,
      cursor: 'pointer',
      font: '600 11px/1.2 var(--font-sans)',
      color: 'var(--primary-text)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 48,
      height: 40,
      borderRadius: 14,
      background: 'var(--primary)',
      color: 'var(--text-on-primary)',
      display: 'grid',
      placeItems: 'center',
      boxShadow: 'var(--shadow-md)'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: ic,
    size: 22
  })), l) : /*#__PURE__*/React.createElement("button", {
    key: k,
    onClick: () => setTab(k),
    "aria-current": tab === k ? 'page' : undefined,
    style: {
      all: 'unset',
      flex: 1,
      minHeight: 50,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
      cursor: 'pointer',
      font: (tab === k ? 600 : 500) + ' 11px/1.2 var(--font-sans)',
      color: tab === k ? 'var(--primary-text)' : 'var(--text-subtle)'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: ic,
    size: 24
  }), l)));
}
Object.assign(window, {
  MHome,
  MDetail,
  MCheckout,
  MOrders,
  MTabBar,
  MHeader
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/mobile/screens.jsx", error: String((e && e.message) || e) }); }

// ui_kits/mobile/sell-flow.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
// 4-step AI-assisted sell wizard — shared by mobile + web kits
const SELL_AI = {
  titles: ['Xe đạp Asama 26 inch, mới thay lốp, khung chắc', 'Xe đạp Asama 26" đi học, đã bảo dưỡng', 'Bán xe đạp Asama 26 inch còn tốt, giá mềm'],
  descs: ['Xe đạp Asama 26 inch, tình trạng tốt. Mới thay lốp và xích, phanh ăn, khung không gỉ. Có vài vết trầy nhẹ ở khung sau. Phù hợp đi học, đi làm quãng ngắn.', 'Asama 26 inch đã qua sử dụng, vận hành êm. Lốp và xích mới thay, yên êm. Trầy nhẹ ngoại hình, không ảnh hưởng sử dụng.'],
  tags: ['#xedap #asama #xedapcu #26inch #hcm', '#xedapdihoc #asama #dodung #thanhly']
};
const AGENTS = ['Nhận diện sản phẩm', 'Đánh giá tình trạng', 'So sánh giá thị trường', 'Soạn tiêu đề, mô tả & hashtag'];
const AGENT_DETAIL = ['Xe đạp Asama 26 inch · độ chính xác 91%', 'Tốt — trầy nhẹ ở khung sau', '12 tin tương tự trong 30 ngày', 'Đã tạo 1 tiêu đề, 1 mô tả, 5 hashtag'];
const fmtNum = n => n ? new Intl.NumberFormat('vi-VN').format(n) : '';
function AiField({
  label,
  value,
  onChange,
  multiline,
  variants,
  aiIdx,
  setAiIdx
}) {
  const {
    AiSuggestion,
    Input,
    Button
  } = window.MASM;
  const [edit, setEdit] = React.useState(false);
  const [regen, setRegen] = React.useState(false);
  if (edit) return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement(Input, {
    label: label,
    value: value,
    onChange: e => onChange(e.target.value),
    multiline: multiline,
    rows: 4,
    autoFocus: true
  }), /*#__PURE__*/React.createElement(Button, {
    variant: "quiet",
    size: "sm",
    icon: "sparkles",
    style: {
      alignSelf: 'flex-start',
      paddingLeft: 0
    },
    onClick: () => {
      onChange(variants[aiIdx]);
      setEdit(false);
    }
  }, "Kh\xF4i ph\u1EE5c g\u1EE3i \xFD AI"));
  return /*#__PURE__*/React.createElement(AiSuggestion, {
    label: label,
    regenerating: regen,
    onEdit: () => setEdit(true),
    onRegenerate: () => {
      setRegen(true);
      setTimeout(() => {
        const n = (aiIdx + 1) % variants.length;
        setAiIdx(n);
        onChange(variants[n]);
        setRegen(false);
      }, 1100);
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: multiline ? 'var(--type-body-sm)' : 'var(--type-title)',
      lineHeight: 1.5
    }
  }, value));
}
function SellFlow({
  onClose,
  onDone,
  embedded
}) {
  const {
    ListingWizard,
    PhotoUploader,
    AiProgress,
    AiPriceRange,
    Input,
    Select,
    AiBadge,
    PublishConfirm,
    Card,
    Badge,
    Price,
    Button,
    Icon
  } = window.MASM;
  const [step, setStep] = React.useState(0);
  const [photos, setPhotos] = React.useState([{
    id: 1,
    icon: 'bike'
  }, {
    id: 2,
    icon: 'bike'
  }]);
  const [agentAt, setAgentAt] = React.useState(0);
  const [title, setTitle] = React.useState(SELL_AI.titles[0]);
  const [ti, setTi] = React.useState(0);
  const [desc, setDesc] = React.useState(SELL_AI.descs[0]);
  const [di, setDi] = React.useState(0);
  const [tags, setTags] = React.useState(SELL_AI.tags[0]);
  const [gi, setGi] = React.useState(0);
  const [pick, setPick] = React.useState('optimal');
  const [price, setPrice] = React.useState(1450000);
  const [priceRegen, setPriceRegen] = React.useState(false);
  const [cond, setCond] = React.useState('Tốt');
  const [ok, setOk] = React.useState(false);
  const [publishing, setPublishing] = React.useState(false);
  const [done, setDone] = React.useState(false);
  const priceRef = React.useRef(null);
  React.useEffect(() => {
    if (step !== 1) return;
    setAgentAt(0);
    const t = setInterval(() => setAgentAt(a => {
      if (a >= AGENTS.length) {
        clearInterval(t);
        return a;
      }
      return a + 1;
    }), 900);
    return () => clearInterval(t);
  }, [step]);
  const agentSteps = AGENTS.map((l, i) => ({
    label: l,
    status: i < agentAt ? 'done' : i === agentAt ? 'running' : 'pending',
    detail: i < agentAt ? AGENT_DETAIL[i] : i === agentAt ? 'Đang xử lý…' : undefined
  }));
  const aiDone = agentAt >= AGENTS.length;
  const pickPrice = w => {
    setPick(w);
    setPrice(w === 'quick' ? 1200000 : 1450000);
  };
  const customPrice = price !== 1200000 && price !== 1450000;
  if (done) return /*#__PURE__*/React.createElement("div", {
    style: {
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 14,
      padding: 24,
      textAlign: 'center',
      background: 'var(--bg-app)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 72,
      height: 72,
      borderRadius: '50%',
      background: 'var(--primary-soft)',
      color: 'var(--primary)',
      display: 'grid',
      placeItems: 'center'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "circle-check",
    size: 40
  })), /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: 0,
      font: 'var(--type-h2)',
      color: 'var(--text-strong)'
    }
  }, "\u0110\xE3 \u0111\u0103ng tin!"), /*#__PURE__*/React.createElement("p", {
    style: {
      margin: 0,
      font: 'var(--type-body-sm)',
      color: 'var(--text-muted)',
      maxWidth: 300
    }
  }, "Tin c\u1EE7a b\u1EA1n \u0111\xE3 hi\u1EC3n th\u1ECB cho ng\u01B0\u1EDDi mua. Ch\xFAng t\xF4i s\u1EBD b\xE1o khi c\xF3 ng\u01B0\u1EDDi nh\u1EAFn tin ho\u1EB7c \u0111\u1EB7t mua."), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
      width: '100%',
      maxWidth: 320,
      marginTop: 8
    }
  }, /*#__PURE__*/React.createElement(Button, {
    block: true,
    onClick: onDone
  }, "V\u1EC1 trang ch\u1EE7"), /*#__PURE__*/React.createElement(Button, {
    block: true,
    variant: "secondary",
    onClick: () => {
      setDone(false);
      setStep(0);
      setOk(false);
    }
  }, "\u0110\u0103ng tin kh\xE1c")));
  const footer = {
    0: {
      onNext: () => setStep(1),
      nextLabel: 'Phân tích bằng AI',
      nextDisabled: !photos.length
    },
    1: {
      onNext: () => setStep(2),
      nextLabel: aiDone ? 'Xem gợi ý' : 'AI đang phân tích…',
      nextDisabled: !aiDone
    },
    2: {
      onNext: () => setStep(3),
      nextLabel: 'Tiếp tục',
      nextDisabled: !title || !price
    },
    3: {
      hideFooter: true
    }
  }[step];
  return /*#__PURE__*/React.createElement(ListingWizard, _extends({
    current: step,
    onBack: () => setStep(step - 1),
    onClose: onClose
  }, footer), step === 0 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: '0 0 4px',
      font: 'var(--type-h3)',
      color: 'var(--text-strong)'
    }
  }, "Th\xEAm \u1EA3nh s\u1EA3n ph\u1EA9m"), /*#__PURE__*/React.createElement("p", {
    style: {
      margin: 0,
      font: 'var(--type-body-sm)',
      color: 'var(--text-muted)'
    }
  }, "AI s\u1EBD nh\u1EADn di\u1EC7n, \u0111\u1EC1 xu\u1EA5t gi\xE1 v\xE0 so\u1EA1n n\u1ED9i dung. B\u1EA1n lu\xF4n c\xF3 th\u1EC3 s\u1EEDa l\u1EA1i.")), /*#__PURE__*/React.createElement(PhotoUploader, {
    photos: photos,
    onAdd: f => setPhotos(p => [...p, {
      id: Date.now(),
      icon: 'image'
    }]),
    onRemove: id => setPhotos(p => p.filter(x => x.id !== id))
  })), step === 1 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8
    }
  }, photos.slice(0, 4).map(p => /*#__PURE__*/React.createElement("div", {
    key: p.id,
    className: "masm-thumb",
    style: {
      width: 56
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: p.icon,
    size: 22
  })))), /*#__PURE__*/React.createElement(AiProgress, {
    steps: agentSteps,
    onCancel: () => {
      setAgentAt(AGENTS.length);
      setStep(2);
    }
  })), step === 2 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(AiField, {
    label: "Ti\xEAu \u0111\u1EC1",
    value: title,
    onChange: setTitle,
    variants: SELL_AI.titles,
    aiIdx: ti,
    setAiIdx: setTi
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement(Select, {
    label: "Danh m\u1EE5c",
    options: ['Xe đạp', 'Xe máy', 'Phụ tùng'],
    defaultValue: "Xe \u0111\u1EA1p"
  }), /*#__PURE__*/React.createElement(Select, {
    label: "T\xECnh tr\u1EA1ng",
    options: ['Mới', 'Như mới', 'Tốt', 'Khá', 'Cũ'],
    value: cond,
    onChange: e => setCond(e.target.value)
  })), /*#__PURE__*/React.createElement(AiPriceRange, {
    quick: 1200000,
    optimal: 1450000,
    confidence: 82,
    basis: "D\u1EF1a tr\xEAn 12 tin t\u01B0\u01A1ng t\u1EF1 trong 30 ng\xE0y",
    sources: MASM_PRICE_SOURCES,
    maxSources: 3,
    selected: customPrice ? undefined : pick,
    onSelect: pickPrice,
    regenerating: priceRegen,
    onRegenerate: () => {
      setPriceRegen(true);
      setTimeout(() => setPriceRegen(false), 1100);
    },
    onEdit: () => {
      const el = document.getElementById('sell-price');
      el && el.focus();
    }
  }), /*#__PURE__*/React.createElement(Input, {
    id: "sell-price",
    label: "Gi\xE1 b\xE1n c\u1EE7a b\u1EA1n",
    suffix: "\u20AB",
    inputMode: "numeric",
    value: fmtNum(price),
    onChange: e => setPrice(+e.target.value.replace(/\D/g, '')),
    hint: customPrice ? 'Bạn đã tự đặt giá.' : 'Đã điền theo gợi ý AI — bạn có thể sửa.'
  }), /*#__PURE__*/React.createElement(AiField, {
    label: "M\xF4 t\u1EA3",
    value: desc,
    onChange: setDesc,
    multiline: true,
    variants: SELL_AI.descs,
    aiIdx: di,
    setAiIdx: setDi
  }), /*#__PURE__*/React.createElement(AiField, {
    label: "Hashtag",
    value: tags,
    onChange: setTags,
    variants: SELL_AI.tags,
    aiIdx: gi,
    setAiIdx: setGi
  })), step === 3 && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: 0,
      font: 'var(--type-h3)',
      color: 'var(--text-strong)'
    }
  }, "X\xE1c nh\u1EADn \u0111\u0103ng tin"), /*#__PURE__*/React.createElement(PublishConfirm, {
    confirmed: ok,
    onConfirmedChange: setOk,
    publishing: publishing,
    onPublish: () => {
      setPublishing(true);
      setTimeout(() => {
        setPublishing(false);
        setDone(true);
      }, 1000);
    }
  }, /*#__PURE__*/React.createElement(Card, {
    style: {
      display: 'flex',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "masm-thumb",
    style: {
      width: 80,
      flex: 'none'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "bike",
    size: 28
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      font: 'var(--type-title)',
      color: 'var(--text-strong)'
    }
  }, title), /*#__PURE__*/React.createElement(Price, {
    value: price,
    tone: "primary"
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement(Badge, {
    size: "sm"
  }, cond), /*#__PURE__*/React.createElement(Badge, {
    size: "sm"
  }, photos.length, " \u1EA3nh"), !customPrice && /*#__PURE__*/React.createElement(AiBadge, {
    size: "sm"
  }, "Gi\xE1 AI")))), /*#__PURE__*/React.createElement(Card, {
    style: {
      font: 'var(--type-body-sm)',
      color: 'var(--text-body)'
    }
  }, desc, /*#__PURE__*/React.createElement("div", {
    style: {
      color: 'var(--primary-text)',
      marginTop: 8
    }
  }, tags)), /*#__PURE__*/React.createElement(Button, {
    variant: "ghost",
    icon: "pencil",
    size: "sm",
    onClick: () => setStep(2),
    style: {
      alignSelf: 'flex-start'
    }
  }, "Quay l\u1EA1i ch\u1EC9nh s\u1EEDa"))));
}
Object.assign(window, {
  SellFlow
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/mobile/sell-flow.jsx", error: String((e && e.message) || e) }); }

// ui_kits/web/chrome.jsx
try { (() => {
function WebHeader({
  go,
  route,
  savedCount
}) {
  const {
    Input,
    Button,
    IconButton,
    Icon
  } = window.MASM;
  return /*#__PURE__*/React.createElement("header", {
    style: {
      position: 'sticky',
      top: 0,
      zIndex: 10,
      background: 'var(--surface-card)',
      borderBottom: '1px solid var(--border-default)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      maxWidth: 1200,
      margin: '0 auto',
      padding: '12px 24px',
      display: 'flex',
      alignItems: 'center',
      gap: 20
    }
  }, /*#__PURE__*/React.createElement("a", {
    href: "#",
    onClick: e => {
      e.preventDefault();
      go({
        name: 'home'
      });
    },
    style: {
      font: '800 24px/1 var(--font-sans)',
      letterSpacing: '-0.03em',
      color: 'var(--teal-700)',
      textDecoration: 'none'
    }
  }, "MASM"), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      maxWidth: 560
    }
  }, /*#__PURE__*/React.createElement(Input, {
    icon: "search",
    placeholder: "T\xECm xe \u0111\u1EA1p, m\xE1y \u1EA3nh, s\xE1ch\u2026",
    "aria-label": "T\xECm ki\u1EBFm"
  })), /*#__PURE__*/React.createElement("nav", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 4,
      marginLeft: 'auto'
    }
  }, /*#__PURE__*/React.createElement(Button, {
    variant: "quiet",
    icon: "heart",
    onClick: () => go({
      name: 'home'
    })
  }, "\u0110\xE3 l\u01B0u", savedCount ? ' (' + savedCount + ')' : ''), /*#__PURE__*/React.createElement(Button, {
    variant: "quiet",
    icon: "package",
    onClick: () => go({
      name: 'order'
    }),
    "aria-current": route === 'order' ? 'page' : undefined
  }, "\u0110\u01A1n h\xE0ng"), /*#__PURE__*/React.createElement(IconButton, {
    icon: "bell",
    label: "Th\xF4ng b\xE1o"
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      width: 36,
      height: 36,
      borderRadius: '50%',
      background: 'var(--teal-100)',
      color: 'var(--teal-800)',
      display: 'grid',
      placeItems: 'center',
      font: '700 14px/1 var(--font-sans)',
      margin: '0 8px'
    }
  }, "A"), /*#__PURE__*/React.createElement(Button, {
    icon: "camera",
    onClick: () => go({
      name: 'sell'
    })
  }, "\u0110\u0103ng tin"))));
}
function WebFooter() {
  return /*#__PURE__*/React.createElement("footer", {
    style: {
      borderTop: '1px solid var(--border-default)',
      marginTop: 48
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      maxWidth: 1200,
      margin: '0 auto',
      padding: '24px',
      display: 'flex',
      gap: 24,
      font: '400 13px/1.5 var(--font-sans)',
      color: 'var(--text-muted)',
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: '800 16px/1.5 var(--font-sans)',
      color: 'var(--teal-700)',
      letterSpacing: '-0.03em'
    }
  }, "MASM"), /*#__PURE__*/React.createElement("span", null, "Ch\u1EE3 \u0111\u1ED3 c\u0169 c\xF3 AI h\u1ED7 tr\u1EE3 \xB7 \u0110\u1ED3 \xE1n CMU-SE 403"), /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: 'auto'
    }
  }, "\u0110i\u1EC1u kho\u1EA3n"), /*#__PURE__*/React.createElement("span", null, "Ch\xEDnh s\xE1ch b\u1EA3o m\u1EADt"), /*#__PURE__*/React.createElement("span", null, "Trung t\xE2m tr\u1EE3 gi\xFAp")));
}
Object.assign(window, {
  WebHeader,
  WebFooter
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/web/chrome.jsx", error: String((e && e.message) || e) }); }

// ui_kits/web/pages.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
const vnd = n => new Intl.NumberFormat('vi-VN').format(n) + ' ₫';
function WHome({
  go,
  saved,
  toggleSave
}) {
  const {
    Button,
    ListingCard,
    Select,
    Icon
  } = window.MASM;
  const [cat, setCat] = React.useState('all');
  const list = MASM_LISTINGS.filter(l => cat === 'all' || l.cat === cat);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      maxWidth: 1200,
      margin: '0 auto',
      padding: '20px 24px',
      display: 'flex',
      flexDirection: 'column',
      gap: 20
    }
  }, /*#__PURE__*/React.createElement("section", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 24,
      padding: '24px 28px',
      borderRadius: 'var(--radius-xl)',
      background: 'var(--primary-soft)',
      border: '1px solid var(--primary-soft-border)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: '0 0 6px',
      font: 'var(--type-h1)',
      letterSpacing: '-0.02em',
      color: 'var(--text-strong)'
    }
  }, "\u0110\u1ED3 c\u0169, gi\xE1 \u0111\xFAng, b\xE1n nhanh"), /*#__PURE__*/React.createElement("p", {
    style: {
      margin: 0,
      font: 'var(--type-body)',
      color: 'var(--text-muted)',
      maxWidth: 560
    }
  }, "Ch\u1EE5p v\xE0i t\u1EA5m \u1EA3nh \u2014 AI nh\u1EADn di\u1EC7n s\u1EA3n ph\u1EA9m, g\u1EE3i \xFD gi\xE1 v\xE0 so\u1EA1n s\u1EB5n tin \u0111\u0103ng. B\u1EA1n ch\u1EC9 c\u1EA7n duy\u1EC7t v\xE0 b\u1EA5m \u0111\u0103ng.")), /*#__PURE__*/React.createElement(Button, {
    size: "lg",
    icon: "camera",
    onClick: () => go({
      name: 'sell'
    })
  }, "\u0110\u0103ng tin ngay")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      flexWrap: 'wrap'
    }
  }, MASM_CATEGORIES.map(c => /*#__PURE__*/React.createElement(Button, {
    key: c.value,
    size: "sm",
    icon: c.icon,
    variant: cat === c.value ? 'primary' : 'secondary',
    "aria-pressed": cat === c.value,
    onClick: () => setCat(c.value),
    style: {
      borderRadius: 999
    }
  }, c.label))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: 0,
      font: 'var(--type-h3)',
      color: 'var(--text-strong)'
    }
  }, "Tin m\u1EDBi g\u1EA7n b\u1EA1n ", /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-body-sm)',
      color: 'var(--text-muted)'
    }
  }, "\xB7 ", list.length, " tin")), /*#__PURE__*/React.createElement("div", {
    style: {
      width: 200
    }
  }, /*#__PURE__*/React.createElement(Select, {
    "aria-label": "S\u1EAFp x\u1EBFp",
    options: ['Mới nhất', 'Giá thấp đến cao', 'Giá cao đến thấp', 'Gần tôi nhất'],
    defaultValue: "M\u1EDBi nh\u1EA5t"
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))',
      gap: 16
    }
  }, list.map(l => /*#__PURE__*/React.createElement(ListingCard, _extends({
    key: l.id
  }, l, {
    placeholderIcon: l.icon,
    saved: saved.includes(l.id),
    onSave: () => toggleSave(l.id),
    onClick: () => go({
      name: 'detail',
      id: l.id
    })
  })))));
}
function WDetail({
  id,
  go,
  saved,
  toggleSave
}) {
  const {
    Icon,
    Price,
    Badge,
    Card,
    Button,
    IconButton
  } = window.MASM;
  const l = MASM_LISTINGS.find(x => x.id === id);
  const [img, setImg] = React.useState(0);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      maxWidth: 1200,
      margin: '0 auto',
      padding: '16px 24px',
      display: 'flex',
      flexDirection: 'column',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement("nav", {
    "aria-label": "Breadcrumb",
    style: {
      font: 'var(--type-body-sm)',
      color: 'var(--text-muted)',
      display: 'flex',
      gap: 6,
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("a", {
    href: "#",
    onClick: e => {
      e.preventDefault();
      go({
        name: 'home'
      });
    }
  }, "Trang ch\u1EE7"), /*#__PURE__*/React.createElement(Icon, {
    name: "chevron-right",
    size: 14
  }), /*#__PURE__*/React.createElement("span", null, (MASM_CATEGORIES.find(c => c.value === l.cat) || {}).label), /*#__PURE__*/React.createElement(Icon, {
    name: "chevron-right",
    size: 14
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--text-body)'
    }
  }, l.title)), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr)',
      gap: 28,
      alignItems: 'start'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      aspectRatio: '4/3',
      borderRadius: 'var(--radius-lg)',
      background: 'var(--surface-sunken)',
      display: 'grid',
      placeItems: 'center',
      color: 'var(--sand-400)',
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: l.icon,
    size: 96
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      bottom: 12,
      right: 12
    }
  }, /*#__PURE__*/React.createElement(Badge, {
    tone: "solid",
    size: "sm"
  }, img + 1, "/5"))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(5,1fr)',
      gap: 8
    }
  }, [0, 1, 2, 3, 4].map(i => /*#__PURE__*/React.createElement("button", {
    key: i,
    onClick: () => setImg(i),
    "aria-label": 'Ảnh ' + (i + 1),
    className: "masm-thumb",
    style: {
      border: img === i ? '2px solid var(--primary)' : '2px solid transparent',
      cursor: 'pointer',
      padding: 0
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: i ? 'image' : l.icon,
    size: 22
  })))), /*#__PURE__*/React.createElement(Card, {
    style: {
      marginTop: 8
    }
  }, /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: '0 0 8px',
      font: 'var(--type-title)',
      color: 'var(--text-strong)'
    }
  }, "M\xF4 t\u1EA3"), /*#__PURE__*/React.createElement("p", {
    style: {
      margin: 0,
      font: 'var(--type-body)',
      lineHeight: 1.65
    }
  }, l.desc))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 14,
      position: 'sticky',
      top: 88
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement(Badge, {
    tone: "primary"
  }, l.condition), /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 4,
      font: 'var(--type-body-sm)',
      color: 'var(--text-muted)'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "map-pin",
    size: 14
  }), l.location, " \xB7 ", l.postedAt)), /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      font: 'var(--type-h2)',
      color: 'var(--text-strong)'
    }
  }, l.title), /*#__PURE__*/React.createElement(Price, {
    value: l.price,
    original: l.original,
    size: "lg"
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement(Button, {
    size: "lg",
    block: true,
    disabled: l.sold,
    onClick: () => go({
      name: 'checkout',
      id
    })
  }, l.sold ? 'Đã bán' : 'Mua ngay'), /*#__PURE__*/React.createElement(Button, {
    size: "lg",
    variant: "secondary",
    icon: "message-circle"
  }, "Chat"), /*#__PURE__*/React.createElement(IconButton, {
    icon: "heart",
    label: "L\u01B0u tin",
    variant: "secondary",
    pressed: saved.includes(id),
    onClick: () => toggleSave(id),
    style: {
      width: 52,
      height: 52
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: 12,
      borderRadius: 'var(--radius-md)',
      background: 'var(--primary-soft)',
      color: 'var(--primary-text)',
      font: '500 13px/1.4 var(--font-sans)'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "shield-check",
    size: 18
  }), "Thanh to\xE1n qua MASM: ti\u1EC1n \u0111\u01B0\u1EE3c gi\u1EEF \u0111\u1EBFn khi b\u1EA1n x\xE1c nh\u1EADn nh\u1EADn h\xE0ng."), /*#__PURE__*/React.createElement(Card, {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 48,
      height: 48,
      borderRadius: '50%',
      background: 'var(--teal-100)',
      color: 'var(--teal-800)',
      display: 'grid',
      placeItems: 'center',
      font: '700 18px/1 var(--font-sans)'
    }
  }, l.seller[0]), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      font: 'var(--type-title)',
      color: 'var(--text-strong)'
    }
  }, l.seller), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 4,
      font: '400 13px/1.4 var(--font-sans)',
      color: 'var(--text-muted)'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: "star",
    size: 14,
    style: {
      color: 'var(--teal-500)'
    }
  }), l.rating, " \xB7 ", l.sales, " s\u1EA3n ph\u1EA9m \u0111\xE3 b\xE1n \xB7 Ph\u1EA3n h\u1ED3i trong 1 gi\u1EDD")), /*#__PURE__*/React.createElement(Button, {
    variant: "ghost",
    size: "sm"
  }, "Xem trang")), /*#__PURE__*/React.createElement(Button, {
    variant: "quiet",
    size: "sm",
    icon: "flag",
    style: {
      alignSelf: 'flex-start'
    }
  }, "B\xE1o c\xE1o tin \u0111\u0103ng"))));
}
function WCheckout({
  id,
  go
}) {
  const {
    PaymentMethodPicker,
    Card,
    Price,
    Button,
    Icon,
    Input,
    Radio
  } = window.MASM;
  const l = MASM_LISTINGS.find(x => x.id === id);
  const [m, setM] = React.useState('demo');
  const [paying, setPaying] = React.useState(false);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      maxWidth: 1000,
      margin: '0 auto',
      padding: '24px',
      display: 'flex',
      flexDirection: 'column',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      font: 'var(--type-h2)',
      color: 'var(--text-strong)'
    }
  }, "Thanh to\xE1n"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr)',
      gap: 24,
      alignItems: 'start'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement(Card, {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 14
    }
  }, /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: 0,
      font: 'var(--type-title)',
      color: 'var(--text-strong)'
    }
  }, "Th\xF4ng tin nh\u1EADn h\xE0ng"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement(Input, {
    label: "H\u1ECD v\xE0 t\xEAn",
    defaultValue: "Nguy\u1EC5n V\u0103n An"
  }), /*#__PURE__*/React.createElement(Input, {
    label: "S\u1ED1 \u0111i\u1EC7n tho\u1EA1i",
    defaultValue: "0912 345 678",
    inputMode: "tel"
  })), /*#__PURE__*/React.createElement(Input, {
    label: "\u0110\u1ECBa ch\u1EC9",
    defaultValue: "12 L\xEA L\u1EE3i, P. B\u1EBFn Ngh\xE9, Q.1, TP.HCM"
  })), /*#__PURE__*/React.createElement(Card, null, /*#__PURE__*/React.createElement(PaymentMethodPicker, {
    value: m,
    onChange: setM
  }))), /*#__PURE__*/React.createElement(Card, {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 14,
      position: 'sticky',
      top: 88
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "masm-thumb",
    style: {
      width: 64,
      flex: 'none'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: l.icon,
    size: 24
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      font: '500 14px/1.4 var(--font-sans)',
      color: 'var(--text-strong)'
    }
  }, l.title, /*#__PURE__*/React.createElement("div", {
    style: {
      font: '400 12px/1.4 var(--font-sans)',
      color: 'var(--text-muted)'
    }
  }, "Ng\u01B0\u1EDDi b\xE1n: ", l.seller))), /*#__PURE__*/React.createElement("div", {
    className: "masm-num",
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 8,
      font: 'var(--type-body-sm)',
      paddingTop: 12,
      borderTop: '1px solid var(--border-default)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between'
    }
  }, /*#__PURE__*/React.createElement("span", null, "Gi\xE1 s\u1EA3n ph\u1EA9m"), /*#__PURE__*/React.createElement("span", null, vnd(l.price)))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      paddingTop: 12,
      borderTop: '1px solid var(--border-default)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-label)'
    }
  }, "T\u1ED5ng c\u1ED9ng"), /*#__PURE__*/React.createElement(Price, {
    value: l.price
  })), /*#__PURE__*/React.createElement(Button, {
    size: "lg",
    block: true,
    loading: paying,
    onClick: () => {
      setPaying(true);
      setTimeout(() => go({
        name: 'order',
        fresh: id
      }), 700);
    }
  }, paying ? 'Đang xử lý…' : 'Thanh toán ' + vnd(l.price)), /*#__PURE__*/React.createElement("div", {
    style: {
      font: '400 12px/1.4 var(--font-sans)',
      color: 'var(--text-muted)',
      textAlign: 'center'
    }
  }, "Thanh to\xE1n gi\u1EA3 l\u1EADp: \u0111\u01A1n chuy\u1EC3n sang \u0110\xE3 thanh to\xE1n ngay, kh\xF4ng tr\u1EEB ti\u1EC1n th\u1EADt."))));
}
function WOrder({
  fresh
}) {
  const {
    Card,
    OrderStatus,
    Icon,
    Price,
    Button,
    Toast
  } = window.MASM;
  const o = fresh ? {
    id: 'DH-2611-09102',
    listing: fresh,
    status: 'paid',
    events: {
      paid: 'Vừa xong · thanh toán giả lập'
    }
  } : MASM_ORDERS[0];
  const l = MASM_LISTINGS.find(x => x.id === o.listing);
  const [toast, setToast] = React.useState(!!fresh);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      maxWidth: 1000,
      margin: '0 auto',
      padding: '24px',
      display: 'flex',
      flexDirection: 'column',
      gap: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      font: 'var(--type-h2)',
      color: 'var(--text-strong)'
    }
  }, "\u0110\u01A1n h\xE0ng"), /*#__PURE__*/React.createElement("span", {
    style: {
      font: 'var(--type-mono)',
      color: 'var(--text-muted)'
    }
  }, o.id), /*#__PURE__*/React.createElement(OrderStatus, {
    variant: "badge",
    status: o.status
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)',
      gap: 24,
      alignItems: 'start'
    }
  }, /*#__PURE__*/React.createElement(Card, null, /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: '0 0 16px',
      font: 'var(--type-title)',
      color: 'var(--text-strong)'
    }
  }, "Tr\u1EA1ng th\xE1i"), /*#__PURE__*/React.createElement(OrderStatus, {
    status: o.status,
    events: o.events
  })), /*#__PURE__*/React.createElement(Card, {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 14
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "masm-thumb",
    style: {
      width: 72,
      flex: 'none'
    }
  }, /*#__PURE__*/React.createElement(Icon, {
    name: l.icon,
    size: 26
  })), /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      font: '500 15px/1.4 var(--font-sans)',
      color: 'var(--text-strong)'
    }
  }, l.title), /*#__PURE__*/React.createElement(Price, {
    value: l.price,
    size: "sm"
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement(Button, {
    variant: "secondary",
    icon: "message-circle",
    block: true
  }, "Chat v\u1EDBi ng\u01B0\u1EDDi b\xE1n"), /*#__PURE__*/React.createElement(Button, {
    block: true,
    icon: "package-check",
    disabled: o.status !== 'shipping'
  }, "\u0110\xE3 nh\u1EADn h\xE0ng")), /*#__PURE__*/React.createElement("div", {
    style: {
      font: '400 12px/1.4 var(--font-sans)',
      color: 'var(--text-muted)'
    }
  }, "Ch\u1EC9 b\u1EA5m \"\u0110\xE3 nh\u1EADn h\xE0ng\" sau khi ki\u1EC3m tra s\u1EA3n ph\u1EA9m. Sau \u0111\xF3 b\u1EA1n c\xF3 th\u1EC3 \u0111\xE1nh gi\xE1 ng\u01B0\u1EDDi b\xE1n."))), toast && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'fixed',
      right: 24,
      bottom: 24,
      zIndex: 60
    }
  }, /*#__PURE__*/React.createElement(Toast, {
    title: "Thanh to\xE1n th\xE0nh c\xF4ng",
    message: "Ng\u01B0\u1EDDi b\xE1n \u0111\xE3 \u0111\u01B0\u1EE3c th\xF4ng b\xE1o \u0111\u1EC3 chu\u1EA9n b\u1ECB h\xE0ng.",
    onClose: () => setToast(false)
  })));
}
Object.assign(window, {
  WHome,
  WDetail,
  WCheckout,
  WOrder
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/web/pages.jsx", error: String((e && e.message) || e) }); }

__ds_ns.DataTable = __ds_scope.DataTable;

__ds_ns.StatCard = __ds_scope.StatCard;

__ds_ns.AiBadge = __ds_scope.AiBadge;

__ds_ns.AiPriceRange = __ds_scope.AiPriceRange;

__ds_ns.AiProgress = __ds_scope.AiProgress;

__ds_ns.AiSuggestion = __ds_scope.AiSuggestion;

__ds_ns.ConfidenceBar = __ds_scope.ConfidenceBar;

__ds_ns.ORDER_STEPS = __ds_scope.ORDER_STEPS;

__ds_ns.ORDER_BADGE = __ds_scope.ORDER_BADGE;

__ds_ns.OrderStatus = __ds_scope.OrderStatus;

__ds_ns.PAYMENT_METHODS = __ds_scope.PAYMENT_METHODS;

__ds_ns.PaymentMethodPicker = __ds_scope.PaymentMethodPicker;

__ds_ns.Badge = __ds_scope.Badge;

__ds_ns.Button = __ds_scope.Button;

__ds_ns.Card = __ds_scope.Card;

__ds_ns.Icon = __ds_scope.Icon;

__ds_ns.IconButton = __ds_scope.IconButton;

__ds_ns.Dialog = __ds_scope.Dialog;

__ds_ns.Spinner = __ds_scope.Spinner;

__ds_ns.Toast = __ds_scope.Toast;

__ds_ns.Tooltip = __ds_scope.Tooltip;

__ds_ns.Checkbox = __ds_scope.Checkbox;

__ds_ns.Input = __ds_scope.Input;

__ds_ns.Radio = __ds_scope.Radio;

__ds_ns.Select = __ds_scope.Select;

__ds_ns.Switch = __ds_scope.Switch;

__ds_ns.SELL_STEPS = __ds_scope.SELL_STEPS;

__ds_ns.ListingWizard = __ds_scope.ListingWizard;

__ds_ns.PhotoUploader = __ds_scope.PhotoUploader;

__ds_ns.PublishConfirm = __ds_scope.PublishConfirm;

__ds_ns.ListingCard = __ds_scope.ListingCard;

__ds_ns.Price = __ds_scope.Price;

__ds_ns.Stepper = __ds_scope.Stepper;

__ds_ns.Tabs = __ds_scope.Tabs;

})();
