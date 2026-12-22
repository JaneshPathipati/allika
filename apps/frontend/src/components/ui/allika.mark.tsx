import React, { FC } from 'react';

// Allika's mark (public/brand/allika-mark.svg), inline so it needs no request.
// The gradient and clip IDs stay as specs/branding.md names them so they don't
// clash with other SVGs on the page.
export const AllikaMark: FC<{
  size: number;
  className?: string;
  decorative?: boolean;
}> = ({ size, className, decorative }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="24 24 152 152"
    className={className}
    {...(decorative
      ? { 'aria-hidden': true }
      : { role: 'img', 'aria-label': 'Allika' })}
  >
    <defs>
      <linearGradient
        id="allikaSq"
        gradientUnits="userSpaceOnUse"
        x1="28"
        y1="52"
        x2="124"
        y2="148"
      >
        <stop offset="0" stopColor="#3B6CF6" />
        <stop offset="1" stopColor="#6D3BEA" />
      </linearGradient>
      <linearGradient
        id="allikaTri"
        gradientUnits="userSpaceOnUse"
        x1="76"
        y1="40"
        x2="170"
        y2="150"
      >
        <stop offset="0" stopColor="#A855F7" />
        <stop offset="0.5" stopColor="#E0529C" />
        <stop offset="1" stopColor="#FF8A3D" />
      </linearGradient>
      <clipPath id="allikaClip">
        <rect x="28" y="52" width="96" height="96" rx="28" />
      </clipPath>
    </defs>
    <rect x="28" y="52" width="96" height="96" rx="28" fill="url(#allikaSq)" />
    <path
      d="M80 44 L80 156 L164 100 Z"
      fill="url(#allikaTri)"
      stroke="url(#allikaTri)"
      strokeWidth="16"
      strokeLinejoin="round"
    />
    <path
      d="M80 44 L80 156 L164 100 Z"
      fill="#4B24C4"
      stroke="#4B24C4"
      strokeWidth="16"
      strokeLinejoin="round"
      clipPath="url(#allikaClip)"
    />
  </svg>
);
