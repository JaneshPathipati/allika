export const dynamic = 'force-dynamic';
import { Metadata } from 'next';
import { UploadSchedulePage } from '@gitroom/frontend/components/upload-schedule/upload.schedule.page';

export const metadata: Metadata = {
  title: 'Allika Upload & Schedule',
  description: '',
};

export default async function Index() {
  return <UploadSchedulePage />;
}
