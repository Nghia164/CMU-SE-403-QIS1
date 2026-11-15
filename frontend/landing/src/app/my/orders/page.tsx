import type { Metadata } from 'next';
import { Suspense } from 'react';
import { OrderList } from '@/components/OrderViews';

export const metadata: Metadata = { title: 'Đơn bán' };

export default function SellerOrdersPage() {
  return (
    <Suspense fallback={null}>
      <OrderList mode="sell" />
    </Suspense>
  );
}
