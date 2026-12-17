export const dynamic = 'force-dynamic';
import { Metadata } from 'next';
import { ApprovalsComponent } from '@gitroom/frontend/components/approvals/approvals.component';
import { isGeneralServerSide } from '@gitroom/helpers/utils/is.general.server.side';
export const metadata: Metadata = {
  title: 'Allika Approvals',
  description: '',
};
export default async function Index() {
  return <ApprovalsComponent />;
}
