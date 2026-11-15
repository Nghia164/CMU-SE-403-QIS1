'use client';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { Schemas, User } from '@api/index';
import { SESSION_EXPIRED, GRAFANA_URL, api, errorMessage, hasSession, unwrap } from '@/lib/client';
import { AUDIT_LABEL, dateTime, vnd } from '@/lib/format';
import { Accounts } from './Accounts';
import { Button, Card, DataTable, Icon, IconButton, Input, StatCard, Toast } from './ds';
import { Listings } from './Listings';
import { Reports } from './Reports';
import { AiPanel, Audit, Categories, Orders, Reviews } from './Sections';
import { DirectoryContext, ErrorLine, NotifyContext, Wrap, useDirectory, useLoad, type Note } from './ui';

type Section = 'overview' | 'acc' | 'listings' | 'rep' | 'orders' | 'reviews' | 'cats' | 'ai' | 'audit';

const NAV: [Section, string, string][] = [
  ['overview', 'Tổng quan', 'layout-dashboard'],
  ['acc', 'Tài khoản', 'users'],
  ['listings', 'Quản lý tin', 'shield-check'],
  ['rep', 'Báo cáo vi phạm', 'flag'],
  ['orders', 'Đơn hàng', 'receipt'],
  ['reviews', 'Đánh giá', 'star'],
  ['cats', 'Danh mục', 'layout-grid'],
  ['ai', 'AI: chất lượng và hạn mức', 'sparkles'],
  ['audit', 'Nhật ký quản trị', 'scroll-text'],
];
const TITLES = Object.fromEntries(NAV.map(([k, l]) => [k, l])) as Record<Section, string>;
const fromHash = (): Section => {
  const h = (typeof location !== 'undefined' ? location.hash : '').replace('#/', '') as Section;
  return NAV.some(([k]) => k === h) ? h : 'overview';
};

type Me = User & { terms_outdated?: boolean };

export function AdminApp() {
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    try {
      const s = localStorage.getItem('masm-admin-theme');
      setTheme(s === 'dark' || s === 'light' ? s : window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    } catch { /* bỏ qua */ }
  }, []);
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem('masm-admin-theme', theme); } catch { /* bỏ qua */ }
  }, [theme]);

  const check = useCallback(async () => {
    if (!hasSession()) {
      setMe(null);
      setReady(true);
      return;
    }
    const r = await api.GET('/me');
    setMe(r.response.ok ? ((r.data as Me) ?? null) : null);
    setReady(true);
  }, []);
  useEffect(() => {
    void check();
    const out = () => { setMe(null); };
    window.addEventListener(SESSION_EXPIRED, out);
    return () => window.removeEventListener(SESSION_EXPIRED, out);
  }, [check]);

  if (!ready) return <div className="login-wrap"><p className="cell-sub">Đang tải…</p></div>;
  if (!me || me.role !== 'admin') return <Login wrongRole={!!me && me.role !== 'admin'} onDone={check} onLogout={async () => { await api.logout(); setMe(null); }} />;
  return <Shell me={me} theme={theme} setTheme={setTheme} onLogout={async () => { await api.logout(); setMe(null); }} />;
}

/* ---------- Đăng nhập Admin ---------- */
function Login({ onDone, wrongRole, onLogout }: { onDone: () => Promise<void>; wrongRole: boolean; onLogout: () => Promise<void> }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return setError('Nhập email và mật khẩu.');
    setBusy(true);
    setError('');
    try {
      const res = await api.login(email.trim(), password);
      if (res.user.role !== 'admin') {
        await api.logout();
        setError('Tài khoản này không có quyền quản trị.');
      } else await onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="login-wrap">
      <Card className="login-card">
        <form className="stack" onSubmit={submit} noValidate>
          <div className="side-brand"><b>MASM</b><span>Admin</span></div>
          <h1 className="login-title">Đăng nhập quản trị</h1>
          {wrongRole && <p className="field-error" role="alert">Tài khoản đang đăng nhập không có quyền quản trị.</p>}
          <Input label="Email" type="email" autoComplete="username" value={email} onChange={(e: { target: { value: string } }) => setEmail(e.target.value)} />
          <Input label="Mật khẩu" type="password" autoComplete="current-password" value={password} onChange={(e: { target: { value: string } }) => setPassword(e.target.value)} />
          <ErrorLine message={error} />
          <Button type="submit" size="lg" block loading={busy}>Đăng nhập</Button>
          {wrongRole && <Button variant="quiet" block onClick={() => void onLogout()}>Đăng xuất tài khoản hiện tại</Button>}
        </form>
      </Card>
    </div>
  );
}

