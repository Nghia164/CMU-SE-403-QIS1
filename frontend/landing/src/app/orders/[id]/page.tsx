import type { Metadata } from 'next';
import { Suspense } from 'react';
import { OrderDetail } from '@/components/OrderViews';

export const metadata: Metadata = { title: 'Chi tiết đơn hàng' };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={null}>
      <OrderDetail id={id} />
    </Suspense>
  );
}
