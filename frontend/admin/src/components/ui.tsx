'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from '@api/index';
import { errorMessage } from '@/lib/client';
import { Button, Dialog, Input } from './ds';

/* ---------- Thông báo nổi ---------- */
export interface Note {
  tone: 'success' | 'danger' | 'info';
  title: string;
  message?: string;
}
export const NotifyContext = createContext<(n: Note) => void>(() => {});
export const useNotify = () => useContext(NotifyContext);

/* ---------- Danh bạ tài khoản (tên theo id) dùng chung các màn hình ---------- */
interface Directory {
  users: User[];
  name: (id?: string) => string;
  reload: () => Promise<void>;
}
export const DirectoryContext = createContext<Directory>({ users: [], name: (id) => id ?? '', reload: async () => {} });
export const useDirectory = () => useContext(DirectoryContext);

/* ---------- Tải dữ liệu ---------- */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(fn, deps);
  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await load());
      setError('');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [load]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, error, loading, reload, setData };
}

export function Wrap({ children }: { children: ReactNode }) {
  return <div className="table-wrap">{children}</div>;
}

export function ErrorLine({ message }: { message: string }) {
  return message ? (
    <p className="field-error" role="alert">
      {message}
    </p>
  ) : null;
}

/** Hộp thoại hỏi lý do (5 đến 300 ký tự) trước khi khóa tài khoản hoặc gỡ tin. */
export function ReasonDialog({
  open,
  title,
  intro,
  confirmLabel,
  onClose,
  onConfirm,
  optional,
  label = 'Lý do',
}: {
  open: boolean;
  title: string;
  intro?: ReactNode;
  confirmLabel: string;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
  optional?: boolean;
  label?: string;
}) {
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setReason('');
      setErr('');
    }
  }, [open]);
  const submit = async () => {
    const r = reason.trim();
    if (!optional && (r.length < 5 || r.length > 300)) return setErr('Lý do cần từ 5 đến 300 ký tự.');
    setBusy(true);
    setErr('');
    try {
      await onConfirm(r);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button variant="danger" onClick={submit} loading={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="stack">
        {intro && <div>{intro}</div>}
        <Input label={label} multiline rows={3} value={reason} onChange={(e: { target: { value: string } }) => setReason(e.target.value)} error={err} hint="Lý do được ghi vào nhật ký quản trị." />
      </div>
    </Dialog>
  );
}
