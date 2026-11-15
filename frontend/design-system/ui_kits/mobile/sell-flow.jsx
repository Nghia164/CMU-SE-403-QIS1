// 4-step AI-assisted sell wizard — shared by mobile + web kits
const SELL_AI = {
  titles: ['Xe đạp Asama 26 inch, mới thay lốp, khung chắc', 'Xe đạp Asama 26" đi học, đã bảo dưỡng', 'Bán xe đạp Asama 26 inch còn tốt, giá mềm'],
  descs: ['Xe đạp Asama 26 inch, tình trạng tốt. Mới thay lốp và xích, phanh ăn, khung không gỉ. Có vài vết trầy nhẹ ở khung sau. Phù hợp đi học, đi làm quãng ngắn.', 'Asama 26 inch đã qua sử dụng, vận hành êm. Lốp và xích mới thay, yên êm. Trầy nhẹ ngoại hình, không ảnh hưởng sử dụng.'],
  tags: ['#xedap #asama #xedapcu #26inch #hcm', '#xedapdihoc #asama #dodung #thanhly'],
};
const AGENTS = ['Nhận diện sản phẩm', 'Đánh giá tình trạng', 'So sánh giá thị trường', 'Soạn tiêu đề, mô tả & hashtag'];
const AGENT_DETAIL = ['Xe đạp Asama 26 inch · độ chính xác 91%', 'Tốt — trầy nhẹ ở khung sau', '12 tin tương tự trong 30 ngày', 'Đã tạo 1 tiêu đề, 1 mô tả, 5 hashtag'];
const fmtNum = n => n ? new Intl.NumberFormat('vi-VN').format(n) : '';

function AiField({ label, value, onChange, multiline, variants, aiIdx, setAiIdx }) {
  const { AiSuggestion, Input, Button } = window.MASM;
  const [edit, setEdit] = React.useState(false);
  const [regen, setRegen] = React.useState(false);
  if (edit) return <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
    <Input label={label} value={value} onChange={e => onChange(e.target.value)} multiline={multiline} rows={4} autoFocus />
    <Button variant="quiet" size="sm" icon="sparkles" style={{ alignSelf: 'flex-start', paddingLeft: 0 }} onClick={() => { onChange(variants[aiIdx]); setEdit(false); }}>Khôi phục gợi ý AI</Button>
  </div>;
  return <AiSuggestion label={label} regenerating={regen} onEdit={() => setEdit(true)}
    onRegenerate={() => { setRegen(true); setTimeout(() => { const n = (aiIdx + 1) % variants.length; setAiIdx(n); onChange(variants[n]); setRegen(false); }, 1100); }}>
    <span style={{ font: multiline ? 'var(--type-body-sm)' : 'var(--type-title)', lineHeight: 1.5 }}>{value}</span>
  </AiSuggestion>;
}

