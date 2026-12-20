import React, { useEffect, useState } from 'react';

interface BrandLogoProps {
  variant?: 'light' | 'dark' | 'compact';
  className?: string;
  animateOnLoad?: boolean;
}

// Plays the full cutout reveal once per initial page load; never replays on route changes
let logoRevealPlayed = false;

export function BrandLogo({
  variant = 'light',
  className = '',
  animateOnLoad = false,
}: BrandLogoProps) {
  const isDark = variant === 'dark';
  const primaryText = isDark ? 'text-[#FAF9F6]' : 'text-[#18181B]';
  const frameStroke = isDark ? '#FAF9F6' : '#18181B';

  const [shouldAnimate] = useState(() => {
    if (!animateOnLoad || logoRevealPlayed) return false;
    return true;
  });

  useEffect(() => {
    if (shouldAnimate) {
      logoRevealPlayed = true;
    }
  }, [shouldAnimate]);

  return (
    <span
      className={`dt-logo-wrap inline-flex items-center gap-1.5 sm:gap-2.5 whitespace-nowrap shrink-0 py-0.5 ${className}`}
    >
      <svg
        width="30"
        height="30"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`w-6 h-6 sm:w-[28px] sm:h-[28px] xl:w-[30px] xl:h-[30px] shrink-0 ${
          shouldAnimate ? 'dt-logo-icon-anim' : ''
        }`}
      >
        <rect
          x="7"
          y="2.5"
          width="18"
          height="27"
          rx="4"
          stroke={frameStroke}
          strokeWidth="2.2"
        />
        <line
          x1="13"
          y1="6"
          x2="19"
          y2="6"
          stroke={frameStroke}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M17.5 9.5L12.5 16.5H16.5L14.5 22.5L19.8 15.2H15.8L17.5 9.5Z"
          fill="#EA580C"
          className={shouldAnimate ? 'dt-logo-bolt-anim' : ''}
        />
      </svg>
      {variant !== 'compact' && (
        <span className="font-display text-[13.5px] sm:text-[15px] xl:text-[17px] font-extrabold tracking-tight leading-none">
          <span className={`${primaryText} ${shouldAnimate ? 'dt-logo-dipali-anim' : ''}`}>
            DIPALI
          </span>{' '}
          <span className={`${variant === 'dark' ? 'text-[#EA580C]' : 'text-[#C2410C]'} ${shouldAnimate ? 'dt-logo-telecom-anim' : ''}`}>
            TELECOM
          </span>
        </span>
      )}
      {animateOnLoad && (
        <>
          <span
            aria-hidden="true"
            className={`dt-logo-sheen ${shouldAnimate ? 'dt-logo-sheen-anim' : 'dt-logo-hover-sheen'}`}
          />
          <span aria-hidden="true" className="dt-logo-accent-bar" />
        </>
      )}
    </span>
  );
}
