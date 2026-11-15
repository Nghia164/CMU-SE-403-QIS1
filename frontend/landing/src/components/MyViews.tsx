'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import type { Listing, Schemas } from '@api/index';
import { api, errorMessage, unwrap } from '@/lib/client';
import { dateTime, vnd } from '@/lib/format';
import { AiBadge, Badge, Button, Card, Dialog, Icon, Input, Price } from './ds';
import { RequireAuth } from './RequireAuth';

const STATUS: Record<string, [string, 'success' | 'neutral' | 'info' | 'danger']> = {
  active: ['Đang bán', 'success'],
  sold: ['Đã bán', 'info'],
  hidden: ['Đã ẩn', 'neutral'],
  removed: ['Đã gỡ', 'danger'],
  draft: ['Nháp', 'neutral'],
};

/** Tin của tôi (UC.11): xem mọi trạng thái, sửa, ẩn/hiện, gỡ, xem lịch sử. */
export function MyListings() {
  return (
    <RequireAuth role="seller">
      <MyListingsInner />
    </RequireAuth>
  );
}

function MyListingsInner() {
  const [items, setItems] = useState<Listing[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [edit, setEdit] = useState<Listing | null>(null);
  const [history, setHistory] = useState<{ id: string; rows: { action?: string; detail?: string; at?: string }[] } | null>(null);

  const load = useCallback(async () => {
    try {
      setItems(unwrap(await api.GET('/me/listings')).items ?? []);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const act = async (id: string, fn: () => Promise<unknown>) => {
    setBusy(id);
    setError('');
    try {
      await fn();
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="container container--narrow stack">
      <div className="row row--wrap">
        <h1 className="page-title">Tin của tôi</h1>
        <Button size="sm" icon="camera" as={Link} href="/sell">
          Đăng tin mới
        </Button>
      </div>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {items === null && !error ? (
        <p className="muted">Đang tải…</p>
      ) : items && items.length === 0 ? (
        <div className="empty stack stack--sm">
          <p className="muted">Bạn chưa đăng tin nào.</p>
        </div>
      ) : (
        <ul className="plain-list stack stack--sm">
          {(items ?? []).map((l) => {
            const [label, tone] = STATUS[l.status] ?? [l.status, 'neutral' as const];
            return (
              <li key={l.id}>
                <Card className="stack stack--sm">
                  <div className="order-row">
                    <div className="masm-thumb summary-thumb">
                      <Icon name={l.icon || 'package'} size={24} />
                    </div>
                    <div className="order-main">
                      <Link href={`/listing/${l.id}`} className="order-link">
                        {l.title}
                      </Link>
                      <div className="row row--wrap">
                        <Badge tone={tone} size="sm">
                          {label}
                        </Badge>
                        {l.ai_generated && <AiBadge size="sm">Soạn với AI</AiBadge>}
                      </div>
                    </div>
                    <Price value={l.price} size="sm" />
                  </div>
                  <div className="row row--wrap">
                    {(l.status === 'active' || l.status === 'hidden') && (
                      <Button size="sm" variant="secondary" icon="pencil" onClick={() => setEdit(l)}>
                        Sửa
                      </Button>
                    )}
                    {l.status === 'active' && (
                      <Button size="sm" variant="secondary" icon="eye-off" loading={busy === l.id} onClick={() => void act(l.id, async () => unwrap(await api.POST('/listings/{id}/hide', { params: { path: { id: l.id } } })))}>
                        Ẩn
                      </Button>
                    )}
                    {l.status === 'hidden' && (
                      <Button size="sm" variant="secondary" icon="eye" loading={busy === l.id} onClick={() => void act(l.id, async () => unwrap(await api.POST('/listings/{id}/unhide', { params: { path: { id: l.id } } })))}>
                        Hiện lại
                      </Button>
                    )}
                    {(l.status === 'active' || l.status === 'hidden') && (
                      <Button
                        size="sm"
                        variant="danger"
                        icon="trash-2"
                        loading={busy === l.id}
                        onClick={() => {
                          if (window.confirm('Bạn gỡ tin này? Tin sẽ không còn hiển thị.')) void act(l.id, async () => unwrap(await api.DELETE('/listings/{id}', { params: { path: { id: l.id } } })));
                        }}
                      >
                        Gỡ
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="quiet"
                      icon="history"
                      onClick={async () => {
                        const r = await api.GET('/listings/{id}/history', { params: { path: { id: l.id } } });
                        setHistory({ id: l.id, rows: r.data?.items ?? [] });
                      }}
                    >
                      Lịch sử
                    </Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      {edit && (
        <EditDialog
          listing={edit}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null);
            void load();
          }}
        />
      )}
      <Dialog open={!!history} onClose={() => setHistory(null)} title="Lịch sử của tin" footer={<Button onClick={() => setHistory(null)}>Đóng</Button>}>
        {history && history.rows.length === 0 ? (
          <p className="muted">Chưa có thay đổi nào.</p>
        ) : (
          <ul className="plain-list stack stack--xs">
            {history?.rows.map((h, i) => (
              <li key={i} className="small">
                <strong>{h.action}</strong> {h.detail} <span className="muted">· {dateTime(h.at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Dialog>
    </div>
  );
}

function EditDialog({ listing: l, onClose, onSaved }: { listing: Listing; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(l.title);
  const [desc, setDesc] = useState(l.description ?? '');
  const [price, setPrice] = useState(String(l.price));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    setErr('');
    try {
      unwrap(await api.PATCH('/listings/{id}', { params: { path: { id: l.id } }, body: { title: title.trim(), description: desc.trim(), price: Number(price.replace(/\D/g, '')) } }));
      onSaved();
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title="Sửa tin"
      footer={
        <>
          <Button variant="quiet" onClick={onClose}>
            Hủy
          </Button>
          <Button onClick={save} loading={busy}>
            Lưu
          </Button>
        </>
      }
    >
      <div className="stack stack--sm">
        <Input label="Tiêu đề" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Input label="Giá bán" suffix="₫" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} hint={vnd(Number(price.replace(/\D/g, '')) || 0)} />
        <Input label="Mô tả" multiline rows={4} value={desc} onChange={(e) => setDesc(e.target.value)} />
        {err && (
          <p className="field-error" role="alert">
            {err}
          </p>
        )}
      </div>
    </Dialog>
  );
}

/** Lịch sử gợi ý AI (UC.13): với mỗi tin, gợi ý AI đã dùng và bản người bán đã đăng. */
export function AiHistory() {
  return (
    <RequireAuth role="seller">
      <AiHistoryInner />
    </RequireAuth>
  );
}

type Suggest = { job_id?: string; created_at?: string; result?: Schemas['AIResult'] };

function AiHistoryInner() {
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [open, setOpen] = useState('');
  const [data, setData] = useState<{ items: Suggest[]; published?: Listing } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .GET('/me/listings')
      .then((r) => setListings((unwrap(r).items ?? []).filter((l) => l.ai_generated)))
      .catch((e) => setError(errorMessage(e)));
  }, []);

  const show = async (id: string) => {
    setOpen(id);
    setData(null);
    try {
      const r = unwrap(await api.GET('/listings/{id}/suggestions', { params: { path: { id } } }));
      setData({ items: (r.items ?? []) as Suggest[], published: r.published });
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <div className="container container--narrow stack">
      <h1 className="page-title">Lịch sử gợi ý AI</h1>
      <p className="muted small">AI chỉ đề xuất. Bạn so sánh gợi ý với bản mình đã đăng.</p>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {listings === null && !error ? (
        <p className="muted">Đang tải…</p>
      ) : listings && listings.length === 0 ? (
        <p className="muted empty">Bạn chưa có tin nào soạn với AI.</p>
      ) : (
        <ul className="plain-list stack stack--sm">
          {(listings ?? []).map((l) => (
            <li key={l.id}>
              <Card className="stack stack--sm">
                <div className="row row--wrap">
                  <Link href={`/listing/${l.id}`} className="order-link">
                    {l.title}
                  </Link>
                  <Button size="sm" variant="quiet" onClick={() => void show(l.id)}>
                    {open === l.id ? 'Làm mới' : 'Xem gợi ý'}
                  </Button>
                </div>
                {open === l.id && data && (
                  <div className="stack stack--sm">
                    {data.items.length === 0 && <p className="muted small">Không còn bản gợi ý nào được lưu cho tin này.</p>}
                    {data.items.map((s, i) => (
                      <div key={s.job_id ?? i} className="ai-box stack stack--xs">
                        <div className="row row--wrap">
                          <AiBadge size="sm">Gợi ý AI</AiBadge>
                          <span className="muted small">{dateTime(s.created_at)}</span>
                        </div>
                        <div className="small">Giá gợi ý: nhanh {vnd(s.result?.price_quick ?? 0)} · tối ưu {vnd(s.result?.price_optimal ?? 0)}</div>
                        <div className="small">Tiêu đề gợi ý: {s.result?.titles?.[0] ?? '—'}</div>
                      </div>
                    ))}
                    {data.published && (
                      <div className="stack stack--xs">
                        <strong className="small">Bản bạn đã đăng</strong>
                        <div className="small">
                          {data.published.title} · {vnd(data.published.price)}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