/* ---------- Khung quản trị ---------- */
function Shell({ me, theme, setTheme, onLogout }: { me: Me; theme: 'light' | 'dark'; setTheme: (t: 'light' | 'dark') => void; onLogout: () => void }) {
  const [section, setSection] = useState<Section>('overview');
  const [menu, setMenu] = useState(false);
  const [query, setQuery] = useState('');
  const [note, setNote] = useState<Note | null>(null);

  useEffect(() => {
    setSection(fromHash());
    const on = () => setSection(fromHash());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 4000);
    return () => clearTimeout(t);
  }, [note]);

  const users = useLoad(async () => unwrap(await api.GET('/admin/users')).items ?? [], []);
  const reports = useLoad(async () => unwrap(await api.GET('/admin/reports')).items ?? [], [section]);
  const dir = useMemo(() => {
    const list = users.data ?? [];
    return { users: list, name: (id?: string) => list.find((u) => u.id === id)?.name ?? id ?? '', reload: users.reload };
  }, [users.data, users.reload]);
  const openReports = (reports.data ?? []).filter((r) => r.status !== 'done').length;

  const go = (s: Section) => { location.hash = `#/${s}`; setSection(s); setMenu(false); setQuery(''); };

  return (
    <NotifyContext.Provider value={setNote}>
      <DirectoryContext.Provider value={dir}>
        <div className="adm">
          <a href="#main" className="skip-link">Bỏ qua điều hướng</a>
          {menu && <div className="scrim" onClick={() => setMenu(false)} aria-hidden="true" />}
          <aside className={'side' + (menu ? ' open' : '')} aria-label="Điều hướng quản trị">
            <div className="side-brand"><b>MASM</b><span>Admin</span></div>
            <nav className="side-nav">
              {NAV.map(([k, label, icon]) => (
                <button key={k} type="button" className="nav-item" aria-current={section === k ? 'page' : undefined} onClick={() => go(k)}>
                  <Icon name={icon} size={18} />
                  <span className="grow">{label}</span>
                  {k === 'rep' && openReports ? <span className="nav-count">{openReports}</span> : null}
                </button>
              ))}
            </nav>
            <div className="side-foot">Đồ án CMU-SE 403</div>
          </aside>

          <div className="main-col">
            <header className="top">
              <IconButton className="menu-btn" icon="menu" label="Mở menu" onClick={() => setMenu(true)} />
              <div className="top-search">
                <Input icon="search" placeholder="Tìm theo tên, tiêu đề, mã…" aria-label="Tìm kiếm" value={query} onChange={(e: { target: { value: string } }) => setQuery(e.target.value)} />
              </div>
              <div className="top-right">
                <IconButton icon={theme === 'dark' ? 'sun' : 'moon'} label={theme === 'dark' ? 'Chế độ sáng' : 'Chế độ tối'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} />
                <div className="me"><i>{me.name.trim()[0]?.toUpperCase()}</i><span>{me.name}</span></div>
                <IconButton icon="log-out" label="Đăng xuất" onClick={onLogout} />
              </div>
            </header>

            <main id="main" className="content">
              <h1>{TITLES[section]}</h1>
              {section === 'overview' && <Overview go={go} />}
              {section === 'acc' && <Accounts query={query} />}
              {section === 'listings' && <Listings query={query} />}
              {section === 'rep' && <Reports query={query} />}
              {section === 'orders' && <Orders query={query} />}
              {section === 'reviews' && <Reviews />}
              {section === 'cats' && <Categories />}
              {section === 'ai' && <AiPanel />}
              {section === 'audit' && <Audit />}
            </main>
          </div>

          {note && (
            <div className="toast-slot" role="status">
              <Toast tone={note.tone} title={note.title} message={note.message} onClose={() => setNote(null)} />
            </div>
          )}
        </div>
      </DirectoryContext.Provider>
    </NotifyContext.Provider>
  );
}

