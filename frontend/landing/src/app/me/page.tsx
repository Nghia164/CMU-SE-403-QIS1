import type { Metadata } from 'next';
import { ProfileView } from '@/components/ProfileView';

export const metadata: Metadata = { title: 'Tài khoản của tôi' };

export default function MePage() {
  return <ProfileView />;
}