function SellFlow({ onClose, onDone, embedded }) {
  const { ListingWizard, PhotoUploader, AiProgress, AiPriceRange, Input, Select, AiBadge, PublishConfirm, Card, Badge, Price, Button, Icon } = window.MASM;
  const [step, setStep] = React.useState(0);
  const [photos, setPhotos] = React.useState([{ id: 1, icon: 'bike' }, { id: 2, icon: 'bike' }]);
  const [agentAt, setAgentAt] = React.useState(0);
  const [title, setTitle] = React.useState(SELL_AI.titles[0]); const [ti, setTi] = React.useState(0);
  const [desc, setDesc] = React.useState(SELL_AI.descs[0]); const [di, setDi] = React.useState(0);
  const [tags, setTags] = React.useState(SELL_AI.tags[0]); const [gi, setGi] = React.useState(0);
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
    const t = setInterval(() => setAgentAt(a => { if (a >= AGENTS.length) { clearInterval(t); return a; } return a + 1; }), 900);
    return () => clearInterval(t);
  }, [step]);
  const agentSteps = AGENTS.map((l, i) => ({ label: l, status: i < agentAt ? 'done' : i === agentAt ? 'running' : 'pending', detail: i < agentAt ? AGENT_DETAIL[i] : i === agentAt ? 'Đang xử lý…' : undefined }));
  const aiDone = agentAt >= AGENTS.length;
  const pickPrice = w => { setPick(w); setPrice(w === 'quick' ? 1200000 : 1450000); };
  const customPrice = price !== 1200000 && price !== 1450000;

  if (done) return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, textAlign: 'center', background: 'var(--bg-app)' }}>
      <span style={{ width: 72, height: 72, borderRadius: '50%', background: 'var(--primary-soft)', color: 'var(--primary)', display: 'grid', placeItems: 'center' }}><Icon name="circle-check" size={40} /></span>
      <h2 style={{ margin: 0, font: 'var(--type-h2)', color: 'var(--text-strong)' }}>Đã đăng tin!</h2>
      <p style={{ margin: 0, font: 'var(--type-body-sm)', color: 'var(--text-muted)', maxWidth: 300 }}>Tin của bạn đã hiển thị cho người mua. Chúng tôi sẽ báo khi có người nhắn tin hoặc đặt mua.</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%', maxWidth: 320, marginTop: 8 }}>
        <Button block onClick={onDone}>Về trang chủ</Button>
        <Button block variant="secondary" onClick={() => { setDone(false); setStep(0); setOk(false); }}>Đăng tin khác</Button>
      </div>
    </div>
  );

  const footer = {
    0: { onNext: () => setStep(1), nextLabel: 'Phân tích bằng AI', nextDisabled: !photos.length },
    1: { onNext: () => setStep(2), nextLabel: aiDone ? 'Xem gợi ý' : 'AI đang phân tích…', nextDisabled: !aiDone },
    2: { onNext: () => setStep(3), nextLabel: 'Tiếp tục', nextDisabled: !title || !price },
    3: { hideFooter: true },
  }[step];

  return (
    <ListingWizard current={step} onBack={() => setStep(step - 1)} onClose={onClose} {...footer}>
      {step === 0 && <>
        <div><h2 style={{ margin: '0 0 4px', font: 'var(--type-h3)', color: 'var(--text-strong)' }}>Thêm ảnh sản phẩm</h2><p style={{ margin: 0, font: 'var(--type-body-sm)', color: 'var(--text-muted)' }}>AI sẽ nhận diện, đề xuất giá và soạn nội dung. Bạn luôn có thể sửa lại.</p></div>
        <PhotoUploader photos={photos} onAdd={f => setPhotos(p => [...p, { id: Date.now(), icon: 'image' }])} onRemove={id => setPhotos(p => p.filter(x => x.id !== id))} />
      </>}
      {step === 1 && <>
        <div style={{ display: 'flex', gap: 8 }}>{photos.slice(0, 4).map(p => <div key={p.id} className="masm-thumb" style={{ width: 56 }}><Icon name={p.icon} size={22} /></div>)}</div>
        <AiProgress steps={agentSteps} onCancel={() => { setAgentAt(AGENTS.length); setStep(2); }} />
      </>}
      {step === 2 && <>
        <AiField label="Tiêu đề" value={title} onChange={setTitle} variants={SELL_AI.titles} aiIdx={ti} setAiIdx={setTi} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Select label="Danh mục" options={['Xe đạp', 'Xe máy', 'Phụ tùng']} defaultValue="Xe đạp" />
          <Select label="Tình trạng" options={['Mới', 'Như mới', 'Tốt', 'Khá', 'Cũ']} value={cond} onChange={e => setCond(e.target.value)} />
        </div>
        <AiPriceRange quick={1200000} optimal={1450000} confidence={82} basis="Dựa trên 12 tin tương tự trong 30 ngày" sources={MASM_PRICE_SOURCES} maxSources={3}
          selected={customPrice ? undefined : pick} onSelect={pickPrice} regenerating={priceRegen}
          onRegenerate={() => { setPriceRegen(true); setTimeout(() => setPriceRegen(false), 1100); }}
          onEdit={() => { const el = document.getElementById('sell-price'); el && el.focus(); }} />
        <Input id="sell-price" label="Giá bán của bạn" suffix="₫" inputMode="numeric" value={fmtNum(price)} onChange={e => setPrice(+e.target.value.replace(/\D/g, ''))}
          hint={customPrice ? 'Bạn đã tự đặt giá.' : 'Đã điền theo gợi ý AI — bạn có thể sửa.'} />
        <AiField label="Mô tả" value={desc} onChange={setDesc} multiline variants={SELL_AI.descs} aiIdx={di} setAiIdx={setDi} />
        <AiField label="Hashtag" value={tags} onChange={setTags} variants={SELL_AI.tags} aiIdx={gi} setAiIdx={setGi} />
      </>}
      {step === 3 && <>
        <h2 style={{ margin: 0, font: 'var(--type-h3)', color: 'var(--text-strong)' }}>Xác nhận đăng tin</h2>
        <PublishConfirm confirmed={ok} onConfirmedChange={setOk} publishing={publishing} onPublish={() => { setPublishing(true); setTimeout(() => { setPublishing(false); setDone(true); }, 1000); }}>
          <Card style={{ display: 'flex', gap: 12 }}>
            <div className="masm-thumb" style={{ width: 80, flex: 'none' }}><Icon name="bike" size={28} /></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
              <div style={{ font: 'var(--type-title)', color: 'var(--text-strong)' }}>{title}</div>
              <Price value={price} tone="primary" />
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><Badge size="sm">{cond}</Badge><Badge size="sm">{photos.length} ảnh</Badge>{!customPrice && <AiBadge size="sm">Giá AI</AiBadge>}</div>
            </div>
          </Card>
          <Card style={{ font: 'var(--type-body-sm)', color: 'var(--text-body)' }}>{desc}<div style={{ color: 'var(--primary-text)', marginTop: 8 }}>{tags}</div></Card>
          <Button variant="ghost" icon="pencil" size="sm" onClick={() => setStep(2)} style={{ alignSelf: 'flex-start' }}>Quay lại chỉnh sửa</Button>
        </PublishConfirm>
      </>}
    </ListingWizard>
  );
}
Object.assign(window, { SellFlow });
