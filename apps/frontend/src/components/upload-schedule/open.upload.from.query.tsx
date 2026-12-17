'use client';

import { FC, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCalendar } from '@gitroom/frontend/components/launches/calendar.context';
import { useOpenUploadSchedule } from '@gitroom/frontend/components/upload-schedule/upload.schedule';

// The sidebar's "Upload & Schedule" opens the calendar with ?upload=1: open
// the flow once the channels are loaded and drop the parameter
export const OpenUploadFromQuery: FC = () => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { integrations } = useCalendar();
  const openUploadSchedule = useOpenUploadSchedule();
  const opened = useRef(false);

  useEffect(() => {
    if (searchParams.get('upload') !== '1') {
      // ready for the next click on the sidebar
      opened.current = false;
      return;
    }
    if (opened.current || !integrations.length) {
      return;
    }
    opened.current = true;
    router.replace('/launches');
    openUploadSchedule();
  }, [searchParams, integrations, openUploadSchedule]);

  return null;
};
