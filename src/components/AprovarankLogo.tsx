import React from 'react';

interface LogoProps {
  inverted?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const AprovarankLogo: React.FC<LogoProps> = ({ inverted = false, size = 'md' }) => {
  const iconSize = size === 'sm' ? 24 : size === 'lg' ? 34 : 28;
  const textClass =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-[17px]';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="32"
          height="32"
          rx="6"
          fill={inverted ? '#FFFFFF' : '#0B1F3A'}
        />
        <rect
          x="6.5"
          y="18.5"
          width="4.5"
          height="7"
          rx="1"
          fill={inverted ? '#94A3B8' : '#60A5FA'}
        />
        <rect
          x="13.75"
          y="13.5"
          width="4.5"
          height="12"
          rx="1"
          fill={inverted ? '#0B1F3A' : '#FFFFFF'}
        />
        <rect
          x="21"
          y="7.5"
          width="4.5"
          height="18"
          rx="1"
          fill="#16A34A"
        />
      </svg>
      <span
        className={`font-display font-bold tracking-[-0.03em] leading-none ${textClass} ${
          inverted ? 'text-white' : 'text-[#0B1F3A]'
        }`}
      >
        APROVA<span className={inverted ? 'text-[#4ADE80]' : 'text-[#1D4ED8]'}>RANK</span>
      </span>
    </span>
  );
};
