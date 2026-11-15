// Mobile buyer screens: Home, Detail, Checkout, Orders
function MHeader({ title, onBack, right }) {
  const { IconButton } = window.MASM;
  return <header style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '4px 8px', background: 'var(--surface-card)', borderBottom: '1px solid var(--border-default)', minHeight: 52 }}>
    {onBack && <IconButton icon="arrow-left" label="Quay lại" onClick={onBack} />}
    <h1 style={{ flex: 1, margin: 0, padding: onBack ? 0 : '0 8px', font: 'var(--type-title)', color: 'var(--text-strong)' }}>{title}</h1>{right}
  </header>;
}
function MHome({ onOpen, saved, toggleSave }) {
  const { Input, ListingCard, Button, IconButton } = window.MASM;
  const [cat, setCat] = React.useState('all');
  const list = MASM_LISTINGS.filter(l => cat === 'all' || l.cat === cat);
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 16 }}>
    <div style={{ padding: '8px 16px 12px', background: 'var(--surface-card)', borderBottom: '1px solid var(--border-default)', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center' }}><span style={{ flex: 1, font: '800 22px/1 var(--font-sans)', letterSpacing: '-0.03em', color: 'var(--teal-700)' }}>MASM</span><IconButton icon="message-circle" label="Tin nhắn" /><IconButton icon="bell" label="Thông báo" /></div>
      <Input icon="search" placeholder="Tìm xe đạp, máy ảnh, sách…" aria-label="Tìm kiếm" />
    </div>
    <div style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '0 16px', scrollbarWidth: 'none' }}>
      {MASM_CATEGORIES.map(c => <Button key={c.value} size="sm" icon={c.icon} variant={cat === c.value ? 'primary' : 'secondary'} onClick={() => setCat(c.value)} aria-pressed={cat === c.value} style={{ borderRadius: 999 }}>{c.label}</Button>)}
    </div>
    <h2 style={{ margin: '4px 16px 0', font: 'var(--type-title)', color: 'var(--text-strong)' }}>Gợi ý cho bạn</h2>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 10, padding: '0 16px' }}>
      {list.map(l => <ListingCard key={l.id} {...l} placeholderIcon={l.icon} saved={saved.includes(l.id)} onSave={() => toggleSave(l.id)} onClick={() => onOpen(l.id)} />)}
    </div>
  </div>;
}
function MDetail({ id, onBack, onBuy, saved, toggleSave }) {
  const { Icon, IconButton, Price, Badge, Card, Button } = window.MASM;
  const l = MASM_LISTINGS.find(x => x.id === id);
  return <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
    <div style={{ flex: 1, overflow: 'auto' }}>
      <div style={{ position: 'relative', aspectRatio: '1', background: 'var(--surface-sunken)', display: 'grid', placeItems: 'center', color: 'var(--sand-400)' }}>
        <Icon name={l.icon} size={72} />
        <div style={{ position: 'absolute', top: 8, left: 8, right: 8, display: 'flex', justifyContent: 'space-between' }}><IconButton icon="arrow-left" label="Quay lại" float onClick={onBack} /><div style={{ display: 'flex', gap: 8 }}><IconButton icon="share-2" label="Chia sẻ" float /><IconButton icon="heart" label="Lưu tin" float pressed={saved.includes(id)} onClick={() => toggleSave(id)} /></div></div>
        <span style={{ position: 'absolute', bottom: 10, right: 10 }}><Badge tone="solid" size="sm">1/5</Badge></span>
      </div>
      <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Price value={l.price} original={l.original} size="lg" />
        <h1 style={{ margin: 0, font: '600 18px/1.4 var(--font-sans)', color: 'var(--text-strong)' }}>{l.title}</h1>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', font: 'var(--type-body-sm)', color: 'var(--text-muted)' }}><Badge tone="primary">{l.condition}</Badge><Icon name="map-pin" size={14} />{l.location} · {l.postedAt}</div>
        <Card style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ width: 44, height: 44, borderRadius: '50%', background: 'var(--teal-100)', color: 'var(--teal-800)', display: 'grid', placeItems: 'center', font: '700 16px/1 var(--font-sans)' }}>{l.seller[0]}</span>
          <div style={{ flex: 1 }}><div style={{ font: 'var(--type-title)', color: 'var(--text-strong)' }}>{l.seller}</div><div style={{ display: 'flex', alignItems: 'center', gap: 4, font: '400 13px/1.3 var(--font-sans)', color: 'var(--text-muted)' }}><Icon name="star" size={14} style={{ color: 'var(--teal-500)' }} />{l.rating} · {l.sales} đã bán · <Icon name="badge-check" size={14} style={{ color: 'var(--primary)' }} />Đã xác minh</div></div>
        </Card>
        <div><h2 style={{ margin: '0 0 6px', font: 'var(--type-title)', color: 'var(--text-strong)' }}>Mô tả</h2><p style={{ margin: 0, font: 'var(--type-body-sm)', lineHeight: 1.6 }}>{l.desc}</p></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 12, borderRadius: 'var(--radius-md)', background: 'var(--primary-soft)', color: 'var(--primary-text)', font: '500 13px/1.4 var(--font-sans)' }}><Icon name="shield-check" size={18} />Thanh toán qua MASM: tiền được giữ đến khi bạn nhận hàng.</div>
      </div>
    </div>
    <div style={{ display: 'flex', gap: 8, padding: '12px 16px 30px', background: 'var(--surface-card)', borderTop: '1px solid var(--border-default)' }}>
      <Button variant="secondary" icon="message-circle" size="lg">Chat</Button><Button size="lg" block onClick={onBuy} disabled={l.sold}>{l.sold ? 'Đã bán' : 'Mua ngay'}</Button>
    </div>
  </div>;
}
function MCheckout({ id, onBack, onPaid }) {
  const { PaymentMethodPicker, Card, Price, Button, Icon, Radio, Input } = window.MASM;
  const l = MASM_LISTINGS.find(x => x.id === id);
  const [m, setM] = React.useState('demo'); const [paying, setPaying] = React.useState(false);
  return <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
    <MHeader title="Thanh toán" onBack={onBack} />
    <div style={{ flex: 1, overflow: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Card style={{ display: 'flex', gap: 12, alignItems: 'center' }}><div className="masm-thumb" style={{ width: 64, flex: 'none' }}><Icon name={l.icon} size={24} /></div><div style={{ minWidth: 0 }}><div style={{ font: '500 14px/1.4 var(--font-sans)', color: 'var(--text-strong)' }}>{l.title}</div><Price value={l.price} size="sm" /></div></Card>
      <Card style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><div style={{ font: 'var(--type-label)', color: 'var(--text-strong)' }}>Nhận hàng</div><div style={{ font: 'var(--type-body-sm)', color: 'var(--text-muted)' }}>Nguyễn Văn An · 0912 345 678 · 12 Lê Lợi, Q.1, TP.HCM</div></Card>
      <PaymentMethodPicker value={m} onChange={setM} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, font: 'var(--type-body-sm)' }} className="masm-num">
        <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Giá sản phẩm</span><span>{new Intl.NumberFormat('vi-VN').format(l.price)} ₫</span></div>
      </div>
    </div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px 30px', background: 'var(--surface-card)', borderTop: '1px solid var(--border-default)' }}>
      <div style={{ flex: 1 }}><div style={{ font: 'var(--type-caption)', color: 'var(--text-muted)' }}>Tổng thanh toán</div><Price value={l.price} /></div>
      <Button size="lg" loading={paying} onClick={() => { setPaying(true); setTimeout(() => onPaid(m), 700); }}>Thanh toán</Button>
    </div>
  </div>;
}
function MOrders({ extra }) {
  const { Tabs, Card, OrderStatus, Icon, Price, Button } = window.MASM;
  const orders = extra ? [extra, ...MASM_ORDERS] : MASM_ORDERS;
  const [open, setOpen] = React.useState(orders[0].id);
  const [tab, setTab] = React.useState('buy');
  return <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
    <MHeader title="Đơn hàng" />
    <div style={{ padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Tabs variant="pill" label="Loại đơn" value={tab} onChange={setTab} items={[{ value: 'buy', label: 'Đơn mua', count: orders.length }, { value: 'sell', label: 'Đơn bán', count: 0 }]} />
      {tab === 'sell' && <div style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)', font: 'var(--type-body-sm)' }}>Bạn chưa có đơn bán nào.</div>}
      {tab === 'buy' && orders.map(o => { const l = MASM_LISTINGS.find(x => x.id === o.listing); const isOpen = open === o.id; return (
        <Card key={o.id} padding={0}>
          <button onClick={() => setOpen(isOpen ? null : o.id)} aria-expanded={isOpen} style={{ all: 'unset', boxSizing: 'border-box', width: '100%', display: 'flex', gap: 12, padding: 14, cursor: 'pointer', alignItems: 'center' }}>
            <div className="masm-thumb" style={{ width: 56, flex: 'none' }}><Icon name={l.icon} size={22} /></div>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span style={{ font: 'var(--type-mono)', fontSize: 12, color: 'var(--text-muted)' }}>{o.id}</span><OrderStatus variant="badge" status={o.status} /></div>
              <div style={{ font: '500 14px/1.35 var(--font-sans)', color: 'var(--text-strong)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.title}</div>
              <Price value={l.price} size="sm" />
            </div>
          </button>
          {isOpen && <div style={{ padding: '4px 14px 14px', borderTop: '1px solid var(--border-default)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <OrderStatus status={o.status} events={o.events} />
            {o.status === 'shipping' && <Button block variant="primary" icon="package-check">Đã nhận được hàng</Button>}
            {o.status === 'delivered' && <Button block variant="secondary" icon="star">Đánh giá người bán</Button>}
          </div>}
        </Card>); })}
    </div>
  </div>;
}
function MTabBar({ tab, setTab, onSell }) {
  const { Icon } = window.MASM;
  const items = [['home', 'Trang chủ', 'house'], ['saved', 'Đã lưu', 'heart'], ['sell', 'Đăng tin', 'camera'], ['orders', 'Đơn hàng', 'package'], ['me', 'Tài khoản', 'user']];
  return <nav aria-label="Điều hướng chính" style={{ display: 'flex', padding: '6px 4px 28px', background: 'var(--surface-card)', borderTop: '1px solid var(--border-default)' }}>
    {items.map(([k, l, ic]) => k === 'sell'
      ? <button key={k} onClick={onSell} style={{ all: 'unset', flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, cursor: 'pointer', font: '600 11px/1.2 var(--font-sans)', color: 'var(--primary-text)' }}><span style={{ width: 48, height: 40, borderRadius: 14, background: 'var(--primary)', color: 'var(--text-on-primary)', display: 'grid', placeItems: 'center', boxShadow: 'var(--shadow-md)' }}><Icon name={ic} size={22} /></span>{l}</button>
      : <button key={k} onClick={() => setTab(k)} aria-current={tab === k ? 'page' : undefined} style={{ all: 'unset', flex: 1, minHeight: 50, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, cursor: 'pointer', font: (tab === k ? 600 : 500) + ' 11px/1.2 var(--font-sans)', color: tab === k ? 'var(--primary-text)' : 'var(--text-subtle)' }}><Icon name={ic} size={24} />{l}</button>)}
  </nav>;
}
Object.assign(window, { MHome, MDetail, MCheckout, MOrders, MTabBar, MHeader });
