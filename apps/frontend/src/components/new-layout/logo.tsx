'use client';

// Allika's mark: a simple "A" on the brand purple until there is a real logo
export const Logo = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="44"
      height="44"
      viewBox="0 0 44 44"
      fill="none"
      className="mt-[8px] min-w-[44px] min-h-[44px]"
      role="img"
      aria-label="Allika"
    >
      <rect width="44" height="44" rx="12" fill="#612BD3" />
      <path
        d="M22 11L31 33H26.6L24.9 28.4H19.1L17.4 33H13L22 11ZM20.3 25H23.7L22 20.2L20.3 25Z"
        fill="white"
      />
    </svg>
  );
};
