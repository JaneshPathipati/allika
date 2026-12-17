export const dynamic = 'force-dynamic';
import { Metadata } from 'next';
import { InsightsPage } from '@gitroom/frontend/components/insights/insights.page';

export const metadata: Metadata = {
  title: 'Allika Insights',
  description: '',
};

export default async function Index() {
  return <InsightsPage />;
}
