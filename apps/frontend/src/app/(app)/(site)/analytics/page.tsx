export const dynamic = 'force-dynamic';
import { redirect } from 'next/navigation';

// Per-channel analytics now live in Insights → Channels
export default async function Index() {
  redirect('/insights?tab=channels');
}
