'use client';
import { useState } from 'react';
import type { AIJob, Listing } from '@api/index';
import { api, unwrap } from '@/lib/client';
import { LISTING_STATUS, dateTime, norm, vnd } from '@/lib/format';
import { AiBadge, Badge, Button, Dialog, DataTable, Icon, Input, Tabs } from './ds';
import { ErrorLine, ReasonDialog, Wrap, useLoad, useNotify } from './ui';

const FILTERS = [
  { value: 'all', label: 'Tất cả' },
  { value: 'active', label: 'Đang bán' },
  { value: 'removed', label: 'Đã gỡ' },
  { value: 'hidden', label: 'Người bán ẩn' },
  { value: 'sold', label: 'Đã bán' },
];

/**
 * Quản lý tin (UC.21). Admin KHÔNG duyệt trước: tin hiển thị ngay khi người bán đăng, Admin chỉ gỡ sau
 * (kèm lý do) hoặc khôi phục. Xem được bản AI gợi ý để đối chiếu với bản người bán đã đăng.
 */
export function Listings({ query }: { query: string }) {
  const notify = useNotify();
  const [filter, setFilter] = useState('all');
  const [local, setLocal] = useState('');
  const [take, setTake] = useState<Listing | null>(null);
  const [view, setView] = useState<Listing | null>(null);
  const q = (query || local).trim();
  const { data, error, loading, reload } = useLoad(
    async () => unwrap(await api.GET('/admin/listings', { params: { query: { q: q || undefined, status: filter } } })).items ?? [],
    [q, filter],
  );
  const rows = (data ?? []).filter((l) => !q || norm(l.title + ' ' + l.seller_name).includes(norm(q)));

  const takedown = async (reason: string) => {
    if (!take) return;
    unwrap(await api.POST('/admin/listings/{id}/takedown', { params: { path: { id: take.id } }, body: { reason } }));
    notify({ tone: 'success', title: 'Đã gỡ tin', message: 'Người bán nhận thông báo kèm lý do.' });
    setTake(null);
    await reload();
  };
  const restore = async (l: Listing) => {
    unwrap(await api.POST('/admin/listings/{id}/restore', { params: { path: { id: l.id } } }));
    notify({ tone: 'success', title: 'Đã khôi phục tin', message: l.title });
    await reload();
  };

  return (
    <div className="stack">
      <div className="bar">
        <Tabs variant="pill" label="Lọc theo trạng thái" items={FILTERS} value={filter} onChange={setFilter} />
        <div className="top-search">
          <Input icon="search" placeholder="Tìm theo tiêu đề hoặc người bán" aria-label="Tìm tin" value={local} onChange={(e: { target: { value: string } }) => setLocal(e.target.value)} />
        </div>
        <span>{loading ? 'Đang tải…' : `${rows.length} tin`} · Tin hiển thị ngay khi đăng, Admin chỉ gỡ sau khi có vi phạm.</span>
      </div>
      <ErrorLine message={error} />
      <Wrap>
        <DataTable
          caption="Danh sách tin đăng"
          rows={rows}
          empty="Không có tin phù hợp."
          columns={[
            {
              key: 'title',
              header: 'Tin đăng',
              render: (r: Listing) => (
                <div className="thumb-cell">
                  <div className="masm-thumb" style={{ width: 44, flex: 'none' }}>
                    <Icon name={r.icon || 'package'} size={20} />
                  </div>
                  <div>
                    <div className="cell-main">{r.title}</div>
                    <div className="cell-sub">{r.seller_name} · {dateTime(r.created_at)}</div>
                  </div>
                </div>
              ),
            },
            { key: 'price', header: 'Giá', align: 'right', render: (r: Listing) => <span className="masm-num" style={{ fontWeight: 600 }}>{vnd(r.price)}</span> },
            {
              key: 'status',
              header: 'Trạng thái',
              render: (r: Listing) => (
                <div className="cell-row" style={{ justifyContent: 'flex-start' }}>
                  <Badge size="sm" tone={(LISTING_STATUS[r.status] ?? ['', 'neutral'])[1]}>{(LISTING_STATUS[r.status] ?? [r.status])[0]}</Badge>
                  {r.ai_generated && <AiBadge size="sm">AI</AiBadge>}
                </div>
              ),
            },
            {
              key: 'a',
              header: '',
              align: 'right',
              render: (r: Listing) => (
                <div className="cell-row">
                  <Button size="sm" variant="secondary" onClick={() => setView(r)}>
                    Xem
                  </Button>
                  {r.status === 'removed' ? (
                    <Button size="sm" variant="secondary" icon="undo-2" onClick={() => void restore(r)}>
                      Khôi phục
                    </Button>
                  ) : (
                    r.status === 'active' || r.status === 'hidden' ? (
                      <Button size="sm" variant="danger" icon="ban" onClick={() => setTake(r)}>
                        Gỡ
                      </Button>
                    ) : null
                  )}
                </div>
              ),
            },
          ]}
        />
      </Wrap>
      <ReasonDialog
        open={!!take}
        title="Gỡ tin vi phạm?"
        intro={take && <>Tin <b>{take.title}</b> sẽ ngừng hiển thị. Người bán nhận thông báo kèm lý do và bạn khôi phục được sau này.</>}
        confirmLabel="Gỡ tin"
        onClose={() => setTake(null)}
        onConfirm={takedown}
      />
      {view && <ListingDetail listing={view} onClose={() => setView(null)} />}
    </div>
  );
}

