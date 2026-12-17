'use client';

import { FC, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import { useUser } from '@gitroom/frontend/components/layout/user.context';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import { setCookie } from '@gitroom/frontend/components/layout/layout.context';

const initials = (
  name?: string | null,
  lastName?: string | null,
  email?: string
) => {
  const fromName = [name, lastName]
    .filter(Boolean)
    .map((p) => p!.trim()[0])
    .join('');
  return (fromName || email?.[0] || '?').slice(0, 2).toUpperCase();
};

// The user's avatar at the bottom of the sidebar: opens Settings and logout
export const AvatarMenu: FC = () => {
  const user = useUser();
  const t = useT();
  const fetch = useFetch();
  const { isSecured } = useVariables();
  // fixed, so the main panel next to the sidebar does not cover it
  const [open, setOpen] = useState<null | { left: number; bottom: number }>(
    null
  );
  const ref = useRef<HTMLDivElement>(null);
  const popover = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    const close = (e: MouseEvent) => {
      if (
        !ref.current?.contains(e.target as Node) &&
        !popover.current?.contains(e.target as Node)
      ) {
        setOpen(null);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const logout = useCallback(async () => {
    if (!isSecured) {
      setCookie('auth', '', -10);
    } else {
      await fetch('/user/logout', { method: 'POST' });
    }
    window.location.href = '/';
  }, [isSecured]);

  if (!user?.orgId) {
    return null;
  }

  return (
    <div ref={ref} className="relative flex justify-center">
      <button
        onClick={(e) => {
          e.stopPropagation();
          const rect = e.currentTarget.getBoundingClientRect();
          setOpen(
            open
              ? null
              : {
                  left: rect.right + 12,
                  bottom: window.innerHeight - rect.bottom,
                }
          );
        }}
        aria-label={t('account_menu', 'Account menu')}
        aria-expanded={!!open}
        className="w-[40px] h-[40px] rounded-full bg-newTableBorder text-newTextColor text-[13px] font-[600] flex items-center justify-center hover:ring-2 hover:ring-btnPrimary"
      >
        {initials(user.name, user.lastName, user.email)}
      </button>
      {open &&
        // the sidebar is its own stacking context, the main panel would cover it
        createPortal(
          <div
            ref={popover}
            onClick={(e) => e.stopPropagation()}
            style={{ left: open.left, bottom: open.bottom }}
            className="fixed z-[1000] text-newTextColor min-w-[200px] rounded-[12px] border border-newTableBorder bg-newBgColorInner p-[8px] text-[14px] shadow-lg flex flex-col"
          >
            <div className="px-[12px] py-[8px] text-textItemBlur truncate">
              {user.email}
            </div>
            <Link
              href="/settings"
              onClick={() => setOpen(null)}
              className="px-[12px] py-[8px] rounded-[8px] hover:bg-boxFocused"
            >
              {t('settings', 'Settings')}
            </Link>
            <button
              onClick={logout}
              className="text-start px-[12px] py-[8px] rounded-[8px] hover:bg-boxFocused text-red-400"
            >
              {t('logout', 'Log out')}
            </button>
          </div>,
          document.body
        )}
    </div>
  );
};
