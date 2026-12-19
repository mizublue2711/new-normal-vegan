/**
 * Botanical Noir Design System Tokens
 * Single source of truth mirroring the Stitch design specification.
 * All visual values are mapped into CSS custom properties in app/globals.css.
 */

export const BotanicalNoirTheme = {
  colors: {
    botanical: '#080B09',
    onBotanical: '#F2EFE9',
    leaf: '#0E1310',
    onLeaf: '#F2EFE9',
    moss: '#1C241F',
    cream: '#F2EFE9',
    sage: '#8C968E',
    chlorophyll: '#68A357',
    onChlorophyll: '#080B09',
  },
  radii: {
    none: '0px',
  },
  spacing: {
    gutterXs: '4px',
    gutterSm: '8px',
    gutterMd: '16px',
    gutterLg: '24px',
    gutterXl: '32px',
    section: '64px',
    pageMargin: '24px',
    headerHeight: '56px',
  },
  typography: {
    fonts: {
      display: "'Newsreader', 'Noto Serif KR', Georgia, serif",
      headline: "'Newsreader', 'Noto Serif KR', Georgia, serif",
      body: "'Pretendard', 'Noto Sans KR', -apple-system, BlinkMacSystemFont, sans-serif",
      telemetry: "'JetBrains Mono', monospace",
    },
    scale: {
      displayHero: {
        size: 'clamp(2.15rem, 6vw, 5.5rem)',
        lineHeight: '1.05',
        letterSpacing: '-0.02em',
        weight: '400',
      },
      displayDish: {
        size: 'clamp(1.75rem, 2.6vw, 2.5rem)',
        lineHeight: '1.1',
        letterSpacing: '-0.015em',
        weight: '400',
      },
      headlineStory: {
        size: '1.75rem',
        lineHeight: '1.2',
        weight: '400',
      },
      bodyNarrative: {
        size: '16.5px',
        lineHeight: '1.75',
        weight: '400',
      },
      telemetryTag: {
        size: '12px',
        lineHeight: '1.4',
        letterSpacing: '0.09em',
        weight: '500',
      },
    },
  },
  motion: {
    duration: {
      stateChange: 0.15,
      drawerEnter: 0.3,
      corridorFocus: 0.4,
    },
    easing: {
      stateChange: [0, 0, 0.2, 1] as const,
      corridorFocus: [0.2, 0, 0, 1] as const,
      drawerEnter: [0.2, 0, 0, 1] as const,
    },
  },
  zIndex: {
    layerHeadline: 1,
    layerAlphaCanvas: 2,
    layerBokeh: 3,
    contentStage: 10,
    activeCard: 15,
    brackets: 20,
    stickyHud: 40,
    drawerOverlay: 50,
  },
  archive: {
    totalCatalogLabel: '1,000',
    corridorTotal: 180,
    defaultDishId: '014',
    defaultAngleIndex: 2,
  },
} as const;

export type BotanicalNoirThemeType = typeof BotanicalNoirTheme;
