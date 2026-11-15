'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { api, errorMessage } from '@/lib/client';
import { Button, Card, Checkbox, Input, Select } from './ds';
import { useAuth } from './Providers';

type Mode = 'login' | 'register';

/** Chỉ cho quay lại đường dẫn nội bộ, tránh chuyển hướng ra trang ngoài. */
export const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/');

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const params = useSearchParams();
  const { signIn, signUp } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('buyer');
  const [agree, setAgree] = useState(false); // không tick sẵn (Nghị định 356/2025 Điều 6)
  const [age, setAge] = useState(false); // xác nhận từ đủ 16 tuổi, không tick sẵn
  const [termsVersion, setTermsVersion] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const isRegister = mode === 'register';
  const next = safeNext(params.get('next'));

  useEffect(() => {
    if (isRegister) api.GET('/legal/versions').then((r) => setTermsVersion(r.data?.terms_version ?? ''));
  }, [isRegister]);

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    const e: Record<string, string> = {};
    if (isRegister && !name.trim()) e.name = 'Nhập tên hiển thị của bạn';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = 'Email chưa đúng định dạng, ví dụ ban@email.com';
    if (password.length < 8) e.password = 'Mật khẩu cần ít nhất 8 ký tự';
    if (isRegister && !agree) e.agree = 'Bạn cần đồng ý Điều khoản và Chính sách quyền riêng tư để tạo tài khoản';
    if (isRegister && !age) e.age = 'Bạn cần xác nhận mình từ đủ 16 tuổi để tạo tài khoản';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      if (isRegister) {
        // Phiên bản điều khoản tải bất đồng bộ lúc mở trang: bấm gửi trước khi tải xong thì lấy lại, không gửi chuỗi rỗng (lỗi terms_required oan).
        const tv = termsVersion || ((await api.GET('/legal/versions')).data?.terms_version ?? '');
        await signUp({ name: name.trim(), email: email.trim(), password, role, termsVersion: tv });
      }
      else await signIn(email.trim(), password);
      router.push(next);
    } catch (err) {
      setErrors({ form: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container container--auth stack">
      <h1 className="page-title">{isRegister ? 'Tạo tài khoản' : 'Đăng nhập'}</h1>
      {params.get('expired') && !isRegister && (
        <p className="notice" role="status">
          Phiên đăng nhập đã hết hạn. Bạn vui lòng đăng nhập lại.
        </p>
      )}
      <Card>
        <form className="stack stack--sm" onSubmit={submit} noValidate>
          {isRegister && <Input label="Tên hiển thị" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} autoComplete="name" />}
          <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} autoComplete="email" />
          <Input
            label="Mật khẩu"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
            hint={isRegister ? 'Ít nhất 8 ký tự.' : undefined}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
          />
          {isRegister && (
            <Select
              label="Bạn muốn"
              options={[
                { value: 'buyer', label: 'Mua đồ cũ' },
                { value: 'seller', label: 'Bán đồ cũ' },
              ]}
              value={role}
              onChange={(e) => setRole(e.target.value)}
            />
          )}
          {isRegister && (
            <div className="stack stack--xs">
              <Checkbox
                label={
                  <>
                    Tôi đã đọc và đồng ý với{' '}
                    <Link href="/terms" target="_blank">
                      Điều khoản sử dụng
                    </Link>{' '}
                    và{' '}
                    <Link href="/privacy" target="_blank">
                      Chính sách quyền riêng tư
                    </Link>
                  </>
                }
                checked={agree}
                onChange={(e) => setAgree(e.target.checked)}
              />
              {errors.agree && (
                <p className="field-error" role="alert">
                  {errors.agree}
                </p>
              )}
              <Checkbox label="Tôi xác nhận mình từ đủ 16 tuổi" checked={age} onChange={(e) => setAge(e.target.checked)} />
              {errors.age && (
                <p className="field-error" role="alert">
                  {errors.age}
                </p>
              )}
            </div>
          )}
          {errors.form && (
            <p className="field-error" role="alert">
              {errors.form}
            </p>
          )}
          {!isRegister && (
            <p className="small">
              <Link href="/quen-mat-khau">Quên mật khẩu?</Link>
            </p>
          )}
          <Button type="submit" size="lg" block disabled={busy}>
            {busy ? 'Đang xử lý…' : isRegister ? 'Tạo tài khoản' : 'Đăng nhập'}
          </Button>
        </form>
      </Card>
      <p className="muted small center">
        {isRegister ? (
          <>
            Đã có tài khoản? <Link href="/login">Đăng nhập</Link>
          </>
        ) : (
          <>
            Chưa có tài khoản? <Link href="/register">Tạo tài khoản</Link>
          </>
        )}
      </p>
    </div>
  );
}
