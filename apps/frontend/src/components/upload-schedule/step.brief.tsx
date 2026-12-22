'use client';

import React, { FC, ReactNode, useCallback, useMemo } from 'react';
import clsx from 'clsx';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { showMediaBox } from '@gitroom/frontend/components/media/media.component';
import { useMediaSettings } from '@gitroom/frontend/components/launches/helpers/media.settings.component';
import { PlatformIcon } from '@gitroom/frontend/components/ui/platform.icon.component';
import {
  Brief,
  ContentCard,
  Limits,
  Media,
  MediaInfo,
} from '@gitroom/frontend/components/upload-schedule/upload.types';
import {
  formatChecks,
  formatSeconds,
  formatSize,
  isVideo,
  shapeOf,
} from '@gitroom/frontend/components/upload-schedule/upload.helpers';

export type Channel = {
  id: string;
  name: string;
  picture?: string;
  identifier: string;
};

const TONES = [
  'Friendly',
  'Professional',
  'Funny',
  'Bold',
  'Use my brand voice',
];
const NICHES = [
  'Beauty & skincare',
  'Fashion',
  'Food & recipes',
  'Fitness & health',
  'Travel',
  'Tech & gadgets',
  'Education',
  'Finance',
  'Real estate',
  'Local business',
];
const LANGUAGES = ['English', 'Hindi', 'Hinglish'];

const inputClass =
  'w-full h-[40px] bg-newBgLineColor border border-newTableBorder rounded-[8px] px-[10px] text-[14px] outline-none focus:border-btnPrimary';

export const Field: FC<{ label: string; children: ReactNode }> = ({
  label,
  children,
}) => (
  <label className="flex flex-col gap-[6px]">
    <span className="text-[13px] font-[600]">{label}</span>
    {children}
  </label>
);

