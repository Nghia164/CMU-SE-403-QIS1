import type { Metadata } from 'next';
import { LegalDoc } from '@/components/LegalDoc';

export const metadata: Metadata = { title: 'Chính sách quyền riêng tư' };

export default function PrivacyPage() {
  return <LegalDoc file="privacy.md" />;
}
