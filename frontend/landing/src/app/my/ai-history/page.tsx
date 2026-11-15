import type { Metadata } from 'next';
import { AiHistory } from '@/components/MyViews';

export const metadata: Metadata = { title: 'Lịch sử gợi ý AI' };

export default function AiHistoryPage() {
  return <AiHistory />;
}
