const A_USERS = [
  { id: 'u1', name: 'Nguyễn Minh Anh', email: 'minhanh@gmail.com', role: 'Người bán', joined: '12/03/2026', listings: 23, status: 'active' },
  { id: 'u2', name: 'Trần Quốc Bảo', email: 'bao.tran@gmail.com', role: 'Người mua', joined: '02/07/2026', listings: 0, status: 'locked' },
  { id: 'u3', name: 'Lê Thu Hà', email: 'thuha.le@gmail.com', role: 'Người bán', joined: '28/10/2026', listings: 4, status: 'pending' },
  { id: 'u4', name: 'Phạm Gia Huy', email: 'giahuy.p@gmail.com', role: 'Người bán', joined: '15/01/2026', listings: 18, status: 'active' },
  { id: 'u5', name: 'Võ Ngọc Trâm', email: 'ngoctram.vo@gmail.com', role: 'Người mua', joined: '09/11/2026', listings: 0, status: 'active' },
];
// Tin đã đăng (hiển thị ngay, không duyệt trước: docs/adr/0001). Admin gỡ kèm lý do hoặc khôi phục.
const A_LISTINGS = [
  { id: 'm1', title: 'Xe đạp Asama 26 inch, mới thay lốp', icon: 'bike', seller: 'Nguyễn Minh Anh', price: 1450000, ai: true, reports: 0, status: 'active', at: '5 phút trước' },
  { id: 'm2', title: 'Túi xách hàng hiệu like auth giá rẻ', icon: 'shopping-bag', seller: 'Shop Thanh Lý 247', price: 350000, ai: false, reports: 4, status: 'active', at: '12 phút trước' },
  { id: 'm3', title: 'Máy ảnh Fujifilm X-T20 kèm lens', icon: 'camera', seller: 'Lê Thu Hà', price: 8900000, ai: true, reports: 0, status: 'active', at: '18 phút trước' },
  { id: 'm4', title: 'Thuốc giảm cân nhập khẩu', icon: 'pill', seller: 'Bảo An Store', price: 220000, ai: false, reports: 3, status: 'removed', reason: 'Hàng cấm kinh doanh', at: '25 phút trước' },
  { id: 'm5', title: 'Ghế gỗ sồi phong cách Bắc Âu', icon: 'armchair', seller: 'Phạm Gia Huy', price: 650000, ai: true, reports: 0, status: 'active', at: '40 phút trước' },
];
const L_ST = { active: ['Đang hiển thị', 'success'], removed: ['Đã gỡ', 'danger'], hidden: ['Người bán ẩn', 'neutral'], sold: ['Đã bán', 'info'] };
const A_REPORTS = [
  { id: 'BC-1093', target: 'Túi xách hàng hiệu like auth', kind: 'Tin đăng', reason: 'Hàng giả, nhái thương hiệu', reporter: 'Võ Ngọc Trâm', count: 4, status: 'new' },
  { id: 'BC-1092', target: 'Shop Thanh Lý 247', kind: 'Tài khoản', reason: 'Lừa đảo, không giao hàng', reporter: 'Trần Quốc Bảo', count: 2, status: 'progress' },
  { id: 'BC-1088', target: 'iPhone 12 128GB pin 86%', kind: 'Tin đăng', reason: 'Mô tả sai tình trạng', reporter: 'Phạm Gia Huy', count: 1, status: 'new' },
  { id: 'BC-1081', target: 'Đàn guitar Yamaha F310', kind: 'Tin đăng', reason: 'Spam, đăng trùng lặp', reporter: 'Lê Thu Hà', count: 1, status: 'done' },
];
const U_ST = { active: ['Hoạt động', 'success'], locked: ['Đã khoá', 'danger'], pending: ['Chờ xác minh', 'warning'] };
const R_ST = { new: ['Mới', 'danger'], progress: ['Đang xử lý', 'info'], done: ['Đã xử lý', 'neutral'] };
const vndA = n => new Intl.NumberFormat('vi-VN').format(n) + ' ₫';