/* ---------- Tổng quan hệ thống (UC.23) ---------- */
function Overview({ go }: { go: (s: Section) => void }) {
  const { name } = useDirectory();
  const stats = useLoad(async () => unwrap(await api.GET('/admin/stats')), []);
  const ai = useLoad(async () => unwrap(await api.GET('/admin/ai-stats')), []);
  const reports = useLoad(async () => unwrap(await api.GET('/admin/reports')).items ?? [], []);
  const logs = useLoad(async () => unwrap(await api.GET('/admin/audit-logs', { params: { query: { limit: 6 } } })).items ?? [], []);
  const s = stats.data;
  const open = (reports.data ?? []).filter((r) => r.status !== 'done');

  return (
    <>
      <ErrorLine message={stats.error || reports.error} />
      <div className="kpis">
        <StatCard icon="users" label="Tài khoản" value={String(s?.users ?? 0)} />
        <StatCard icon="flag" label="Báo cáo chờ xử lý" value={String(s?.open_reports ?? 0)} deltaTone={s?.open_reports ? 'danger' : 'neutral'} delta={s?.open_reports ? 'cần xem' : undefined} />
        <StatCard icon="ban" label="Tin đã gỡ" value={String(s?.removed_listings ?? 0)} />
        <StatCard icon="receipt" label="Giá trị giao dịch (giả lập)" value={vnd(s?.revenue ?? 0)} />
      </div>
      <div className="kpis">
        <StatCard icon="sparkles" label="Lượt gợi ý AI" value={String(ai.data?.total ?? 0)} hint={`${ai.data?.ai_listings ?? 0} tin dùng AI`} />
        <StatCard icon="circle-check" label="AI thành công" value={ai.data?.success_rate !== undefined ? `${Math.round(ai.data.success_rate * 100)}%` : '—'} />
        <Card className="graf">
          <Icon name="activity" size={20} />
          <div className="grow">
            <div className="cell-main">Giám sát hệ thống</div>
            <div className="cell-sub">Độ trễ, lỗi, hàng đợi AI, tài nguyên (Grafana, Prometheus)</div>
          </div>
          {GRAFANA_URL ? (
            <Button size="sm" variant="secondary" icon="external-link" as="a" href={GRAFANA_URL} target="_blank" rel="noreferrer">
              Mở Grafana
            </Button>
          ) : (
            <span className="cell-sub">Chưa cấu hình NEXT_PUBLIC_GRAFANA_URL</span>
          )}
        </Card>
      </div>
      <div className="two">
        <div className="stack">
          <div className="bar"><b style={{ color: 'var(--text-strong)' }}>Báo cáo chờ xử lý</b><Button size="sm" variant="quiet" onClick={() => go('rep')}>Xem tất cả</Button></div>
          <Wrap>
            <DataTable caption="Báo cáo chờ xử lý" rows={open.slice(0, 5)} empty="Không có báo cáo nào đang chờ." columns={[
              { key: 'target', header: 'Đối tượng', render: (r: Schemas['Report']) => <span className="cell-main">{r.target_title || r.target_id}</span> },
              { key: 'reason', header: 'Lý do' },
            ]} />
          </Wrap>
        </div>
        <div className="stack">
          <div className="bar"><b style={{ color: 'var(--text-strong)' }}>Hoạt động quản trị gần đây</b><Button size="sm" variant="quiet" onClick={() => go('audit')}>Xem tất cả</Button></div>
          <Wrap>
            <DataTable caption="Hoạt động gần đây" rowKey="id" rows={logs.data ?? []} empty="Chưa có hoạt động nào." columns={[
              { key: 'action', header: 'Hành động', render: (r: Schemas['AuditLog']) => <div><div className="cell-main">{AUDIT_LABEL[r.action ?? ''] ?? r.action}</div><div className="cell-sub">{name(r.actor_id)} · {dateTime(r.created_at)}</div></div> },
            ]} />
          </Wrap>
        </div>
      </div>
    </>
  );
}
