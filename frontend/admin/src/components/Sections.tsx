'use client';
import { useState } from 'react';
import type { Order, Review, Schemas } from '@api/index';
import { api, downloadFile, errorMessage, unwrap } from '@/lib/client';
import { AUDIT_LABEL, ORDER_STATUS, dateTime, norm, vnd } from '@/lib/format';
import { Badge, Button, DataTable, Dialog, Icon, Input, StatCard } from './ds';
import { ErrorLine, Wrap, useDirectory, useLoad, useNotify } from './ui';

/* ---------- Đơn hàng ---------- */
export function Orders({ query }: { query: string }) {
  const { name } = useDirectory();
  const { data, error, loading } = useLoad(async () => unwrap(await api.GET('/admin/orders')).items ?? [], []);
  const rows = (data ?? []).filter(
    (o) => !query || norm((o.id ?? '') + ' ' + (o.listing_title ?? '') + ' ' + name(o.buyer_id) + ' ' + name(o.seller_id)).includes(norm(query)),
  );
  return (
    <div className="stack">
      <ErrorLine message={error} />
      <Wrap>
        <DataTable
          caption="Đơn hàng"
          rows={rows}
          empty={loading ? 'Đang tải…' : 'Không có đơn hàng phù hợp.'}
          columns={[
            { key: 'id', header: 'Mã đơn', render: (r: Order) => <span style={{ font: 'var(--type-mono)', fontSize: 12 }}>{r.id}</span> },
            { key: 'item', header: 'Sản phẩm', render: (r: Order) => <div><div className="cell-main">{r.listing_title}</div><div className="cell-sub">{name(r.seller_id)} → {name(r.buyer_id)}</div></div> },
            { key: 'method', header: 'Thanh toán', render: () => 'Giả lập' },
            { key: 'amount', header: 'Số tiền', align: 'right', render: (r: Order) => <span className="masm-num" style={{ fontWeight: 600 }}>{vnd(r.amount)}</span> },
            { key: 'created_at', header: 'Thời gian', render: (r: Order) => dateTime(r.created_at) },
            { key: 'status', header: 'Trạng thái', render: (r: Order) => <Badge size="sm" tone={(ORDER_STATUS[r.status] ?? ['', 'neutral'])[1]}>{(ORDER_STATUS[r.status] ?? [r.status])[0]}</Badge> },
          ]}
        />
      </Wrap>
    </div>
  );
}

/* ---------- Đánh giá (E7) ---------- */
export function Reviews() {
  const { name } = useDirectory();
  const notify = useNotify();
  const { data, error, loading, reload } = useLoad(async () => unwrap(await api.GET('/admin/reviews', { params: { query: {} } })).items ?? [], []);
  const flip = async (r: Review) => {
    try {
      const p = { params: { path: { id: r.id! } } };
      unwrap(r.hidden ? await api.POST('/admin/reviews/{id}/unhide', p) : await api.POST('/admin/reviews/{id}/hide', p));
      notify({ tone: 'success', title: r.hidden ? 'Đã hiện lại đánh giá' : 'Đã ẩn đánh giá' });
      await reload();
    } catch (e) {
      notify({ tone: 'danger', title: 'Không thực hiện được', message: errorMessage(e) });
    }
  };
  return (
    <div className="stack">
      <p className="cell-sub">Đánh giá bị ẩn không hiện công khai và không tính vào điểm trung bình của người bán.</p>
      <ErrorLine message={error} />
      <Wrap>
        <DataTable
          caption="Đánh giá"
          rows={data ?? []}
          empty={loading ? 'Đang tải…' : 'Chưa có đánh giá nào.'}
          columns={[
            { key: 'buyer_name', header: 'Người mua', render: (r: Review) => <div><div className="cell-main">{r.buyer_name}</div><div className="cell-sub">{dateTime(r.created_at)}</div></div> },
            { key: 'seller', header: 'Người bán', render: (r: Review) => name(r.seller_id) },
            { key: 'rating', header: 'Điểm', align: 'right', render: (r: Review) => `${r.rating}/5` },
            { key: 'comment', header: 'Nhận xét', render: (r: Review) => r.comment || <span className="cell-sub">Không có nhận xét</span> },
            { key: 'hidden', header: 'Trạng thái', render: (r: Review) => <Badge size="sm" tone={r.hidden ? 'neutral' : 'success'}>{r.hidden ? 'Đã ẩn' : 'Hiển thị'}</Badge> },
            { key: 'a', header: '', align: 'right', render: (r: Review) => <Button size="sm" variant="secondary" icon={r.hidden ? 'eye' : 'eye-off'} onClick={() => void flip(r)}>{r.hidden ? 'Hiện lại' : 'Ẩn'}</Button> },
          ]}
        />
      </Wrap>
    </div>
  );
}