export const StepBrief: FC<{
  media: Media | null;
  setMedia: (media: Media | null) => void;
  info: MediaInfo;
  card: ContentCard | null;
  brief: Brief;
  setBrief: (brief: Brief) => void;
  channels: Channel[];
  selected: string[];
  toggleChannel: (id: string) => void;
  limits: Record<string, Limits>;
  loading: boolean;
  savingDraft: boolean;
  onGenerate: () => void;
  onSaveDraft: () => void;
}> = (props) => {
  const t = useT();
  const { media, setMedia, info, brief, setBrief, channels, selected, limits } =
    props;
  const mediaSettings = useMediaSettings();

  const pickMedia = useCallback(() => {
    showMediaBox((value: any) => setMedia(value));
  }, [setMedia]);

  const pickCover = useCallback(async () => {
    if (!media) {
      return;
    }
    const updated: any = await mediaSettings(media);
    if (updated) {
      setMedia({ ...media, ...updated });
    }
  }, [media, mediaSettings]);

  const commentPlatforms = useMemo(
    () =>
      channels
        .filter(
          (p) => selected.includes(p.id) && limits[p.id]?.hashtagsInFirstComment
        )
        .map((p) => limits[p.id].name.split(' (')[0]),
    [channels, selected, limits]
  );

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex gap-[32px] mobile:flex-col flex-1 p-[20px] overflow-auto">
        <div className="flex-1 flex flex-col gap-[16px] min-w-0">
          <h3 className="text-[16px] font-[600]">
            {t('your_ready_made_content', 'Your ready-made content')}
          </h3>
          <div className="border border-dashed border-newTableBorder rounded-[12px] p-[16px] min-h-[220px] flex items-center">
            {media ? (
              <div className="flex gap-[16px] items-center w-full">
                {isVideo(media) ? (
                  <video
                    src={media.path}
                    poster={media.thumbnail}
                    // the whole frame, portrait or landscape, not a crop
                    className="h-[220px] w-auto max-w-[260px] min-w-[124px] object-contain rounded-[10px] bg-black shrink-0"
                    preload="metadata"
                    playsInline
                    muted
                    controls
                  />
                ) : (
                  <img
                    src={media.path}
                    alt={media.alt || ''}
                    className="h-[220px] w-auto max-w-[260px] object-contain rounded-[10px] bg-black shrink-0"
                  />
                )}
                <div className="flex flex-col gap-[8px] text-start text-[13px] min-w-0">
                  <span className="font-[600] text-[15px] break-all">
                    {media.name || media.path.split('/').pop()}
                  </span>
                  <span className="text-textItemBlur">
                    {[
                      formatSeconds(info.seconds),
                      info.width && info.height
                        ? `${info.width}×${info.height}`
                        : '',
                      shapeOf(info) || '',
                      formatSize(media.fileSize),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  {isVideo(media) && <TranscriptStatus card={props.card} />}
                  <div className="flex gap-[8px] flex-wrap">
                    <button
                      onClick={pickMedia}
                      className="h-[32px] px-[12px] rounded-[8px] bg-btnSimple text-btnText text-[12px] font-[600]"
                    >
                      {t('replace', 'Replace')}
                    </button>
                    {isVideo(media) && (
                      <button
                        onClick={pickCover}
                        className="h-[32px] px-[12px] rounded-[8px] bg-btnSimple text-btnText text-[12px] font-[600]"
                      >
                        {t('pick_cover_frame', 'Pick cover frame')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <button
                onClick={pickMedia}
                className="w-full h-full min-h-[186px] rounded-[10px] text-textItemBlur text-[14px] hover:bg-boxHover"
              >
                {t(
                  'upload_or_pick_media',
                  'Upload a video, reel or image, or choose one you uploaded before'
                )}
              </button>
            )}
          </div>
          {media && (
            <FormatCheck
              media={media}
              info={info}
              channels={channels.filter((p) => selected.includes(p.id))}
              limits={limits}
            />
          )}
        </div>

        <div className="flex-[1.2] flex flex-col gap-[14px] min-w-0">
          <h3 className="text-[16px] font-[600]">
            {t('tell_the_ai_about_it', 'Tell the AI about it')}
          </h3>
          <Field
            label={t('what_is_this_post_about', 'What is this post about?')}
          >
            <textarea
              value={brief.brief}
              onChange={(e) => setBrief({ ...brief, brief: e.target.value })}
              rows={3}
              placeholder={t(
                'brief_placeholder',
                'e.g. 3 budget skincare tips for oily skin, part 1 of a series'
              )}
              className="w-full bg-newBgLineColor border border-newTableBorder rounded-[8px] p-[10px] text-[14px] outline-none resize-none focus:border-btnPrimary"
            />
          </Field>
          {!!media && isVideo(media) && (
            <Field
              label={t('video_script_optional', 'Video script (optional)')}
            >
              <textarea
                value={brief.script}
                onChange={(e) => setBrief({ ...brief, script: e.target.value })}
                rows={4}
                maxLength={10000}
                placeholder={t(
                  'video_script_placeholder',
                  'Paste the script or what you say in the video. The AI uses it to get names, prices and points exactly right.'
                )}
                className="w-full bg-newBgLineColor border border-newTableBorder rounded-[8px] p-[10px] text-[14px] outline-none resize-y focus:border-btnPrimary"
              />
            </Field>
          )}
          <div className="grid grid-cols-2 mobile:grid-cols-1 gap-[12px]">
            <Field label={t('niche', 'Niche')}>
              <input
                list="allika-niches"
                value={brief.niche}
                onChange={(e) => setBrief({ ...brief, niche: e.target.value })}
                placeholder={NICHES[0]}
                className={inputClass}
              />
              <datalist id="allika-niches">
                {NICHES.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </Field>
            <Field label={t('audience', 'Audience')}>
              <input
                value={brief.audience}
                onChange={(e) =>
                  setBrief({ ...brief, audience: e.target.value })
                }
                placeholder={t(
                  'audience_placeholder',
                  'College students, 18–24'
                )}
                className={inputClass}
              />
            </Field>
            <Field label={t('language', 'Language')}>
              <select
                value={brief.language}
                onChange={(e) =>
                  setBrief({ ...brief, language: e.target.value })
                }
                className={inputClass}
              >
                {LANGUAGES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('call_to_action', 'Call to action')}>
              <input
                value={brief.callToAction}
                onChange={(e) =>
                  setBrief({ ...brief, callToAction: e.target.value })
                }
                placeholder={t('cta_placeholder', 'Follow for part 2')}
                className={inputClass}
              />
            </Field>
          </div>
          <Field label={t('tone', 'Tone')}>
            <div className="flex flex-wrap gap-[8px]">
              {TONES.map((tone) => (
                <button
                  key={tone}
                  type="button"
                  onClick={() => setBrief({ ...brief, tone })}
                  aria-pressed={brief.tone === tone}
                  className={clsx(
                    'h-[32px] px-[14px] rounded-full text-[13px]',
                    brief.tone === tone
                      ? 'bg-btnPrimary text-white'
                      : 'bg-btnSimple text-btnText'
                  )}
                >
                  {tone}
                </button>
              ))}
            </div>
          </Field>
          <Field label={t('must_include_optional', 'Must include (optional)')}>
            <input
              value={brief.mustInclude}
              onChange={(e) =>
                setBrief({ ...brief, mustInclude: e.target.value })
              }
              placeholder="#mybrand, niacinamide"
              className={inputClass}
            />
          </Field>
          <div className="flex flex-col gap-[8px]">
            <span className="text-[13px] font-[600]">
              {t('post_to', 'Post to')}
            </span>
            <div className="flex flex-wrap gap-[10px] items-center">
              {channels.map((channel) => (
                <button
                  key={channel.id}
                  type="button"
                  onClick={() => props.toggleChannel(channel.id)}
                  title={channel.name}
                  aria-label={channel.name}
                  aria-pressed={selected.includes(channel.id)}
                  className={clsx(
                    'relative w-[44px] h-[44px] rounded-full',
                    selected.includes(channel.id)
                      ? 'outline outline-2 outline-offset-2 outline-btnPrimary'
                      : 'opacity-40'
                  )}
                >
                  <img
                    src={channel.picture || '/no-picture.jpg'}
                    alt=""
                    className="w-[44px] h-[44px] rounded-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/no-picture.jpg';
                    }}
                  />
                  <span className="absolute -bottom-[2px] -end-[2px]">
                    <PlatformIcon identifier={channel.identifier} size={18} />
                  </span>
                </button>
              ))}
              <span className="text-[12px] text-textItemBlur">
                {t('n_selected', '{{count}} selected', {
                  count: selected.length,
                })}
              </span>
            </div>
            {commentPlatforms.length > 0 && (
              <label className="flex items-center gap-[8px] text-[13px]">
                <input
                  type="checkbox"
                  checked={brief.hashtagsInComment}
                  onChange={(e) =>
                    setBrief({ ...brief, hashtagsInComment: e.target.checked })
                  }
                />
                {t(
                  'hashtags_first_comment',
                  'Put {{platforms}} hashtags in the first comment',
                  { platforms: [...new Set(commentPlatforms)].join(', ') }
                )}
              </label>
            )}
          </div>
        </div>
      </div>
      <div className="flex gap-[12px] items-center justify-end border-t border-newTableBorder px-[20px] py-[14px] sticky bottom-0 bg-newBgColorInner z-[1]">
        <span className="flex-1 text-[12px] text-textItemBlur">
          {t(
            'caption_uses',
            'AI uses: your brief + video script + video transcript + each platform’s limits'
          )}
        </span>
        <button
          onClick={props.onSaveDraft}
          disabled={props.savingDraft || !selected.length}
          className="h-[44px] px-[18px] rounded-[8px] bg-btnSimple text-btnText font-[600] disabled:opacity-50"
        >
          {props.savingDraft
            ? t('saving', 'Saving…')
            : t('save_as_draft', 'Save as Draft')}
        </button>
        <button
          onClick={props.onGenerate}
          disabled={props.loading}
          className="h-[44px] px-[22px] rounded-[8px] bg-ai text-white font-[600] disabled:opacity-60"
        >
          {props.loading
            ? t(
                'writing_takes_a_minute',
                'Writing… this can take a minute'
              )
            : selected.length === 1
            ? t('generate_for_one_platform', 'Generate for 1 platform →')
            : t(
                'generate_for_platforms',
                'Generate for {{count}} platforms →',
                {
                  count: selected.length,
                }
              )}
        </button>
      </div>
    </div>
  );
};

// Before generating the transcript does not exist yet: say when it happens
const TranscriptStatus: FC<{ card: ContentCard | null }> = ({ card }) => {
  const t = useT();
  if (!card) {
    return (
      <span className="text-textItemBlur text-[12px]">
        {t(
          'transcribed_on_generate',
          'The speech is transcribed when you generate'
        )}
      </span>
    );
  }
  const words = card.transcript?.trim()
    ? card.transcript.trim().split(/\s+/).length
    : 0;
  return words ? (
    <span className="text-green-400 text-[12px]">
      ✓{' '}
      {t(
        'audio_transcribed',
        'Audio transcribed ({{language}}, {{count}} words)',
        {
          language: card.spokenLanguage || '?',
          count: words,
        }
      )}
    </span>
  ) : (
    <span className="text-textItemBlur text-[12px]">
      {t(
        'no_transcript',
        'No transcript: no speech found, or transcription is not set up or the file is not at a public URL'
      )}
    </span>
  );
};

// Shape and length of the media against each selected platform
const FormatCheck: FC<{
  media: Media;
  info: MediaInfo;
  channels: Channel[];
  limits: Record<string, Limits>;
}> = ({ media, info, channels, limits }) => {
  const t = useT();
  const lines = useMemo(() => {
    const fits: string[] = [];
    const small: string[] = [];
    const other: string[] = [];
    const tooLong: string[] = [];
    let shape = '';
    channels.forEach((channel) => {
      const channelLimits = limits[channel.id];
      if (!channelLimits) {
        return;
      }
      const label = channelLimits.name.split(' (')[0];
      formatChecks(media, info, channelLimits).forEach((check) => {
        if (check.kind === 'shape') {
          shape = check.shape || '';
          (check.ok ? fits : check.vertical ? small : other).push(label);
        } else if (!check.ok) {
          tooLong.push(`${label} (${formatSeconds(check.limit)})`);
        }
      });
    });
    return { fits, small, other, tooLong, shape };
  }, [media, info, channels, limits]);

  if (!channels.length || (!info.width && !info.seconds)) {
    return null;
  }
  const unique = (list: string[]) => [...new Set(list)].join(', ');

  return (
    <div className="bg-newBgLineColor rounded-[12px] p-[14px] flex flex-col gap-[6px] text-[13px]">
      <b className="text-[14px]">
        {t('format_check_per_platform', 'Format check per platform')}
      </b>
      {lines.fits.length > 0 && (
        <span className="text-green-400">
          ✓ {unique(lines.fits)} — {lines.shape} {t('fits', 'fits')}
        </span>
      )}
      {lines.small.length > 0 && (
        <span className="text-orange-300">
          ! {unique(lines.small)} —{' '}
          {t(
            'vertical_smaller',
            'vertical video shows smaller in the feed (a 1:1 copy would fit better)'
          )}
        </span>
      )}
      {lines.other.length > 0 && (
        <span className="text-orange-300">
          ! {unique(lines.other)} —{' '}
          {t('shape_not_native', '{{shape}} is not a native shape there', {
            shape: lines.shape,
          })}
        </span>
      )}
      {isVideo(media) &&
        !!info.seconds &&
        (lines.tooLong.length ? (
          <span className="text-red-400">
            ✗ {t('too_long_for', 'Too long for')} {unique(lines.tooLong)}
          </span>
        ) : (
          <span className="text-green-400">
            ✓{' '}
            {t(
              'length_under_limits',
              'Length {{length}} is under every platform’s limit',
              {
                length: formatSeconds(info.seconds),
              }
            )}
          </span>
        ))}
    </div>
  );
};
