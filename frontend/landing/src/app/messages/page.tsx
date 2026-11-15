import type { Metadata } from 'next';
import { ConversationList } from '@/components/MessageViews';

export const metadata: Metadata = { title: 'Tin nhắn' };

export default function MessagesPage() {
  return <ConversationList />;
}