/* ---------- Danh mục (E7) ---------- */
type Category = Schemas['Category'];

export function Categories() {
  const notify = useNotify();
  const { data, error, reload } = useLoad(async () => unwrap(await api.GET('/categories')) ?? [], []);
  const [edit, setEdit] = useState<{ cat?: Category; value: string; label: string; icon: string } | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!edit) return;
    setBusy(true);
    setErr('');
    try {
      if (edit.cat) unwrap(await api.PUT('/admin/categories/{value}', { params: { path: { value: edit.cat.value } }, body: { label: edit.label, icon: edit.icon } }));
      else unwrap(await api.POST('/admin/categories', { body: { value: edit.value, label: edit.label, icon: edit.icon || 'package' } }));
      notify({ tone: 'success', title: edit.cat ? 'Đã lưu danh mục' : 'Đã thêm danh mục', message: edit.label });
      setEdit(null);
      await reload();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const remove = async (c: Category) => {
    if (!window.confirm(`Xóa danh mục “${c.label}”?`)) return;
    try {
      unwrap(await api.DELETE('/admin/categories/{value}', { params: { path: { value: c.value } } }));
      notify({ tone: 'success', title: 'Đã xóa danh mục', message: c.label });
      await reload();
    } catch (e) {
      notify({ tone: 'danger', title: 'Không xóa được', message: errorMessage(e) });
    }
  };

  return (
    <div className="stack">
      <div className="bar">
        <Button icon="plus" onClick={() => { setEdit({ value: '', label: '', icon: 'package' }); setErr(''); }}>
          Thêm danh mục
        </Button>
        <span>Danh mục còn tin đang dùng thì không xóa được; “Khác” là danh mục mặc định.</span>
      </div>
      <ErrorLine message={error} />
      <Wrap>
        <DataTable
          caption="Danh mục"
          rows={data ?? []}
          rowKey="value"
          empty="Chưa có danh mục."
          columns={[
            { key: 'icon', header: '', width: 48, render: (r: Category) => <Icon name={r.icon} size={20} /> },
            { key: 'label', header: 'Tên', render: (r: Category) => <span className="cell-main">{r.label}</span> },
            { key: 'value', header: 'Mã', render: (r: Category) => <span style={{ font: 'var(--type-mono)', fontSize: 12 }}>{r.value}</span> },
            {
              key: 'a',
              header: '',
              align: 'right',
              render: (r: Category) => (
                <div className="cell-row">
                  <Button size="sm" variant="secondary" icon="pencil" onClick={() => { setEdit({ cat: r, value: r.value, label: r.label, icon: r.icon }); setErr(''); }}>
                    Sửa
                  </Button>
                  {r.value !== 'khac' && (
                    <Button size="sm" variant="danger" icon="trash-2" onClick={() => void remove(r)}>
                      Xóa
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      </Wrap>
      <Dialog
        open={!!edit}
        onClose={() => setEdit(null)}
        title={edit?.cat ? 'Sửa danh mục' : 'Thêm danh mục'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEdit(null)}>
              Hủy
            </Button>
            <Button onClick={save} loading={busy}>
              Lưu
            </Button>
          </>
        }
      >
        {edit && (
          <div className="stack">
            <Input label="Tên hiển thị" value={edit.label} onChange={(e: { target: { value: string } }) => setEdit({ ...edit, label: e.target.value })} />
            {!edit.cat && <Input label="Mã" hint="Chữ thường, số, gạch ngang. Ví dụ: do-choi. Không đổi được sau khi tạo." value={edit.value} onChange={(e: { target: { value: string } }) => setEdit({ ...edit, value: e.target.value })} />}
            <Input label="Biểu tượng (tên Lucide)" hint="Ví dụ: puzzle, bike, book-open." value={edit.icon} onChange={(e: { target: { value: string } }) => setEdit({ ...edit, icon: e.target.value })} />
            <ErrorLine message={err} />
          </div>
        )}
      </Dialog>
    </div>
  );
}

/* ---------- Nhật ký quản trị ---------- */
export function Audit() {
  const { name } = useDirectory();
  const { data, error, loading } = useLoad(async () => unwrap(await api.GET('/admin/audit-logs', { params: { query: { limit: 200 } } })).items ?? [], []);
  return (
    <div className="stack">
      <p className="cell-sub">Nhật ký chỉ ghi thêm: không sửa hoặc xóa được. Hiển thị 200 dòng mới nhất.</p>
      <ErrorLine message={error} />
      <Wrap>
        <DataTable
          caption="Nhật ký quản trị"
          rows={data ?? []}
          empty={loading ? 'Đang tải…' : 'Chưa có hoạt động nào.'}
          columns={[
            { key: 'created_at', header: 'Thời gian', render: (r: Schemas['AuditLog']) => dateTime(r.created_at) },
            { key: 'actor', header: 'Người thực hiện', render: (r: Schemas['AuditLog']) => name(r.actor_id) },
            { key: 'action', header: 'Hành động', render: (r: Schemas['AuditLog']) => AUDIT_LABEL[r.action ?? ''] ?? r.action },
            { key: 'target', header: 'Đối tượng', render: (r: Schemas['AuditLog']) => <span className="cell-sub">{r.target}</span> },
          ]}
        />
      </Wrap>
    </div>
  );
}

/* ---------- AI: chất lượng và hạn mức ---------- */
const pct = (x?: number) => (x === undefined || x === null ? '—' : `${(x * 100).toFixed(0)}%`);
// success_rate của /admin/ai/stats là phần trăm (0 đến 100), khác các tỷ lệ khác là phân số (0 đến 1).
const pctPoints = (x?: number) => (x === undefined || x === null ? '—' : `${x.toFixed(0)}%`);
const signed = (x?: number) => (x === undefined || x === null ? '—' : `${x > 0 ? '+' : ''}${(x * 100).toFixed(1)}%`);

export function AiPanel() {
  const notify = useNotify();
  const { users } = useDirectory();
  const sellers = users.filter((u) => u.role === 'seller');
  const [pickId, setPickId] = useState('');
  const [pickLimit, setPickLimit] = useState('');
  const stats = useLoad(async () => unwrap(await api.GET('/admin/ai-stats')), []);
  const quality = useLoad(async () => unwrap(await api.GET('/admin/ai-quality', { params: { query: {} } })) as Schemas['AIQuality'], []);
  const quota = useLoad(async () => unwrap(await api.GET('/admin/ai-quota')), []);
  const [defLimit, setDefLimit] = useState('');
  const [row, setRow] = useState<Schemas['AIQuotaRow'] | null>(null);
  const [rowLimit, setRowLimit] = useState('');
  const [err, setErr] = useState('');

  const s = stats.data;
  const q = quality.data;
  const setLimit = async (userId: string | undefined, raw: string) => {
    const n = Number(raw);
    if (!raw.trim() || !Number.isInteger(n) || n < 0) {
      setErr('Nhập số nguyên từ 0 trở lên.');
      return false;
    }
    setErr('');
    try {
      unwrap(await api.PUT('/admin/ai-quota', { body: { user_id: userId, limit: n } }));
      notify({ tone: 'success', title: userId ? 'Đã đặt hạn mức riêng' : 'Đã đổi hạn mức mặc định', message: `${n} lượt mỗi ngày` });
      await quota.reload();
      return true;
    } catch (e) {
      setErr(errorMessage(e));
      return false;
    }
  };
  const clear = async (userId: string) => {
    try {
      unwrap(await api.DELETE('/admin/ai-quota/{user_id}', { params: { path: { user_id: userId } } }));
      notify({ tone: 'success', title: 'Đã quay về hạn mức mặc định' });
      await quota.reload();
    } catch (e) {
      notify({ tone: 'danger', title: 'Không thực hiện được', message: errorMessage(e) });
    }
  };

  return (
    <div className="stack" style={{ gap: 24 }}>
      <section className="stack" aria-label="Thống kê gợi ý AI">
        <h2 className="sec-title">Thống kê gợi ý AI</h2>
        <ErrorLine message={stats.error} />
        <div className="kpis">
          <StatCard icon="sparkles" label="Lượt gợi ý" value={String(s?.total ?? 0)} hint={`${s?.ai_listings ?? 0} tin dùng AI`} />
          <StatCard icon="circle-check" label="Thành công" value={pctPoints(s?.success_rate)} hint={`${s?.succeeded ?? 0} thành công, ${s?.failed ?? 0} lỗi`} />
          <StatCard icon="gauge" label="Độ tin cậy trung bình" value={s?.avg_confidence !== undefined ? `${Math.round(s.avg_confidence)}%` : '—'} />
          <StatCard icon="tag" label="Tin có giá AI" value={String(q?.with_price ?? 0)} hint={`phủ ${pct(q?.price_coverage)}`} />
        </div>
      </section>

      <section className="stack" aria-label="Chất lượng giá AI">
        <div className="bar">
          <h2 className="sec-title">Chất lượng giá AI</h2>
          <Button size="sm" variant="secondary" icon="download" onClick={() => downloadFile('/admin/ai-quality?format=csv', 'ai-quality.csv').catch((e) => notify({ tone: 'danger', title: 'Không tải được', message: errorMessage(e) }))}>
            Xuất CSV từng ca
          </Button>
        </div>
        <ErrorLine message={quality.error} />
        <div className="kpis">
          <StatCard label="Người bán nhận giá AI (±5%)" value={pct(q?.adoption_within_5)} hint={`${q?.adoption?.n ?? 0} tin so sánh`} />
          <StatCard label="Sai số giá AI so với giá bán (trung vị)" value={pct(q?.accuracy?.mdape)} hint={`${q?.accuracy?.n ?? 0} đơn đã bán`} />
          <StatCard label="Trong ±20% giá bán" value={pct(q?.accuracy?.within_20)} />
          <StatCard label="Thiên lệch giá AI" value={signed(q?.accuracy?.bias)} hint="dương: AI đề xuất cao hơn giá bán" />
        </div>
        {q?.note && <p className="cell-sub">{q.note}</p>}
      </section>

      <section className="stack" aria-label="Hạn mức AI">
        <h2 className="sec-title">Hạn mức AI mỗi ngày</h2>
        <ErrorLine message={quota.error} />
        <div className="bar">
          <span>Mặc định hiện tại: <b>{quota.data?.default_limit ?? '—'}</b> lượt/người/ngày · Hôm nay đã dùng {quota.data?.used_today ?? 0} lượt</span>
          <div style={{ width: 160 }}>
            <Input aria-label="Hạn mức mặc định mới" placeholder="Hạn mức mới" inputMode="numeric" value={defLimit} onChange={(e: { target: { value: string } }) => setDefLimit(e.target.value)} />
          </div>
          <Button size="sm" onClick={async () => { if (await setLimit(undefined, defLimit)) setDefLimit(''); }}>
            Đổi mặc định
          </Button>
        </div>
        <div className="bar">
          <label className="sel-label">
            <span className="sr-only">Chọn người bán</span>
            <select className="sel" aria-label="Người bán cần đặt hạn mức" value={pickId} onChange={(e) => setPickId(e.target.value)}>
              <option value="">Chọn người bán…</option>
              {sellers.map((u) => (
                <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
              ))}
            </select>
          </label>
          <div style={{ width: 140 }}>
            <Input aria-label="Hạn mức riêng" placeholder="Số lượt/ngày" inputMode="numeric" value={pickLimit} onChange={(e: { target: { value: string } }) => setPickLimit(e.target.value)} />
          </div>
          <Button size="sm" variant="secondary" disabled={!pickId} onClick={async () => { if (await setLimit(pickId, pickLimit)) { setPickId(''); setPickLimit(''); } }}>
            Đặt hạn mức riêng
          </Button>
        </div>
        <ErrorLine message={err} />
        <Wrap>
          <DataTable
            caption="Mức dùng AI theo người dùng"
            rowKey="user_id"
            rows={quota.data?.items ?? []}
            empty="Hôm nay chưa ai dùng AI."
            columns={[
              { key: 'name', header: 'Người dùng', render: (r: Schemas['AIQuotaRow']) => <span className="cell-main">{r.name}</span> },
              { key: 'used', header: 'Đã dùng', align: 'right', render: (r: Schemas['AIQuotaRow']) => `${r.used}/${r.limit}` },
              { key: 'custom', header: 'Hạn mức', render: (r: Schemas['AIQuotaRow']) => (r.custom ? <Badge size="sm" tone="info">Riêng</Badge> : <span className="cell-sub">Mặc định</span>) },
              {
                key: 'a',
                header: '',
                align: 'right',
                render: (r: Schemas['AIQuotaRow']) => (
                  <div className="cell-row">
                    <Button size="sm" variant="secondary" onClick={() => { setRow(r); setRowLimit(String(r.limit)); setErr(''); }}>
                      Đặt hạn mức
                    </Button>
                    {r.custom && (
                      <Button size="sm" variant="quiet" onClick={() => void clear(r.user_id!)}>
                        Về mặc định
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </Wrap>
      </section>

      <Dialog
        open={!!row}
        onClose={() => setRow(null)}
        title={row ? `Hạn mức của ${row.name}` : ''}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRow(null)}>
              Hủy
            </Button>
            <Button onClick={async () => { if (row && (await setLimit(row.user_id, rowLimit))) setRow(null); }}>Lưu</Button>
          </>
        }
      >
        <Input label="Số lượt mỗi ngày" inputMode="numeric" value={rowLimit} onChange={(e: { target: { value: string } }) => setRowLimit(e.target.value)} error={err} />
      </Dialog>
    </div>
  );
}
