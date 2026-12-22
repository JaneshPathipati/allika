'use client';

import { withContinueProvider } from '../with-continue-provider';

// The Instagram accounts a business shared in Meta's Unified Login
interface InstagramUnifiedItem {
  id: string;
  username: string;
  name: string;
  picture: {
    data: {
      url: string;
    };
  };
}

interface InstagramUnifiedSelection {
  id: string;
}

export const InstagramUnifiedContinue = withContinueProvider<
  InstagramUnifiedItem,
  InstagramUnifiedSelection
>({
  endpoint: 'pages',
  swrKey: 'load-instagram-unified-accounts',
  titleKey: 'select_instagram_account',
  titleDefault: 'Select Instagram Account:',
  titleMultipleKey: 'select_instagram_accounts',
  titleMultipleDefault: 'Select Instagram Account(s):',
  emptyStateMessages: [
    {
      key: 'instagram_unified_no_accounts',
      text: 'No Instagram account was shared in the login.',
    },
    {
      key: 'instagram_unified_professional_only',
      text: 'Only Creator and Business accounts can be connected. Switch the account to a professional account in the Instagram app, then connect again.',
    },
    {
      key: 'please_close_this_dialog_delete_your_integration_and_add_a_new_channel_again',
      text: 'Please close this dialog, delete your integration and add a new channel again.',
    },
  ],
  multiple: true,
  getItemId: (item) => item.id,
  getSelectionValue: (item) => ({ id: item.id }),
  transformSaveData: (selection) => selection,
  isSelected: (item, selection) => selection?.id === item.id,
  renderItem: (item) => (
    <>
      <div>
        {!!item.picture.data.url && (
          <img
            className="w-full max-w-[156px]"
            src={item.picture.data.url}
            alt="profile"
          />
        )}
      </div>
      <div>{item.name}</div>
      {!!item.username && item.username !== item.name && (
        <div className="text-textItemBlur">@{item.username}</div>
      )}
    </>
  ),
});
