function WebHeader({ go, route, savedCount }) {
  const { Input, Button, IconButton, Icon } = window.MASM;
  return <header style={{ position: 'sticky', top: 0, zIndex: 10, background: 'var(--surface-card)', borderBottom: '1px solid var(--border-default)' }}>
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '12px 24px', display: 'flex', alignItems: 'center', gap: 20 }}>
      <a href="#" onClick={e => { e.preventDefault(); go({ name: 'home' }); }} style={{ font: '800 24px/1 var(--font-sans)', letterSpacing: '-0.03em', color: 'var(--teal-700)', textDecoration: 'none' }}>MASM</a>
      <div style={{ flex: 1, maxWidth: 560 }}><Input icon="search" placeholder="Tìm xe đạp, máy ảnh, sách…" aria-label="Tìm kiếm" /></div>
      <nav style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: 'auto' }}>
        <Button variant="quiet" icon="heart" onClick={() => go({ name: 'home' })}>Đã lưu{savedCount ? ' (' + savedCount + ')' : ''}</Button>
        <Button variant="quiet" icon="package" onClick={() => go({ name: 'order' })} aria-current={route === 'order' ? 'page' : undefined}>Đơn hàng</Button>
        <IconButton icon="bell" label="Thông báo" />
        <span style={{ width: 36, height: 36, borderRadius: '50%', background: 'var(--teal-100)', color: 'var(--teal-800)', display: 'grid', placeItems: 'center', font: '700 14px/1 var(--font-sans)', margin: '0 8px' }}>A</span>
        <Button icon="camera" onClick={() => go({ name: 'sell' })}>Đăng tin</Button>
      </nav>
    </div>
  </header>;
}
function WebFooter() {
  return <footer style={{ borderTop: '1px solid var(--border-default)', marginTop: 48 }}>
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '24px', display: 'flex', gap: 24, font: '400 13px/1.5 var(--font-sans)', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
      <span style={{ font: '800 16px/1.5 var(--font-sans)', color: 'var(--teal-700)', letterSpacing: '-0.03em' }}>MASM</span>
      <span>Chợ đồ cũ có AI hỗ trợ · Đồ án CMU-SE 403</span><span style={{ marginLeft: 'auto' }}>Điều khoản</span><span>Chính sách bảo mật</span><span>Trung tâm trợ giúp</span>
    </div>
  </footer>;
}
Object.assign(window, { WebHeader, WebFooter });
