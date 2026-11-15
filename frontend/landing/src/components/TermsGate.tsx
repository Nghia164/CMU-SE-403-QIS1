'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, errorMessage, unwrap } from '@/lib/client';
import { Button, Checkbox, Dialog } from './ds';
import { useAuth } from './Providers';

/** Hiện khi phiên bản Điều khoản đổi: người dùng phải đồng ý lại mới dùng tiếp (UC.29). Ô đồng ý không tick sẵn. */
export function TermsGate() {
  const { setUser, signOut } = useAuth();
  const [version, setVersion] = useState('');
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.GET('/legal/versions').then((r) => setVersion(r.data?.terms_version ?? ''));
  }, []);

  const accept = async () => {
    setBusy(true);
    setErr('');
    try {
      const u = unwrap(await api.POST('/me/terms-consent', { body: { terms_version: version } }));
      setUser({ ...u, terms_outdated: false });
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      title="Điều khoản đã được cập nhật"
      footer={
        <>
          <Button variant="quiet" onClick={() => void signOut()}>
            Đăng xuất
          </Button>
          <Button onClick={accept} disabled={!ok || !version} loading={busy}>
            Đồng ý và tiếp tục
          </Button>
        </>
      }
    >
      <div className="stack stack--sm">
        <p>
          Chúng tôi đã cập nhật{' '}
          <Link href="/terms" target="_blank">
            Điều khoản sử dụng
          </Link>{' '}
          và{' '}
          <Link href="/privacy" target="_blank">
            Chính sách quyền riêng tư
          </Link>
          . Bạn cần đồng ý phiên bản mới để tiếp tục sử dụng các chức năng cần đăng nhập.
        </p>
        <Checkbox label="Tôi đã đọc và đồng ý với Điều khoản sử dụng và Chính sách quyền riêng tư" checked={ok} onChange={(e) => setOk(e.target.checked)} />
        {err && (
          <p className="field-error" role="alert">
            {err}
          </p>
        )}
      </div>
    </Dialog>
  );
}