/** Bản người bán đã đăng đặt cạnh bản AI gợi ý (AI chỉ đề xuất; người bán có thể đã sửa). */
function ListingDetail({ listing: l, onClose }: { listing: Listing; onClose: () => void }) {
  const { data, error } = useLoad(async () => unwrap(await api.GET('/admin/listings/{id}/ai', { params: { path: { id: l.id } } })), [l.id]);
  const jobs = (data?.ai_jobs ?? []) as AIJob[];
  const pub = data?.published ?? l;
  const ai = jobs.find((j) => j.result)?.result;
  const edited = (a?: string, b?: string) => (a && b && a !== b ? 'Người bán đã sửa' : a && b ? 'Giữ nguyên gợi ý' : '');

  return (
    <Dialog open onClose={onClose} title="Chi tiết tin" width={760} footer={<Button onClick={onClose}>Đóng</Button>}>
      <div className="stack">
        <ErrorLine message={error} />
        <div className="two">
          <div className="stack">
            <b>Bản người bán đăng</b>
            <div className="cell-main">{pub.title}</div>
            <div>{vnd(pub.price)} · {pub.condition} · {pub.location || 'Chưa ghi khu vực'}</div>
            <p style={{ margin: 0 }}>{pub.description || 'Không có mô tả.'}</p>
            {!!pub.hashtags?.length && <div className="cell-sub">{pub.hashtags.join(' ')}</div>}
          </div>
          <div className="stack">
            <b>Bản AI gợi ý {ai && <AiBadge size="sm">AI</AiBadge>}</b>
            {!l.ai_generated || !ai ? (
              <p className="cell-sub" style={{ margin: 0 }}>{l.ai_generated ? 'Không còn dữ liệu gợi ý của tin này.' : 'Tin này người bán tự nhập, không dùng AI.'}</p>
            ) : (
              <>
                <div className="cell-main">{ai.titles?.[0]} <span className="cell-sub">· {edited(ai.titles?.[0], pub.title)}</span></div>
                <div>Giá nhanh {vnd(ai.price_quick ?? 0)} · tối ưu {vnd(ai.price_optimal ?? 0)} · tin cậy {ai.confidence ?? 0}% <span className="cell-sub">· giá đăng {pub.price === ai.price_optimal ? 'đúng gợi ý' : pub.price === ai.price_quick ? 'theo giá nhanh' : 'do người bán tự đặt'}</span></div>
                <p style={{ margin: 0 }}>{ai.descriptions?.[0]} <span className="cell-sub">· {edited(ai.descriptions?.[0], pub.description)}</span></p>
                {ai.warnings?.map((w) => <div key={w} className="cell-sub">{w}</div>)}
              </>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  );
}
