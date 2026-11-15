'use client';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { api, errorMessage, unwrap } from '@/lib/client';
import { isPhone } from '@/lib/format';
import { Badge, Button, Card, Dialog, Input } from './ds';
import { RequireAuth } from './RequireAuth';
import { useAuth } from './Providers';

const ROLE = { buyer: 'Người mua', seller: 'Người bán', admin: 'Quản trị viên' } as const;

export function ProfileView() {
  return (
    <RequireAuth>
      <ProfileInner />
    </RequireAuth>
  );
}

function ProfileInner() {
  const { user, setUser, signOut } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [bio, setBio] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setPhone(user.phone ?? '');
    setAddress(user.address ?? '');
    setBio(user.bio ?? '');
  }, [user]);

  const save = async (ev: FormEvent) => {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = 'Tên cần ít nhất 2 ký tự';
    if (phone && !isPhone(phone)) e.phone = 'Số điện thoại chưa đúng định dạng, ví dụ 0912 345 678';
    setErrors(e);
    setSaved(false);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const u = unwrap(await api.PATCH('/me', { body: { name: name.trim(), phone: phone.replace(/\s/g, ''), address: address.trim(), bio: bio.trim() } }));
      setUser({ ...u, terms_outdated: false });
      setSaved(true);
    } catch (err) {
      setErrors({ form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container container--narrow stack">
      <div className="row row--wrap">
        <h1 className="page-title">Tài khoản của tôi</h1>
        {user && <Badge>{ROLE[user.role]}</Badge>}
      </div>
      <nav className="chips" aria-label="Khu vực của tôi">
        {user?.role === 'seller' && (
          <>
            <Button size="sm" variant="secondary" icon="list" as={Link} href="/my/listings">
              Tin của tôi
            </Button>
            <Button size="sm" variant="secondary" icon="truck" as={Link} href="/my/orders">
              Đơn bán
            </Button>
            <Button size="sm" variant="secondary" icon="sparkles" as={Link} href="/my/ai-history">
              Lịch sử gợi ý AI
            </Button>
          </>
        )}
        <Button size="sm" variant="secondary" icon="package" as={Link} href="/orders">
          Đơn mua
        </Button>
        {user && (
          <Button size="sm" variant="secondary" icon="user" as={Link} href={`/seller/${user.id}`}>
            Trang công khai
          </Button>
        )}
      </nav>
      <Card>
        <form className="stack stack--sm" onSubmit={save} noValidate>
          <p className="muted small">Email: {user?.email} (không đổi được)</p>
          <Input label="Tên hiển thị" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} autoComplete="name" />
          <Input label="Số điện thoại" value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} inputMode="tel" autoComplete="tel" hint="Dùng để điền sẵn khi thanh toán. Không hiện công khai." />
          <Input label="Địa chỉ" value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" hint="Không hiện công khai." />
          <Input label="Giới thiệu" multiline rows={3} value={bio} onChange={(e) => setBio(e.target.value)} hint="Hiện trên trang người bán, tối đa 300 ký tự." />
          {errors.form && (
            <p className="field-error" role="alert">
              {errors.form}
            </p>
          )}
          {saved && (
            <p className="muted small" role="status">
              Đã lưu thay đổi.
            </p>
          )}
          <Button type="submit" loading={busy} className="self-start">
            Lưu thay đổi
          </Button>
        </form>
      </Card>
      <ChangePassword />
      <PrivacyCard />
      <Button variant="quiet" icon="log-out" className="self-start" onClick={() => void signOut()}>
        Đăng xuất
      </Button>
    </div>
  );
}

/** Quyền của chủ thể dữ liệu: tải bản sao dữ liệu, xóa tài khoản (docs/PRIVACY-POLICY.md mục 8). */
function PrivacyCard() {
  const { signOut, user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState('');
  const [delBusy, setDelBusy] = useState(false);
  const [delErr, setDelErr] = useState('');

  const download = async () => {
    setBusy(true);
    setErr('');
    try {
      const data = unwrap(await api.GET('/me/export'));
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `masm-du-lieu-${user?.id ?? 'cua-toi'}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!pw) {
      setDelErr('Nhập mật khẩu để xác nhận');
      return;
    }
    setDelBusy(true);
    setDelErr('');
    try {
      unwrap(await api.DELETE('/me', { body: { password: pw } }));
      setOpen(false);
      await signOut();
    } catch (e) {
      setDelErr(errorMessage(e));
    } finally {
      setDelBusy(false);
    }
  };

  return (
    <Card>
      <div className="stack stack--sm">
        <h2 className="card-title">Dữ liệu và quyền riêng tư</h2>
        <p className="muted small">
          Bạn có thể tải bản sao dữ liệu của mình hoặc xóa tài khoản. Xem thêm{' '}
          <Link href="/privacy">Chính sách quyền riêng tư</Link>.
        </p>
        {err && (
          <p className="field-error" role="alert">
            {err}
          </p>
        )}
        <div className="actions">
          <Button variant="secondary" icon="download" loading={busy} onClick={() => void download()}>
            Tải dữ liệu của tôi
          </Button>
          <Button variant="danger" icon="trash-2" onClick={() => { setPw(''); setDelErr(''); setOpen(true); }}>
            Xóa tài khoản
          </Button>
        </div>
      </div>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Xóa tài khoản"
        footer={
          <>
            <Button variant="quiet" onClick={() => setOpen(false)}>
              Hủy
            </Button>
            <Button variant="danger" loading={delBusy} onClick={() => void remove()}>
              Xóa vĩnh viễn
            </Button>
          </>
        }
      >
        <div className="stack stack--sm">
          <p>
            Hồ sơ, giỏ hàng, yêu thích, thông báo và các phiên đăng nhập của bạn sẽ bị xóa. Tin đang bán bị gỡ, tên của bạn trên đơn hàng, đánh giá và tin nhắn
            được ẩn danh. Việc này không thể hoàn tác. Nếu còn đơn đã thanh toán hoặc đang giao, bạn cần hoàn tất đơn đó trước.
          </p>
          <Input label="Mật khẩu hiện tại" type="password" value={pw} onChange={(e) => setPw(e.target.value)} error={delErr} autoComplete="current-password" />
        </div>
      </Dialog>
    </Card>
  );
}

function ChangePassword() {
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (!cur) e.cur = 'Nhập mật khẩu hiện tại';
    if (next.length < 8) e.next = 'Mật khẩu mới cần ít nhất 8 ký tự';
    setErrors(e);
    setDone(false);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      unwrap(await api.POST('/auth/change-password', { body: { old_password: cur, new_password: next } }));
      setCur('');
      setNext('');
      setDone(true);
    } catch (err) {
      setErrors({ form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <form className="stack stack--sm" onSubmit={submit} noValidate>
        <h2 className="card-title">Đổi mật khẩu</h2>
        <Input label="Mật khẩu hiện tại" type="password" value={cur} onChange={(e) => setCur(e.target.value)} error={errors.cur} autoComplete="current-password" />
        <Input label="Mật khẩu mới" type="password" value={next} onChange={(e) => setNext(e.target.value)} error={errors.next} autoComplete="new-password" hint="Ít nhất 8 ký tự." />
        {errors.form && (
          <p className="field-error" role="alert">
            {errors.form}
          </p>
        )}
        {done && (
          <p className="muted small" role="status">
            Đã đổi mật khẩu. Các phiên đăng nhập cũ trên thiết bị khác sẽ phải đăng nhập lại.
          </p>
        )}
        <Button type="submit" variant="secondary" loading={busy} className="self-start">
          Đổi mật khẩu
        </Button>
      </form>
    </Card>
  );
}