function ASidebar({ section, setSection, counts }) {
  const { Icon } = window.MASM;
  const items = [['overview', 'Tổng quan', 'layout-dashboard'], ['acc', 'Tài khoản', 'users'], ['mod', 'Quản lý tin', 'file-text', counts.mod], ['rep', 'Báo cáo vi phạm', 'flag', counts.rep], ['orders', 'Đơn hàng', 'receipt'], ['settings', 'Cài đặt', 'settings']];
  return <aside style={{ width: 240, flex: 'none', background: 'var(--surface-card)', borderRight: '1px solid var(--border-default)', display: 'flex', flexDirection: 'column', padding: '16px 12px', gap: 4 }}>
    <div style={{ padding: '4px 12px 16px', display: 'flex', alignItems: 'baseline', gap: 8 }}><span style={{ font: '800 22px/1 var(--font-sans)', letterSpacing: '-0.03em', color: 'var(--teal-700)' }}>MASM</span><span style={{ font: '600 12px/1 var(--font-sans)', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 'var(--ls-caps)' }}>Admin</span></div>
    {items.map(([k, l, ic, n]) => { const on = section === k || (section === 'overview' && false); return (
      <button key={k} onClick={() => setSection(k)} aria-current={section === k ? 'page' : undefined}
        style={{ all: 'unset', boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 10, height: 40, padding: '0 12px', borderRadius: 'var(--radius-md)', cursor: 'pointer', font: (section === k ? 600 : 500) + ' 14px/1 var(--font-sans)', color: section === k ? 'var(--primary-text)' : 'var(--text-body)', background: section === k ? 'var(--primary-soft)' : 'transparent' }}>
        <Icon name={ic} size={18} /><span style={{ flex: 1 }}>{l}</span>{n ? <span className="masm-tab-count" style={{ background: 'var(--danger-bg)', color: 'var(--danger-text)' }}>{n}</span> : null}
      </button>); })}
    <div style={{ marginTop: 'auto', padding: 12, font: '400 12px/1.4 var(--font-sans)', color: 'var(--text-subtle)' }}>Đồ án CMU-SE 403</div>
  </aside>;
}
function ATopbar({ theme, setTheme }) {
  const { Input, IconButton } = window.MASM;
  return <header style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 24px', background: 'var(--surface-card)', borderBottom: '1px solid var(--border-default)' }}>
    <div style={{ width: 360 }}><Input icon="search" placeholder="Tìm người dùng, tin đăng, mã báo cáo…" aria-label="Tìm kiếm" /></div>
    <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 4 }}>
      <IconButton icon={theme === 'dark' ? 'sun' : 'moon'} label={theme === 'dark' ? 'Chế độ sáng' : 'Chế độ tối'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} />
      <IconButton icon="bell" label="Thông báo" />
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, paddingLeft: 8, font: '600 14px/1.2 var(--font-sans)', color: 'var(--text-strong)' }}><span style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--surface-inverse)', color: 'var(--text-inverse)', display: 'grid', placeItems: 'center', font: '700 13px/1 var(--font-sans)' }}>QT</span>Quản trị viên</span>
    </div>
  </header>;
}
function AAccounts({ users, setUsers }) {
  const { DataTable, Badge, Button } = window.MASM;
  const [confirm, setConfirm] = React.useState(null);
  const { Dialog } = window.MASM;
  const flip = u => setUsers(us => us.map(x => x.id === u.id ? { ...x, status: x.status === 'locked' ? 'active' : 'locked' } : x));
  return <>
    <DataTable caption="Danh sách tài khoản" rows={users} columns={[
      { key: 'name', header: 'Người dùng', render: r => <div><div style={{ fontWeight: 600, color: 'var(--text-strong)' }}>{r.name}</div><div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.email}</div></div> },
      { key: 'role', header: 'Vai trò' }, { key: 'joined', header: 'Ngày tham gia' }, { key: 'listings', header: 'Tin đăng', align: 'right' },
      { key: 'status', header: 'Trạng thái', render: r => <Badge size="sm" tone={U_ST[r.status][1]}>{U_ST[r.status][0]}</Badge> },
      { key: 'a', header: '', align: 'right', render: r => <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}><Button size="sm" variant="quiet">Chi tiết</Button>{r.status === 'locked' ? <Button size="sm" variant="secondary" icon="lock-open" onClick={() => flip(r)}>Mở khoá</Button> : <Button size="sm" variant="secondary" icon="lock" onClick={() => setConfirm(r)}>Khoá</Button>}</div> },
    ]} />
    <Dialog open={!!confirm} onClose={() => setConfirm(null)} title="Khoá tài khoản?" footer={<><Button variant="secondary" onClick={() => setConfirm(null)}>Huỷ</Button><Button variant="danger" icon="lock" onClick={() => { flip(confirm); setConfirm(null); }}>Khoá tài khoản</Button></>}>
      {confirm && <>Tài khoản <b>{confirm.name}</b> sẽ không thể đăng nhập, đăng tin hay đặt mua cho đến khi được mở khoá. Các tin đang hiển thị sẽ bị ẩn.</>}
    </Dialog>
  </>;
}
function AListings({ rows, setRows }) {
  const { DataTable, Badge, Button, Icon, Dialog, Input } = window.MASM;
  const [target, setTarget] = React.useState(null);
  const [reason, setReason] = React.useState('');
  const valid = reason.trim().length >= 5;
  const setStatus = (id, status, why) => setRows(rs => rs.map(r => r.id === id ? { ...r, status, reason: why } : r));
  const active = rows.filter(r => r.status === 'active').length;
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
    <div style={{ font: 'var(--type-body-sm)', color: 'var(--text-muted)', minHeight: 36, display: 'flex', alignItems: 'center' }}>{active} tin đang hiển thị · Tin hiện ngay khi người bán xác nhận; quản trị viên gỡ tin vi phạm (kèm lý do) và có thể khôi phục.</div>
    <DataTable caption="Quản lý tin đăng" rows={rows} empty="Chưa có tin đăng." columns={[
      { key: 'title', header: 'Tin đăng', render: r => <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><div className="masm-thumb" style={{ width: 44, flex: 'none' }}><Icon name={r.icon} size={20} /></div><div><div style={{ fontWeight: 600, color: 'var(--text-strong)' }}>{r.title}</div><div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.seller} · {r.at}</div></div></div> },
      { key: 'price', header: 'Giá', align: 'right', render: r => <span className="masm-num" style={{ fontWeight: 600 }}>{vndA(r.price)}</span> },
      { key: 'ai', header: 'Nội dung', render: r => r.ai ? <Badge size="sm" tone="ai" icon="sparkles">Có dùng gợi ý AI</Badge> : <Badge size="sm">Người bán tự nhập</Badge> },
      { key: 'reports', header: 'Báo cáo', align: 'right', render: r => <span className="masm-num" style={{ fontWeight: r.reports > 2 ? 700 : 400, color: r.reports > 2 ? 'var(--danger-text)' : 'inherit' }}>{r.reports}</span> },
      { key: 'status', header: 'Trạng thái', render: r => <div><Badge size="sm" tone={L_ST[r.status][1]}>{L_ST[r.status][0]}</Badge>{r.reason && r.status === 'removed' && <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{r.reason}</div>}</div> },
      { key: 'a', header: '', align: 'right', render: r => <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>{r.ai && <Button size="sm" variant="quiet">Xem bản AI</Button>}{r.status === 'removed'
        ? <Button size="sm" variant="secondary" icon="rotate-ccw" onClick={() => setStatus(r.id, 'active')}>Khôi phục</Button>
        : r.status === 'active' && <Button size="sm" variant="danger" icon="eye-off" onClick={() => { setTarget(r); setReason(''); }}>Gỡ tin</Button>}</div> },
    ]} />
    <Dialog open={!!target} onClose={() => setTarget(null)} title="Gỡ tin đăng?" footer={<><Button variant="secondary" onClick={() => setTarget(null)}>Huỷ</Button><Button variant="danger" icon="eye-off" disabled={!valid} onClick={() => { setStatus(target.id, 'removed', reason.trim()); setTarget(null); }}>Gỡ tin</Button></>}>
      {target && <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>Tin <b style={{ color: 'var(--text-strong)' }}>{target.title}</b> sẽ không còn hiển thị. Người bán nhận thông báo kèm lý do. Bạn có thể khôi phục sau.</div>
        <Input label="Lý do gỡ" multiline rows={2} value={reason} onChange={e => setReason(e.target.value)} placeholder="Ví dụ: Hàng giả, nhái thương hiệu" hint="Từ 5 đến 300 ký tự. Lý do được gửi cho người bán và ghi vào nhật ký." />
      </div>}
    </Dialog>
  </div>;
}
function AReports({ rows, setRows }) {
  const { DataTable, Badge, Button, Dialog, Radio, Input } = window.MASM;
  const [open, setOpen] = React.useState(null);
  const [act, setAct] = React.useState('remove');
  return <>
    <DataTable caption="Báo cáo vi phạm" rows={rows} columns={[
      { key: 'id', header: 'Mã', render: r => <span style={{ font: 'var(--type-mono)', fontSize: 12 }}>{r.id}</span> },
      { key: 'target', header: 'Đối tượng', render: r => <div><div style={{ fontWeight: 600, color: 'var(--text-strong)' }}>{r.target}</div><div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.kind}</div></div> },
      { key: 'reason', header: 'Lý do' }, { key: 'reporter', header: 'Người báo cáo' },
      { key: 'count', header: 'Số báo cáo', align: 'right', render: r => <span className="masm-num" style={{ fontWeight: r.count > 2 ? 700 : 400, color: r.count > 2 ? 'var(--danger-text)' : 'inherit' }}>{r.count}</span> },
      { key: 'status', header: 'Trạng thái', render: r => <Badge size="sm" tone={R_ST[r.status][1]}>{R_ST[r.status][0]}</Badge> },
      { key: 'a', header: '', align: 'right', render: r => r.status === 'done' ? <Button size="sm" variant="quiet">Xem lịch sử</Button> : <Button size="sm" onClick={() => { setOpen(r); setAct('remove'); }}>Xử lý</Button> },
    ]} />
    <Dialog open={!!open} onClose={() => setOpen(null)} title={open ? 'Xử lý báo cáo ' + open.id : ''} footer={<><Button variant="secondary" onClick={() => setOpen(null)}>Huỷ</Button><Button variant={act === 'ignore' ? 'primary' : 'danger'} onClick={() => { setRows(rs => rs.map(x => x.id === open.id ? { ...x, status: 'done' } : x)); setOpen(null); }}>Xác nhận xử lý</Button></>}>
      {open && <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div><b style={{ color: 'var(--text-strong)' }}>{open.target}</b> — {open.reason} ({open.count} báo cáo)</div>
        <div role="radiogroup" aria-label="Hình thức xử lý" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {[['remove', 'Gỡ tin đăng', 'Ẩn tin và thông báo cho người bán'], ['warn', 'Cảnh cáo người bán', 'Ghi nhận vi phạm, chưa gỡ tin'], ['lock', 'Khoá tài khoản', 'Áp dụng cho vi phạm nghiêm trọng hoặc tái phạm'], ['ignore', 'Bỏ qua', 'Báo cáo không hợp lệ']].map(([v, l, d]) => <Radio key={v} name="act" value={v} label={l} description={d} checked={act === v} onChange={() => setAct(v)} />)}
        </div>
        <Input label="Ghi chú nội bộ" multiline rows={2} placeholder="Lý do quyết định (chỉ quản trị viên thấy)" />
      </div>}
    </Dialog>
  </>;
}
Object.assign(window, { A_USERS, A_LISTINGS, A_REPORTS, ASidebar, ATopbar, AAccounts, AListings, AReports });
