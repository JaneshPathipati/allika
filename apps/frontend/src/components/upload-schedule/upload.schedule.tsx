'use client';

import React, { FC, useCallback } from 'react';
import Link from 'next/link';
import dayjs from 'dayjs';
import { useRouter } from 'next/navigation';
import { useT } from '@gitroom/react/translation/get.transation.service.client';

// Opens Upload & Schedule; a date (a calendar slot) becomes its post time
export const useOpenUploadSchedule = () => {
  const router = useRouter();
  return useCallback(
    (date?: dayjs.Dayjs) => {
      router.push(
        date
          ? `/upload?date=${encodeURIComponent(date.utc().format())}`
          : '/upload'
      );
    },
    [router]
  );
};

export const UploadScheduleButton: FC = () => {
  const t = useT();
  return (
    <Link
      href="/upload"
      className="text-white flex-1 pt-[12px] pb-[14px] ps-[16px] pe-[20px] group-[.sidebar]:p-0 min-h-[44px] max-h-[44px] rounded-md bg-btnPrimary flex justify-center items-center gap-[8px] outline-none"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />
      </svg>
      <span className="group-[.sidebar]:hidden">
        {t('upload_and_schedule', 'Upload & Schedule')}
      </span>
    </Link>
  );
};
