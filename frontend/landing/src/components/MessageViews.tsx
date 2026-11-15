'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { Conversation, Message, Schemas } from '@api/index';
import { api, errorMessage, unwrap } from '@/lib/client';
import { streamNotices } from '@/lib/notifications';
import { timeAgo } from '@/lib/format';
import { Badge, Button, Card, Input } from './ds';
import { RequireAuth } from './RequireAuth';
import { useAuth } from './Providers';

type ConversationView = Schemas['ConversationView'];

export function ConversationList() {
  return (
    <RequireAuth>
      <ListInner />
    </RequireAuth>
  );
}

function ListInner() {
  const [items, setItems] = useState<ConversationView[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api
      .GET('/conversations')
      .then((r) => setItems(unwrap(r).items ?? []))
      .catch((e) => setError(errorMessage(e)));
  }, []);
  useEffect(() => {
    load();
    // Có tin nhắn mới thì tải lại danh sách (số chưa đọc)
    return streamNotices((n) => n.kind === 'message' && load());
  }, [load]);

  return (
    <div className="container container--narrow stack">
      <h1 className="page-title">Tin nhắn</h1>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {items === null && !error ? (
        <p className="muted">Đang tải…</p>
      ) : items && items.length === 0 ? (
        <p className="muted empty">Bạn chưa có cuộc trò chuyện nào. Mở một tin đăng và bấm “Nhắn tin” để bắt đầu.</p>
      ) : (
        <ul className="plain-list stack stack--sm">
          {(items ?? []).map((c) => (
            <li key={c.id}>
              <Card interactive className="order-row">
                <div className="order-main">
                  <Link href={`/messages/${c.id}`} className="order-link">
                    {c.listing_title || 'Cuộc trò chuyện'}
                  </Link>
                  <div className="muted small">{c.last_message || 'Chưa có tin nhắn'}</div>
                </div>
                <span className="muted small">{timeAgo(c.updated_at)}</span>
                {!!c.unread && <Badge tone="primary" size="sm">{c.unread} mới</Badge>}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Chat({ id }: { id: string }) {
  return (
    <RequireAuth>
      <ChatInner id={id} />
    </RequireAuth>
  );
}

function ChatInner({ id }: { id: string }) {
  const { user } = useAuth();
  const [conv, setConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      const r = unwrap(await api.GET('/conversations/{id}/messages', { params: { path: { id } } }));
      setConv(r.conversation ?? null);
      setMessages(r.items ?? []);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [id]);

  useEffect(() => {
    void load();
    // Tin nhắn mới của cuộc này đến qua luồng SSE thông báo
    return streamNotices((n) => n.kind === 'message' && n.link.endsWith(id) && void load());
  }, [load, id]);
  useEffect(() => {
    bottom.current?.scrollIntoView?.({ block: 'end' });
  }, [messages.length]);

  const send = async (ev: FormEvent) => {
    ev.preventDefault();
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    setError('');
    try {
      const m = unwrap(await api.POST('/conversations/{id}/messages', { params: { path: { id } }, body: { body } }));
      setMessages((cur) => [...cur, m]);
      setText('');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container container--narrow stack">
      <div className="row row--wrap">
        <Button variant="quiet" size="sm" icon="chevron-left" as={Link} href="/messages">
          Tất cả tin nhắn
        </Button>
        {conv && (
          <Link href={`/listing/${conv.listing_id}`} className="order-link">
            {conv.listing_title}
          </Link>
        )}
      </div>
      <Card className="chat-box" role="log" aria-label="Nội dung cuộc trò chuyện" aria-live="polite">
        {messages.length === 0 && <p className="muted small">Chưa có tin nhắn. Hãy gửi lời chào.</p>}
        {messages.map((m) => (
          <div key={m.id} className={'chat-msg' + (m.sender_id === user?.id ? ' chat-msg--me' : '')}>
            <span>{m.body}</span>
            <span className="muted small">{timeAgo(m.created_at)}</span>
          </div>
        ))}
        <div ref={bottom} />
      </Card>
      <form className="row" onSubmit={send}>
        <div className="grow">
          <Input aria-label="Nhập tin nhắn" placeholder="Nhập tin nhắn…" value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        <Button type="submit" icon="send" loading={busy} disabled={!text.trim()}>
          Gửi
        </Button>
      </form>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
