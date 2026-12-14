'use client';

import { createContext, FC, ReactNode, useContext } from 'react';
import { User } from '@prisma/client';

// No plans: every workspace has every feature
export interface TierFeatures {
  current: string;
}
const allFeatures: TierFeatures = {
  current: 'ULTIMATE',
};

export const UserContext = createContext<
  | undefined
  | (User & {
      orgId: string;
      tier: TierFeatures;
      role: 'USER' | 'ADMIN' | 'SUPERADMIN';
      totalChannels: number;
    })
>(undefined);
export const ContextWrapper: FC<{
  user: User & {
    orgId: string;
    tier: 'FREE' | 'STANDARD' | 'PRO' | 'ULTIMATE' | 'TEAM';
    role: 'USER' | 'ADMIN' | 'SUPERADMIN';
    totalChannels: number;
  };
  children: ReactNode;
}> = ({ user, children }) => {
  const values = user
    ? {
        ...user,
        tier: allFeatures,
      }
    : ({} as any);
  return <UserContext.Provider value={values}>{children}</UserContext.Provider>;
};
export const useUser = () => useContext(UserContext);
