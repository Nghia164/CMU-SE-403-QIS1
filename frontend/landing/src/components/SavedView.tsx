'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Listing } from '@api/index';
import { api, errorMessage, unwrap } from '@/lib/client';
import { Badge, Button } from './ds';
import { ListingGrid } from './ListingGrid';
import { RequireAuth } from './RequireAuth';
import { useSaved } from './Providers';

export function SavedView() {
  return (
    <RequireAuth>
      <SavedInner />
    </RequireAuth>
  );
}

function SavedInner() {
  const { saved } = useSaved();
  const [items, setItems] = useState<Listing[] | null>(null);
  const [error, setError] = useState('');

  // Tải lại khi bỏ lưu một tin (saved đổi)
  useEffect(() => {
    api
      .GET('/favorites')
      .then((r) => setItems(unwrap(r).items ?? []))
      .catch((e) => setError(errorMessage(e)));
  }, [saved.length]);

  const gone = (items ?? []).filter((l) => l.status !== 'active');
  return (
    <div className="container stack">
      <h1 className="page-title">Tin đã lưu</h1>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {items === null && !error ? (
        <p className="muted">Đang tải…</p>
      ) : items && items.length ? (
        <>
          {gone.length > 0 && (
            <p className="muted small">
              <Badge size="sm">Không còn khả dụng</Badge> {gone.length} tin đã bán hoặc bị gỡ. Bạn vẫn có thể xem hoặc bỏ lưu.
            </p>
          )}
          <ListingGrid items={items} />
        </>
      ) : (
        !error && (
          <div className="empty stack stack--sm">
            <p className="muted">Bạn chưa lưu tin nào. Bấm biểu tượng trái tim trên tin đăng để lưu lại xem sau.</p>
            <Button as={Link} href="/" variant="secondary" className="self-start">
              Xem tin mới
            </Button>
          </div>
        )
      )}
    </div>
  );
}
