import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CheckoutView } from '@/components/CartViews';

export const metadata: Metadata = { title: 'Thanh toán' };

export default function CheckoutPage() {
  return (
    <Suspense fallback={null}>
      <CheckoutView />
    </Suspense>
  );
}
