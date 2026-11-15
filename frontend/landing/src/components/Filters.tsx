'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { fmtNum } from '@/lib/format';
import { Button, Input, Select } from './ds';

const SORTS = [
  { value: 'newest', label: 'Mới nhất' },
  { value: 'price_asc', label: 'Giá thấp đến cao' },
  { value: 'price_desc', label: 'Giá cao đến thấp' },
];
const CONDITIONS = [
  { value: '', label: 'Mọi tình trạng' },
  { value: 'Mới', label: 'Mới' },
  { value: 'Như mới', label: 'Như mới' },
  { value: 'Tốt', label: 'Tốt' },
  { value: 'Khá', label: 'Khá' },
  { value: 'Cũ', label: 'Cũ' },
];

const digits = (s: string) => s.replace(/\D/g, '');

/** Bộ lọc nhiều tiêu chí. Mọi lựa chọn nằm trên URL nên giữ nguyên khi chuyển trang và chia sẻ được. */
export function Filters() {
  const router = useRouter();
  const params = useSearchParams();
  const [min, setMin] = useState(params.get('min') ?? '');
  const [max, setMax] = useState(params.get('max') ?? '');
  const [err, setErr] = useState('');

  const push = (mutate: (p: URLSearchParams) => void) => {
    const next = new URLSearchParams(params.toString());
    mutate(next);
    next.delete('page'); // đổi bộ lọc thì về trang 1
    router.push('/' + (next.toString() ? `?${next}` : ''));
  };
  const setOrDelete = (p: URLSearchParams, k: string, v: string) => (v ? p.set(k, v) : p.delete(k));

  const applyPrice = (e: FormEvent) => {
    e.preventDefault();
    if (min && max && +min > +max) return setErr('Giá thấp nhất không được lớn hơn giá cao nhất.');
    setErr('');
    push((p) => {
      setOrDelete(p, 'min', min);
      setOrDelete(p, 'max', max);
    });
  };
  const active = ['condition', 'min', 'max', 'sort'].some((k) => params.get(k));

  return (
    <form className="filters" onSubmit={applyPrice} aria-label="Bộ lọc">
      <Select
        aria-label="Sắp xếp"
        options={SORTS}
        value={params.get('sort') ?? 'newest'}
        onChange={(e) => push((p) => setOrDelete(p, 'sort', e.target.value === 'newest' ? '' : e.target.value))}
      />
      <Select
        aria-label="Tình trạng"
        options={CONDITIONS}
        value={params.get('condition') ?? ''}
        onChange={(e) => push((p) => setOrDelete(p, 'condition', e.target.value))}
      />
      <Input aria-label="Giá từ" placeholder="Giá từ" suffix="₫" inputMode="numeric" value={fmtNum(+digits(min))} onChange={(e) => setMin(digits(e.target.value))} />
      <Input aria-label="Giá đến" placeholder="Giá đến" suffix="₫" inputMode="numeric" value={fmtNum(+digits(max))} onChange={(e) => setMax(digits(e.target.value))} />
      <Button type="submit" variant="secondary" size="sm">
        Lọc giá
      </Button>
      {active && (
        <Button
          type="button"
          variant="quiet"
          size="sm"
          onClick={() => {
            setMin('');
            setMax('');
            setErr('');
            push((p) => ['condition', 'min', 'max', 'sort'].forEach((k) => p.delete(k)));
          }}
        >
          Xóa bộ lọc
        </Button>
      )}
      {err && (
        <p className="field-error" role="alert">
          {err}
        </p>
      )}
    </form>
  );
}
