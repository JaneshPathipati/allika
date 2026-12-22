import React from 'react';
import { AllikaMark } from '@gitroom/frontend/components/ui/allika.mark';

// Sign-in / sign-up logo: the mark plus the word "Allika" in the app's font
export const LogoTextComponent = () => {
  return (
    <div
      className="flex items-center gap-[8px]"
      role="img"
      aria-label="Allika"
    >
      <AllikaMark size={33} decorative />
      <span
        aria-hidden="true"
        className="text-[22px] font-[700] leading-none"
      >
        Allika
      </span>
    </div>
  );
};
