'use client';
import { useMemo, useState } from 'react';
import type { Schemas } from '@api/index';
import { api, errorMessage, unwrap } from '@/lib/client';
import { REPORT_ACTION, REPORT_STATUS, dateTime, norm } from '@/lib/format';
import { Badge, Button, DataTable, Dialog, Input, Radio, Tabs } from './ds';
import { ErrorLine, Wrap, useDirectory, useLoad, useNotify } from './ui';

type Report = Schemas['Report'];

const STATUS_TABS = [
  { value: 'open', label: 'Chưa xử lý' },
  { value: 'done', label: 'Đã xử lý' },
  { value: 'all', label: 'Tất cả' },
];
const TYPE_TABS = [
  { value: 'all', label: 'Mọi loại' },
  { value: 'listing', label: 'Tin đăng' },
  { value: 'user', label: 'Tài khoản' },
];

/** Hàng đợi báo cáo (UC.22): lọc theo trạng thái và loại; xử lý bằng bỏ qua, cảnh cáo, gỡ tin hoặc khóa người dùng. */
export function Reports({ query }: { query: string }) {
  const notify = useNotify();
  const { name, reload: reloadUsers } = useDirectory();
  const [status, setStatus] = useState('open');
  const [type, setType] = useState('all');
  const [open, setOpen] = useState<Report | null>(null);
  const [act, setAct] = useState('ignore');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const { data, error, loading, reload } = useLoad(async () => unwrap(await api.GET('/admin/reports')).items ?? [], []);

  const rows = useMemo(
    () =>
      (data ?? []).filter(
        (r) =>
          (status === 'all' || (status === 'done' ? r.status === 'done' : r.status !== 'done')) &&
          (type === 'all' || r.target_type === type) &&
          (!query || norm((r.id ?? '') + ' ' + (r.target_title ?? '') + ' ' + (r.reason ?? '')).includes(norm(query))),
      ),
    [data, status, type, query],
  );

  const options: [string, string, string][] = [
    ['ignore', 'Bỏ qua', 'Báo cáo không hợp lệ'],
    ['warn', 'Cảnh cáo', 'Ghi nhận vi phạm, chưa gỡ tin'],
    ...(open?.target_type === 'listing' ? ([['remove', 'Gỡ tin đăng', 'Ẩn tin và thông báo cho người bán']] as [string, string, string][]) : []),
    ['lock', 'Khóa tài khoản', open?.target_type === 'listing' ? 'Khóa người bán của tin (vi phạm nghiêm trọng hoặc tái phạm)' : 'Vi phạm nghiêm trọng hoặc tái phạm'],
  ];

  const resolve = async () => {
    if (!open) return;
    setBusy(true);
    setErr('');
    try {
      unwrap(await api.POST('/admin/reports/{id}/resolve', { params: { path: { id: open.id! } }, body: { action: act as 'ignore', note: note.trim() || undefined } }));
      notify({ tone: 'success', title: `Đã xử lý ${open.id}`, message: REPORT_ACTION[act] });
      setOpen(null);
      setNote('');
      await Promise.all([reload(), reloadUsers()]);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack">
      <div className="bar">
        <Tabs variant="pill" label="Lọc theo trạng thái" items={STATUS_TABS} value={status} onChange={setStatus} />
        <Tabs variant="pill" label="Lọc theo loại" items={TYPE_TABS} value={type} onChange={setType} />
        <span>{loading ? 'Đang tải…' : `${rows.length} báo cáo`}</span>
      </div>
      <ErrorLine message={error} />
      <Wrap>
        <DataTable
          caption="Báo cáo vi phạm"
          rows={rows}
          empty="Không có báo cáo phù hợp."
          columns={[
            { key: 'id', header: 'Mã', render: (r: Report) => <span style={{ font: 'var(--type-mono)', fontSize: 12 }}>{r.id}</span> },
            { key: 'target', header: 'Đối tượng', render: (r: Report) => <div><div className="cell-main">{r.target_title || r.target_id}</div><div className="cell-sub">{r.target_type === 'listing' ? 'Tin đăng' : 'Tài khoản'}</div></div> },
            { key: 'reason', header: 'Lý do' },
            { key: 'reporter', header: 'Người báo cáo', render: (r: Report) => <div><div>{name(r.reporter_id)}</div><div className="cell-sub">{dateTime(r.created_at)}</div></div> },
            { key: 'count', header: 'Số báo cáo', align: 'right', render: (r: Report) => <span className="masm-num" style={{ fontWeight: (r.count ?? 0) > 2 ? 700 : 400, color: (r.count ?? 0) > 2 ? 'var(--danger-text)' : 'inherit' }}>{r.count}</span> },
            { key: 'status', header: 'Trạng thái', render: (r: Report) => <Badge size="sm" tone={(REPORT_STATUS[r.status ?? 'new'] ?? ['', 'neutral'])[1]}>{(REPORT_STATUS[r.status ?? 'new'] ?? [r.status])[0]}</Badge> },
            {
              key: 'a',
              header: '',
              align: 'right',
              render: (r: Report) =>
                r.status === 'done' ? (
                  <span className="cell-sub">{REPORT_ACTION[r.action ?? ''] ?? 'Đã đóng'}</span>
                ) : (
                  <Button size="sm" onClick={() => { setOpen(r); setAct('ignore'); setErr(''); }}>
                    Xử lý
                  </Button>
                ),
            },
          ]}
        />
      </Wrap>
      <Dialog
        open={!!open}
        onClose={() => setOpen(null)}
        title={open ? `Xử lý báo cáo ${open.id}` : ''}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(null)}>
              Hủy
            </Button>
            <Button variant={act === 'ignore' ? 'primary' : 'danger'} onClick={resolve} loading={busy}>
              Xác nhận xử lý
            </Button>
          </>
        }
      >
        {open && (
          <div className="stack">
            <div>
              <b style={{ color: 'var(--text-strong)' }}>{open.target_title || open.target_id}</b> — {open.reason} ({open.count} báo cáo)
            </div>
            <div role="radiogroup" aria-label="Hình thức xử lý" className="stack">
              {options.map(([v, l, d]) => (
                <Radio key={v} name="act" value={v} label={l} description={d} checked={act === v} onChange={() => setAct(v)} />
              ))}
            </div>
            <Input label="Ghi chú nội bộ" multiline rows={2} placeholder="Lý do quyết định (chỉ quản trị viên thấy)" value={note} onChange={(e: { target: { value: string } }) => setNote(e.target.value)} />
            <ErrorLine message={err} />
          </div>
        )}
      </Dialog>
    </div>
  );
}
