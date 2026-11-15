'use client';
import { useMemo, useState } from 'react';
import type { User } from '@api/index';
import { api, errorMessage, unwrap } from '@/lib/client';
import { ROLE_LABEL, USER_STATUS, dateOnly, norm } from '@/lib/format';
import { Badge, Button, DataTable, Input, Tabs } from './ds';
import { ReasonDialog, Wrap, useDirectory, useNotify } from './ui';

const FILTERS = [
  { value: 'all', label: 'Tất cả' },
  { value: 'active', label: 'Hoạt động' },
  { value: 'locked', label: 'Đã khóa' },
  { value: 'deleted', label: 'Đã xóa' },
];

/** Quản lý tài khoản (UC.20): tìm, khóa kèm lý do, mở khóa. */
export function Accounts({ query }: { query: string }) {
  const { users, reload } = useDirectory();
  const notify = useNotify();
  const [filter, setFilter] = useState('all');
  const [local, setLocal] = useState('');
  const [target, setTarget] = useState<User | null>(null);
  const q = query || local;

  const rows = useMemo(
    () => users.filter((u) => (filter === 'all' || u.status === filter) && (!q || norm(u.name + ' ' + u.email).includes(norm(q)))),
    [users, filter, q],
  );

  const lock = async (reason: string) => {
    if (!target) return;
    unwrap(await api.POST('/admin/users/{id}/lock', { params: { path: { id: target.id } }, body: { reason } }));
    notify({ tone: 'success', title: 'Đã khóa tài khoản', message: target.name });
    setTarget(null);
    await reload();
  };
  const unlock = async (u: User) => {
    try {
      unwrap(await api.POST('/admin/users/{id}/unlock', { params: { path: { id: u.id } } }));
      notify({ tone: 'success', title: 'Đã mở khóa tài khoản', message: u.name });
      await reload();
    } catch (e) {
      notify({ tone: 'danger', title: 'Không mở khóa được', message: errorMessage(e) });
    }
  };

  return (
    <div className="stack">
      <div className="bar">
        <Tabs variant="pill" label="Lọc theo trạng thái" items={FILTERS} value={filter} onChange={setFilter} />
        <div className="top-search">
          <Input icon="search" placeholder="Tìm theo tên hoặc email" aria-label="Tìm tài khoản" value={local} onChange={(e: { target: { value: string } }) => setLocal(e.target.value)} />
        </div>
        <span>{rows.length} tài khoản</span>
      </div>
      <Wrap>
        <DataTable
          caption="Danh sách tài khoản"
          rows={rows}
          empty="Không tìm thấy tài khoản phù hợp."
          columns={[
            { key: 'name', header: 'Người dùng', render: (r: User) => <div><div className="cell-main">{r.name}</div><div className="cell-sub">{r.email}</div></div> },
            { key: 'role', header: 'Vai trò', render: (r: User) => ROLE_LABEL[r.role] ?? r.role },
            { key: 'created_at', header: 'Ngày tham gia', render: (r: User) => dateOnly(r.created_at) },
            { key: 'listing_count', header: 'Tin đăng', align: 'right', render: (r: User) => r.listing_count ?? 0 },
            { key: 'status', header: 'Trạng thái', render: (r: User) => <Badge size="sm" tone={(USER_STATUS[r.status] ?? ['', 'neutral'])[1]}>{(USER_STATUS[r.status] ?? [r.status])[0]}</Badge> },
            {
              key: 'a',
              header: '',
              align: 'right',
              render: (r: User) =>
                r.role === 'admin' ? (
                  <span className="cell-sub">Không khóa được</span>
                ) : r.status === 'deleted' ? (
                  <span className="cell-sub">Chủ tài khoản đã xóa</span>
                ) : (
                  <div className="cell-row">
                    {r.status === 'locked' ? (
                      <Button size="sm" variant="secondary" icon="lock-open" onClick={() => void unlock(r)}>
                        Mở khóa
                      </Button>
                    ) : (
                      <Button size="sm" variant="secondary" icon="lock" onClick={() => setTarget(r)}>
                        Khóa
                      </Button>
                    )}
                  </div>
                ),
            },
          ]}
        />
      </Wrap>
      <ReasonDialog
        open={!!target}
        title="Khóa tài khoản?"
        intro={target && <>Tài khoản <b>{target.name}</b> sẽ không đăng nhập, đăng tin hay mua hàng được cho đến khi mở khóa.</>}
        confirmLabel="Khóa tài khoản"
        onClose={() => setTarget(null)}
        onConfirm={lock}
      />
    </div>
  );
}
