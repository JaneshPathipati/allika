'use client';

import React, { FC } from 'react';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { PlatformIcon } from '@gitroom/frontend/components/ui/platform.icon.component';
import {
  Brief,
  Draft,
  Media,
} from '@gitroom/frontend/components/upload-schedule/upload.types';
import {
  hashtagLine,
  hashtagsInComment,
  isVideo,
  postText,
} from '@gitroom/frontend/components/upload-schedule/upload.helpers';
import { Channel } from '@gitroom/frontend/components/upload-schedule/step.brief';

// Step 3: each channel's post with its media and text
export const StepPreview: FC<{
  media: Media | null;
  brief: Brief;
  drafts: Draft[];
  channels: Channel[];
  onBack: () => void;
  onSchedule: () => void;
  scheduling: boolean;
}> = ({ media, brief, drafts, channels, onBack, onSchedule, scheduling }) => {
  const t = useT();
  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="grid grid-cols-3 tablet:grid-cols-2 mobile:grid-cols-1 gap-[16px] p-[20px] overflow-auto flex-1 content-start">
        {drafts.map((draft) => {
          const channel = channels.find((p) => p.id === draft.integrationId);
          return (
            <article
              key={draft.id}
              className="bg-newBgLineColor rounded-[12px] p-[14px] flex flex-col gap-[10px] text-[13px]"
            >
              <div className="flex items-center gap-[8px]">
                <PlatformIcon identifier={draft.provider} size={22} />
                <b className="truncate">{channel?.name}</b>
              </div>
              {media &&
                (isVideo(media) ? (
                  <video
                    src={media.path}
                    poster={media.thumbnail}
                    muted
                    controls
                    className="w-full max-h-[260px] rounded-[8px] bg-black object-contain"
                  />
                ) : (
                  <img
                    src={media.path}
                    alt=""
                    className="w-full max-h-[260px] rounded-[8px] object-contain bg-black"
                  />
                ))}
              {draft.title && <b>{draft.title}</b>}
              <p className="whitespace-pre-wrap leading-[1.5]">
                {postText(draft, brief.hashtagsInComment)}
              </p>
              {hashtagsInComment(draft, brief.hashtagsInComment) && (
                <p className="text-textItemBlur border-t border-newTableBorder pt-[8px]">
                  {t('first_comment', 'First comment')}: {hashtagLine(draft)}
                </p>
              )}
            </article>
          );
        })}
      </div>
      <div className="flex gap-[12px] items-center border-t border-newTableBorder px-[20px] py-[14px] sticky bottom-0 bg-newBgColorInner z-[1]">
        <button
          onClick={onBack}
          className="h-[44px] px-[18px] rounded-[8px] bg-btnSimple text-btnText font-[600]"
        >
          ← {t('edit_text', 'Edit text')}
        </button>
        <div className="flex-1" />
        <button
          onClick={onSchedule}
          disabled={scheduling}
          className="h-[44px] px-[22px] rounded-[8px] bg-btnPrimary text-white font-[600] disabled:opacity-60"
        >
          {scheduling
            ? t('scheduling', 'Scheduling…')
            : t('add_to_calendar', 'Add to calendar')}
        </button>
      </div>
    </div>
  );
};
