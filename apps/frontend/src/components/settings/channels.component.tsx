'use client';

import React, { FC, useCallback, useMemo, useState } from 'react';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useToaster } from '@gitroom/react/toaster/toaster';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { deleteDialog } from '@gitroom/react/helpers/delete.dialog';
import { useIntegrationList } from '@gitroom/frontend/components/launches/helpers/use.integration.list';
import { useCaptionLimits } from '@gitroom/frontend/components/upload-schedule/upload.hooks';

type Channel = {
  id: string;
  internalId: string;
  name: string;
  identifier: string;
  picture: string;
  disabled: boolean;
  refreshNeeded: boolean;
  isCustomFields: boolean;
  display?: string;
};

const buttonClass =
  'h-[32px] px-[12px] rounded-[8px] text-[12px] font-[600] disabled:opacity-50';

// Settings → Channels: every social account connected to this workspace,
// whether it still works, and the way to reconnect, pause or disconnect it
export const ChannelsComponent: FC = () => {
  const t = useT();
  const fetch = useFetch();
  const toaster = useToaster();
  const { data, mutate, isLoading } = useIntegrationList();
  const { data: limits } = useCaptionLimits();
  const [busy, setBusy] = useState<string | null>(null);
  const channels: Channel[] = data || [];

  // provider identifier → platform name, as the caption limits name it
  const platforms = useMemo(() => {
    const map: Record<string, string> = {};
    Object.values(limits || {}).forEach((p) => {
      map[p.identifier] = p.name.split(' (')[0];
    });
    return map;
  }, [limits]);

  const run = useCallback(
    async (id: string, action: () => Promise<boolean | void>) => {
      setBusy(id);
      try {
        if ((await action()) !== false) {
          await mutate();
        }
      } finally {
        setBusy(null);
      }
    },
    [mutate]
  );

  const reconnect = useCallback(
    async (channel: Channel) => {
      const res = await fetch(
        `/integrations/social/${channel.identifier}?refresh=${channel.internalId}`
      );
      const { url } = await res.json();
      if (url) {
        window.location.href = url;
      }
    },
    [fetch]
  );

  const toggle = useCallback(
    (channel: Channel) =>
      run(channel.id, async () => {
        if (
          !channel.disabled &&
          !(await deleteDialog(
            t(
              'pause_channel_confirm',
              'Allika will stop posting to {{name}} until you turn it back on. Its scheduled posts stay in the calendar.',
              { name: channel.name }
            ),
            t('pause_channel', 'Pause channel')
          ))
        ) {
          return false;
        }
        const res = await fetch(
          channel.disabled ? '/integrations/enable' : '/integrations/disable',
          { method: 'POST', body: JSON.stringify({ id: channel.id }) }
        );
        if (!res.ok) {
          toaster.show(
            t('channel_update_failed', 'Could not update the channel'),
            'warning'
          );
          return false;
        }
        toaster.show(
          channel.disabled
            ? t('channel_resumed', 'Channel turned back on')
            : t('channel_paused', 'Channel paused'),
          'success'
        );
      }),
    [run, fetch, toaster, t]
  );

  const disconnect = useCallback(
    (channel: Channel) =>
      run(channel.id, async () => {
        if (
          !(await deleteDialog(
            t(
              'disconnect_channel_confirm',
              'Disconnect {{name}}? Its scheduled posts are deleted too. You can connect it again later.',
              { name: channel.name }
            ),
            t('disconnect', 'Disconnect')
          ))
        ) {
          return false;
        }
        const res = await fetch('/integrations', {
          method: 'DELETE',
          body: JSON.stringify({ id: channel.id }),
        });
        if (!res.ok) {
          toaster.show(
            t('channel_disconnect_failed', 'Could not disconnect the channel'),
            'warning'
          );
          return false;
        }
        toaster.show(t('channel_disconnected', 'Channel disconnected'), 'success');
      }),
    [run, fetch, toaster, t]
  );

  return (
    <div className="flex flex-col gap-[16px]">
      <div>
        <h3 className="text-[20px] font-[600]">
          {t('connected_channels', 'Connected channels')}
        </h3>
        <p className="text-[14px] text-textItemBlur mt-[4px]">
          {t(
            'connected_channels_help',
            'The social accounts this workspace posts to. Connect new ones from the calendar.'
          )}
        </p>
      </div>

      {!isLoading && !channels.length && (
        <div className="rounded-[10px] border border-newTableBorder p-[20px] text-[14px] text-textItemBlur">
          {t(
            'no_channels_connected',
            'No channels connected yet. Use "Add channel" in the calendar to connect one.'
          )}
        </div>
      )}

      <div className="flex flex-col gap-[8px]">
        {channels.map((channel) => {
          const status = channel.disabled
            ? {
                label: t('channel_status_paused', 'Paused'),
                className: 'bg-boxHover text-textItemBlur',
              }
            : channel.refreshNeeded
            ? {
                label: t('channel_status_reconnect', 'Needs reconnecting'),
                className: 'bg-red-500/15 text-red-400',
              }
            : {
                label: t('channel_status_connected', 'Connected'),
                className: 'bg-green-500/15 text-green-400',
              };
          return (
            <div
              key={channel.id}
              className="flex items-center gap-[12px] rounded-[10px] border border-newTableBorder p-[12px] mobile:flex-wrap"
            >
              <img
                src={channel.picture}
                alt=""
                className="w-[40px] h-[40px] rounded-full object-cover shrink-0 bg-newBgLineColor"
                onError={(e) => {
                  e.currentTarget.src = '/no-picture.jpg';
                }}
              />
              <div className="flex-1 min-w-0">
                <div className="text-[14px] font-[600] truncate">
                  {channel.name}
                </div>
                <div className="text-[12px] text-textItemBlur truncate">
                  {platforms[channel.identifier] || channel.identifier}
                  {channel.display ? ` · ${channel.display}` : ''}
                </div>
              </div>
              <span
                className={`text-[12px] font-[600] px-[8px] py-[2px] rounded-full ${status.className}`}
              >
                {status.label}
              </span>
              <div className="flex gap-[8px]">
                {channel.refreshNeeded &&
                  !channel.disabled &&
                  !channel.isCustomFields && (
                    <button
                      disabled={busy === channel.id}
                      onClick={() => reconnect(channel)}
                      className={`${buttonClass} bg-btnPrimary text-white`}
                    >
                      {t('reconnect', 'Reconnect')}
                    </button>
                  )}
                <button
                  disabled={busy === channel.id}
                  onClick={() => toggle(channel)}
                  className={`${buttonClass} bg-btnSimple text-btnText`}
                >
                  {channel.disabled
                    ? t('turn_on', 'Turn on')
                    : t('pause', 'Pause')}
                </button>
                <button
                  disabled={busy === channel.id}
                  onClick={() => disconnect(channel)}
                  className={`${buttonClass} bg-btnSimple text-red-400`}
                >
                  {t('disconnect', 'Disconnect')}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
