export const dynamic = 'force-dynamic';
import { Metadata } from 'next';
import { InboxPage } from '@gitroom/frontend/components/inbox/inbox.page';

export const metadata: Metadata = {
  title: 'Allika Inbox',
  description: '',
};

export default async function Index() {
  return <InboxPage />;
}
