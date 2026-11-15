import type { Metadata } from 'next';
import { MyListings } from '@/components/MyViews';

export const metadata: Metadata = { title: 'Tin của tôi' };

export default function MyListingsPage() {
  return <MyListings />;
}
