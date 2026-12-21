export const dynamic = 'force-dynamic';
import { Metadata } from 'next';
import { ComparePage } from '@gitroom/frontend/components/compare/compare.page';

export const metadata: Metadata = {
  title: 'Allika Compare',
  description: '',
};

export default async function Index() {
  return <ComparePage />;
}
