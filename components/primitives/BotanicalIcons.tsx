import React from 'react';

export interface BotanicalIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
}

const BASE_SVG_PROPS = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
};

/** 00 // Intro — Open Zen Enso brushstroke circle */
export function EnsoIcon({ size = 16, className, ...props }: BotanicalIconProps) {
  return (
    <svg width={size} height={size} className={className} {...BASE_SVG_PROPS} {...props}>
      <path d="M18.6 7.4A8.25 8.25 0 1 0 19.8 14.8" />
    </svg>
  );
}

/** 01 // Spring · Wood / Mộc — Delicate unfurling leaf sprout */
export function SproutWoodIcon({ size = 16, className, ...props }: BotanicalIconProps) {
  return (
    <svg width={size} height={size} className={className} {...BASE_SVG_PROPS} {...props}>
      <path d="M12 20V11" />
      <path d="M12 13C12 8.8 15.2 5.6 19.4 5.6C19.4 9.8 16.2 13 12 13Z" />
      <path d="M12 15C12 11.4 9.2 8.6 5.6 8.6C5.6 12.2 8.4 15 12 15Z" />
    </svg>
  );
}

/** 02 // Summer · Water / Thủy — Minimal lotus petal over gentle water ripple */
export function LotusWaterIcon({ size = 16, className, ...props }: BotanicalIconProps) {
  return (
    <svg width={size} height={size} className={className} {...BASE_SVG_PROPS} {...props}>
      <path d="M12 4.5C14.3 7.3 15 10.4 12 14.2C9 10.4 9.7 7.3 12 4.5Z" />
      <path d="M12 14.2C9.5 13.7 7 11.9 5.5 9.2C7.8 9.2 10 10.4 11.1 12.2" />
      <path d="M12 14.2C14.5 13.7 17 11.9 18.5 9.2C16.2 9.2 14 10.4 12.9 12.2" />
      <path d="M4.5 17.2C7 16.4 9.5 16.4 12 17.2C14.5 18 17 18 19.5 17.2" />
      <path d="M7.5 19.8C10.5 19.2 13.5 19.2 16.5 19.8" />
    </svg>
  );
}

/** 03 // Autumn · Metal/Moon / Kim — Thin crescent moon + resting autumn leaf */
export function MoonLeafIcon({ size = 16, className, ...props }: BotanicalIconProps) {
  return (
    <svg width={size} height={size} className={className} {...BASE_SVG_PROPS} {...props}>
      <path d="M14.8 4.4A7.2 7.2 0 1 0 19.6 14.4A5.6 5.6 0 0 1 14.8 4.4Z" />
      <path d="M14.2 18.4C14.2 15.5 16.4 13.3 19.4 13.3C19.4 16.2 17.2 18.4 14.2 18.4Z" />
      <path d="M13 19.6L15.6 17" />
    </svg>
  );
}

/** 04 // Winter · Fire / Hỏa — Minimal warm flame & inner ember core */
export function HearthEmberIcon({ size = 16, className, ...props }: BotanicalIconProps) {
  return (
    <svg width={size} height={size} className={className} {...BASE_SVG_PROPS} {...props}>
      <path d="M12 3.8C14.8 7.4 17.2 10.1 17.2 13.6A5.2 5.2 0 0 1 6.8 13.6C6.8 10.8 8.6 8.5 10.4 6.6C10.5 8.1 11.2 9 12 9.6C11.9 7.4 12.1 5.6 12 3.8Z" />
      <path d="M12 18.8V14.4" />
    </svg>
  );
}

/** 05 // Field Notes · Earth / Thổ — Minimal botanical stem & fine veins */
export function EarthStemIcon({ size = 16, className, ...props }: BotanicalIconProps) {
  return (
    <svg width={size} height={size} className={className} {...BASE_SVG_PROPS} {...props}>
      <path d="M12 20V5" />
      <path d="M12 8.5L16.5 6" />
      <path d="M12 12.2L7.2 9.4" />
      <path d="M12 15.6L16.8 12.8" />
      <path d="M8.2 20H15.8" />
    </svg>
  );
}

/** Delicate leaf-chevron caret for HudHeader dropdown trigger */
export function LeafCaretIcon({ size = 12, className, ...props }: BotanicalIconProps) {
  return (
    <svg width={size} height={size} className={className} {...BASE_SVG_PROPS} {...props}>
      <path d="M6.5 9.5L12 14.8L17.5 9.5" />
    </svg>
  );
}

/** Footer minimalist email line icon */
export function MailLineIcon({ size = 14, className, ...props }: BotanicalIconProps) {
  return (
    <svg width={size} height={size} className={className} {...BASE_SVG_PROPS} {...props}>
      <rect x="3.5" y="5.5" width="17" height="13" />
      <path d="M3.5 6.5L12 12.8L20.5 6.5" />
    </svg>
  );
}

/** Footer minimalist Instagram line icon */
export function InstagramLineIcon({ size = 14, className, ...props }: BotanicalIconProps) {
  return (
    <svg width={size} height={size} className={className} {...BASE_SVG_PROPS} {...props}>
      <rect x="4" y="4" width="16" height="16" />
      <circle cx="12" cy="12" r="3.6" />
      <path d="M16.8 7.2H16.81" strokeWidth={1.6} />
    </svg>
  );
}

/** Footer minimalist LinkedIn line icon */
export function LinkedInLineIcon({ size = 14, className, ...props }: BotanicalIconProps) {
  return (
    <svg width={size} height={size} className={className} {...BASE_SVG_PROPS} {...props}>
      <rect x="4" y="4" width="16" height="16" />
      <path d="M8.2 10.6V16.2" />
      <path d="M8.2 7.8H8.21" strokeWidth={1.6} />
      <path d="M11.6 16.2V10.6" />
      <path d="M11.6 12.6C11.6 11.2 12.7 10.4 14 10.4C15.3 10.4 16 11.2 16 12.7V16.2" />
    </svg>
  );
}

/** Footer minimalist Unsplash line icon */
export function UnsplashLineIcon({ size = 14, className, ...props }: BotanicalIconProps) {
  return (
    <svg width={size} height={size} className={className} {...BASE_SVG_PROPS} {...props}>
      <path d="M9.2 4.5H14.8V8.8H9.2Z" />
      <path d="M4.5 11.2H9.2V14.8H14.8V11.2H19.5V19.5H4.5Z" />
    </svg>
  );
}
