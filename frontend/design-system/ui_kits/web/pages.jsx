const vnd = n => new Intl.NumberFormat('vi-VN').format(n) + ' ₫';
function WHome({ go, saved, toggleSave }) {
  const { Button, ListingCard, Select, Icon } = window.MASM;
  const [cat, setCat] = React.useState('all');
  const list = MASM_LISTINGS.filter(l => cat === 'all' || l.cat === cat);
  return <div style={{ maxWidth: 1200, margin: '0 auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 20 }}>
    <section style={{ display: 'flex', alignItems: 'center', gap: 24, padding: '24px 28px', borderRadius: 'var(--radius-xl)', background: 'var(--primary-soft)', border: '1px solid var(--primary-soft-border)' }}>
      <div style={{ flex: 1 }}><h1 style={{ margin: '0 0 6px', font: 'var(--type-h1)', letterSpacing: '-0.02em', color: 'var(--text-strong)' }}>Đồ cũ, giá đúng, bán nhanh</h1><p style={{ margin: 0, font: 'var(--type-body)', color: 'var(--text-muted)', maxWidth: 560 }}>Chụp vài tấm ảnh — AI nhận diện sản phẩm, gợi ý giá và soạn sẵn tin đăng. Bạn chỉ cần duyệt và bấm đăng.</p></div>
      <Button size="lg" icon="camera" onClick={() => go({ name: 'sell' })}>Đăng tin ngay</Button>
    </section>
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {MASM_CATEGORIES.map(c => <Button key={c.value} size="sm" icon={c.icon} variant={cat === c.value ? 'primary' : 'secondary'} aria-pressed={cat === c.value} onClick={() => setCat(c.value)} style={{ borderRadius: 999 }}>{c.label}</Button>)}
    </div>
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
      <h2 style={{ margin: 0, font: 'var(--type-h3)', color: 'var(--text-strong)' }}>Tin mới gần bạn <span style={{ font: 'var(--type-body-sm)', color: 'var(--text-muted)' }}>· {list.length} tin</span></h2>
      <div style={{ width: 200 }}><Select aria-label="Sắp xếp" options={['Mới nhất', 'Giá thấp đến cao', 'Giá cao đến thấp', 'Gần tôi nhất']} defaultValue="Mới nhất" /></div>
    </div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))', gap: 16 }}>
      {list.map(l => <ListingCard key={l.id} {...l} placeholderIcon={l.icon} saved={saved.includes(l.id)} onSave={() => toggleSave(l.id)} onClick={() => go({ name: 'detail', id: l.id })} />)}
    </div>
  </div>;
}
function WDetail({ id, go, saved, toggleSave }) {
  const { Icon, Price, Badge, Card, Button, IconButton } = window.MASM;
  const l = MASM_LISTINGS.find(x => x.id === id);
  const [img, setImg] = React.useState(0);
  return <div style={{ maxWidth: 1200, margin: '0 auto', padding: '16px 24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
    <nav aria-label="Breadcrumb" style={{ font: 'var(--type-body-sm)', color: 'var(--text-muted)', display: 'flex', gap: 6, alignItems: 'center' }}><a href="#" onClick={e => { e.preventDefault(); go({ name: 'home' }); }}>Trang chủ</a><Icon name="chevron-right" size={14} /><span>{(MASM_CATEGORIES.find(c => c.value === l.cat) || {}).label}</span><Icon name="chevron-right" size={14} /><span style={{ color: 'var(--text-body)' }}>{l.title}</span></nav>
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr)', gap: 28, alignItems: 'start' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ aspectRatio: '4/3', borderRadius: 'var(--radius-lg)', background: 'var(--surface-sunken)', display: 'grid', placeItems: 'center', color: 'var(--sand-400)', position: 'relative' }}><Icon name={l.icon} size={96} /><span style={{ position: 'absolute', bottom: 12, right: 12 }}><Badge tone="solid" size="sm">{img + 1}/5</Badge></span></div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 8 }}>{[0, 1, 2, 3, 4].map(i => <button key={i} onClick={() => setImg(i)} aria-label={'Ảnh ' + (i + 1)} className="masm-thumb" style={{ border: img === i ? '2px solid var(--primary)' : '2px solid transparent', cursor: 'pointer', padding: 0 }}><Icon name={i ? 'image' : l.icon} size={22} /></button>)}</div>
        <Card style={{ marginTop: 8 }}><h2 style={{ margin: '0 0 8px', font: 'var(--type-title)', color: 'var(--text-strong)' }}>Mô tả</h2><p style={{ margin: 0, font: 'var(--type-body)', lineHeight: 1.65 }}>{l.desc}</p></Card>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, position: 'sticky', top: 88 }}>
        <div style={{ display: 'flex', gap: 8 }}><Badge tone="primary">{l.condition}</Badge><span style={{ display: 'flex', alignItems: 'center', gap: 4, font: 'var(--type-body-sm)', color: 'var(--text-muted)' }}><Icon name="map-pin" size={14} />{l.location} · {l.postedAt}</span></div>
        <h1 style={{ margin: 0, font: 'var(--type-h2)', color: 'var(--text-strong)' }}>{l.title}</h1>
        <Price value={l.price} original={l.original} size="lg" />
        <div style={{ display: 'flex', gap: 8 }}><Button size="lg" block disabled={l.sold} onClick={() => go({ name: 'checkout', id })}>{l.sold ? 'Đã bán' : 'Mua ngay'}</Button><Button size="lg" variant="secondary" icon="message-circle">Chat</Button><IconButton icon="heart" label="Lưu tin" variant="secondary" pressed={saved.includes(id)} onClick={() => toggleSave(id)} style={{ width: 52, height: 52 }} /></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 12, borderRadius: 'var(--radius-md)', background: 'var(--primary-soft)', color: 'var(--primary-text)', font: '500 13px/1.4 var(--font-sans)' }}><Icon name="shield-check" size={18} />Thanh toán qua MASM: tiền được giữ đến khi bạn xác nhận nhận hàng.</div>
        <Card style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--teal-100)', color: 'var(--teal-800)', display: 'grid', placeItems: 'center', font: '700 18px/1 var(--font-sans)' }}>{l.seller[0]}</span>
          <div style={{ flex: 1 }}><div style={{ font: 'var(--type-title)', color: 'var(--text-strong)' }}>{l.seller}</div><div style={{ display: 'flex', alignItems: 'center', gap: 4, font: '400 13px/1.4 var(--font-sans)', color: 'var(--text-muted)' }}><Icon name="star" size={14} style={{ color: 'var(--teal-500)' }} />{l.rating} · {l.sales} sản phẩm đã bán · Phản hồi trong 1 giờ</div></div>
          <Button variant="ghost" size="sm">Xem trang</Button>
        </Card>
        <Button variant="quiet" size="sm" icon="flag" style={{ alignSelf: 'flex-start' }}>Báo cáo tin đăng</Button>
      </div>
    </div>
  </div>;
}
function WCheckout({ id, go }) {
  const { PaymentMethodPicker, Card, Price, Button, Icon, Input, Radio } = window.MASM;
  const l = MASM_LISTINGS.find(x => x.id === id);
  const [m, setM] = React.useState('demo'); const [paying, setPaying] = React.useState(false);
  return <div style={{ maxWidth: 1000, margin: '0 auto', padding: '24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
    <h1 style={{ margin: 0, font: 'var(--type-h2)', color: 'var(--text-strong)' }}>Thanh toán</h1>
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr)', gap: 24, alignItems: 'start' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Card style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ margin: 0, font: 'var(--type-title)', color: 'var(--text-strong)' }}>Thông tin nhận hàng</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}><Input label="Họ và tên" defaultValue="Nguyễn Văn An" /><Input label="Số điện thoại" defaultValue="0912 345 678" inputMode="tel" /></div>
          <Input label="Địa chỉ" defaultValue="12 Lê Lợi, P. Bến Nghé, Q.1, TP.HCM" />
        </Card>
        <Card><PaymentMethodPicker value={m} onChange={setM} /></Card>
      </div>
      <Card style={{ display: 'flex', flexDirection: 'column', gap: 14, position: 'sticky', top: 88 }}>
        <div style={{ display: 'flex', gap: 12 }}><div className="masm-thumb" style={{ width: 64, flex: 'none' }}><Icon name={l.icon} size={24} /></div><div style={{ font: '500 14px/1.4 var(--font-sans)', color: 'var(--text-strong)' }}>{l.title}<div style={{ font: '400 12px/1.4 var(--font-sans)', color: 'var(--text-muted)' }}>Người bán: {l.seller}</div></div></div>
        <div className="masm-num" style={{ display: 'flex', flexDirection: 'column', gap: 8, font: 'var(--type-body-sm)', paddingTop: 12, borderTop: '1px solid var(--border-default)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Giá sản phẩm</span><span>{vnd(l.price)}</span></div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: 12, borderTop: '1px solid var(--border-default)' }}><span style={{ font: 'var(--type-label)' }}>Tổng cộng</span><Price value={l.price} /></div>
        <Button size="lg" block loading={paying} onClick={() => { setPaying(true); setTimeout(() => go({ name: 'order', fresh: id }), 700); }}>{paying ? 'Đang xử lý…' : 'Thanh toán ' + vnd(l.price)}</Button>
        <div style={{ font: '400 12px/1.4 var(--font-sans)', color: 'var(--text-muted)', textAlign: 'center' }}>Thanh toán giả lập: đơn chuyển sang Đã thanh toán ngay, không trừ tiền thật.</div>
      </Card>
    </div>
  </div>;
}
function WOrder({ fresh }) {
  const { Card, OrderStatus, Icon, Price, Button, Toast } = window.MASM;
  const o = fresh ? { id: 'DH-2611-09102', listing: fresh, status: 'paid', events: { paid: 'Vừa xong · thanh toán giả lập' } } : MASM_ORDERS[0];
  const l = MASM_LISTINGS.find(x => x.id === o.listing);
  const [toast, setToast] = React.useState(!!fresh);
  return <div style={{ maxWidth: 1000, margin: '0 auto', padding: '24px', display: 'flex', flexDirection: 'column', gap: 16 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><h1 style={{ margin: 0, font: 'var(--type-h2)', color: 'var(--text-strong)' }}>Đơn hàng</h1><span style={{ font: 'var(--type-mono)', color: 'var(--text-muted)' }}>{o.id}</span><OrderStatus variant="badge" status={o.status} /></div>
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 24, alignItems: 'start' }}>
      <Card><h2 style={{ margin: '0 0 16px', font: 'var(--type-title)', color: 'var(--text-strong)' }}>Trạng thái</h2><OrderStatus status={o.status} events={o.events} /></Card>
      <Card style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', gap: 12 }}><div className="masm-thumb" style={{ width: 72, flex: 'none' }}><Icon name={l.icon} size={26} /></div><div><div style={{ font: '500 15px/1.4 var(--font-sans)', color: 'var(--text-strong)' }}>{l.title}</div><Price value={l.price} size="sm" /></div></div>
        <div style={{ display: 'flex', gap: 8 }}><Button variant="secondary" icon="message-circle" block>Chat với người bán</Button><Button block icon="package-check" disabled={o.status !== 'shipping'}>Đã nhận hàng</Button></div>
        <div style={{ font: '400 12px/1.4 var(--font-sans)', color: 'var(--text-muted)' }}>Chỉ bấm "Đã nhận hàng" sau khi kiểm tra sản phẩm. Sau đó bạn có thể đánh giá người bán.</div>
      </Card>
    </div>
    {toast && <div style={{ position: 'fixed', right: 24, bottom: 24, zIndex: 60 }}><Toast title="Thanh toán thành công" message="Người bán đã được thông báo để chuẩn bị hàng." onClose={() => setToast(false)} /></div>}
  </div>;
}
Object.assign(window, { WHome, WDetail, WCheckout, WOrder });
