'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { UI_COPY, type SeasonMenuTargetKey } from '@/data/ui-copy';
import { useEditorialStore } from '@/store/useEditorialStore';
import { cn } from '@/lib/utils';
import type { Locale } from '@/types/editorial';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';
import {
  EarthStemIcon,
  EnsoIcon,
  HearthEmberIcon,
  LeafCaretIcon,
  LotusWaterIcon,
  MoonLeafIcon,
  SproutWoodIcon,
  type BotanicalIconProps,
} from '@/components/primitives/BotanicalIcons';

const SEASON_MENU_ICONS: Record<
  SeasonMenuTargetKey,
  React.ComponentType<BotanicalIconProps>
> = {
  intro: EnsoIcon,
  spring: SproutWoodIcon,
  summer: LotusWaterIcon,
  autumn: MoonLeafIcon,
  winter: HearthEmberIcon,
  fieldNotes: EarthStemIcon,
};

const HEADER_HEIGHT_PX = 56;
const HOVER_CLOSE_DELAY_MS = 120;
const SETTLE_DRIFT_THRESHOLD_PX = 2;

const LANG_OPTIONS: Array<{ code: Locale; label: string }> = [
  { code: 'en', label: 'EN' },
  { code: 'vi', label: 'VI' },
  { code: 'zh', label: 'CN' },
];

interface SeasonMenuTargetConfig {
  key: SeasonMenuTargetKey;
  /** Persistent outer DOM anchor that never unmounts. */
  anchorId: string | null;
  /** Optional inner target resolved after anchor's SeasonalChamber mounts. */
  innerTargetId?: string;
  /** Fixed header subtraction (0px for flush full-bleed stages, 56px for masthead sections). */
  headerOffsetPx: number;
}

const SEASON_MENU_ITEMS: SeasonMenuTargetConfig[] = [
  { key: 'intro', anchorId: null, headerOffsetPx: 0 },
  {
    key: 'spring',
    anchorId: 'season-spring',
    innerTargetId: 'hero-scrollytelling',
    headerOffsetPx: 0,
  },
  { key: 'summer', anchorId: 'season-summer', headerOffsetPx: 0 },
  { key: 'autumn', anchorId: 'season-autumn', headerOffsetPx: 0 },
  { key: 'winter', anchorId: 'season-winter', headerOffsetPx: 0 },
  {
    key: 'fieldNotes',
    anchorId: 'field-notes',
    headerOffsetPx: HEADER_HEIGHT_PX,
  },
];

function getDocumentTop(el: HTMLElement): number {
  return Math.max(0, el.getBoundingClientRect().top + window.scrollY);
}

function resolveTargetScrollY(target: SeasonMenuTargetConfig): {
  y: number;
  isExact: boolean;
} | null {
  if (target.key === 'intro' || !target.anchorId) {
    return { y: 0, isExact: true };
  }

  const anchorEl = document.getElementById(target.anchorId);
  if (!anchorEl) return null;

  if (target.innerTargetId) {
    const isChamberMounted =
      anchorEl.getAttribute('data-season-mounted') !== 'false';
    const innerEl = document.getElementById(target.innerTargetId);
    if (isChamberMounted && innerEl) {
      return {
        y: Math.max(0, getDocumentTop(innerEl) - target.headerOffsetPx),
        isExact: true,
      };
    }
    // Temporary jump into the persistent chamber wrapper so IntersectionObserver mounts it.
    return {
      y: Math.max(0, getDocumentTop(anchorEl) - target.headerOffsetPx),
      isExact: false,
    };
  }

  return {
    y: Math.max(0, getDocumentTop(anchorEl) - target.headerOffsetPx),
    isExact:
      anchorEl.getAttribute('data-slot') !== 'seasonal-chamber' ||
      anchorEl.getAttribute('data-season-mounted') === 'true',
  };
}

function detectActiveTarget(): SeasonMenuTargetKey {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return 'intro';
  }
  const vh = window.innerHeight || 800;
  const probeY = HEADER_HEIGHT_PX + vh * 0.25;

  const fieldNotesEl = document.getElementById('field-notes');
  if (fieldNotesEl && fieldNotesEl.getBoundingClientRect().top <= probeY) {
    return 'fieldNotes';
  }

  const winterEl = document.getElementById('season-winter');
  if (winterEl && winterEl.getBoundingClientRect().top <= probeY) {
    return 'winter';
  }

  const autumnEl = document.getElementById('season-autumn');
  if (autumnEl && autumnEl.getBoundingClientRect().top <= probeY) {
    return 'autumn';
  }

  const summerEl = document.getElementById('season-summer');
  if (summerEl && summerEl.getBoundingClientRect().top <= probeY) {
    return 'summer';
  }

  const heroEl = document.getElementById('hero-scrollytelling');
  if (heroEl) {
    return heroEl.getBoundingClientRect().top <= probeY ? 'spring' : 'intro';
  }

  return window.scrollY >= vh * 0.5 ? 'spring' : 'intro';
}

export function HudHeader() {
  const { lang, setLang, openIndexDrawer, openDrawer } = useEditorialStore();
  const copy = UI_COPY[lang];
  const menuCopy = copy.seasonMenu;

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeTarget, setActiveTarget] = useState<SeasonMenuTargetKey>('intro');
  const ActiveSeasonIcon = SEASON_MENU_ICONS[activeTarget];

  const menuContainerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);
  const hoverOpenedAtRef = useRef<number>(0);
  const jumpCancelRef = useRef<(() => void) | null>(null);

  const clearHoverCloseTimer = useCallback(() => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  }, []);

  const cancelPendingJump = useCallback(() => {
    if (jumpCancelRef.current) {
      jumpCancelRef.current();
      jumpCancelRef.current = null;
    }
  }, []);

  const closeMenu = useCallback(() => {
    clearHoverCloseTimer();
    setIsMenuOpen(false);
  }, [clearHoverCloseTimer]);

  // Passive rAF-throttled active season detector against persistent DOM anchors.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number | null = null;

    const updateActive = () => {
      rafId = null;
      const next = detectActiveTarget();
      setActiveTarget((prev) => (prev === next ? prev : next));
    };

    const scheduleUpdate = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateActive);
    };

    updateActive();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, []);

  // Auto-close dropdown whenever a drawer opens.
  useEffect(() => {
    if (openDrawer !== 'none') {
      closeMenu();
    }
  }, [openDrawer, closeMenu]);

  // Auto-close immediately on scroll, Escape, or pointerdown outside menu.
  useEffect(() => {
    if (!isMenuOpen) return;

    const onScroll = () => {
      closeMenu();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        const focusWasInside =
          menuContainerRef.current?.contains(document.activeElement) ?? false;
        closeMenu();
        if (focusWasInside) {
          triggerRef.current?.focus();
        }
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (
        menuContainerRef.current &&
        target &&
        !menuContainerRef.current.contains(target)
      ) {
        closeMenu();
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);

    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [isMenuOpen, closeMenu]);

  // Clean up any timers or settle listeners on unmount.
  useEffect(() => {
    return () => {
      clearHoverCloseTimer();
      cancelPendingJump();
    };
  }, [clearHoverCloseTimer, cancelPendingJump]);

  const handlePointerEnter = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') return;
    clearHoverCloseTimer();
    if (!isMenuOpen) {
      hoverOpenedAtRef.current = Date.now();
    }
    setIsMenuOpen(true);
  };

  const handlePointerLeave = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') return;
    clearHoverCloseTimer();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setIsMenuOpen(false);
      hoverCloseTimerRef.current = null;
    }, HOVER_CLOSE_DELAY_MS);
  };

  const handleContainerBlur = (event: React.FocusEvent<HTMLDivElement>) => {
    const nextFocused = event.relatedTarget as Node | null;
    if (
      menuContainerRef.current &&
      nextFocused &&
      menuContainerRef.current.contains(nextFocused)
    ) {
      return;
    }
    closeMenu();
  };

  const handleJump = useCallback(
    (target: SeasonMenuTargetConfig) => {
      closeMenu();
      cancelPendingJump();

      if (typeof window === 'undefined' || typeof document === 'undefined') {
        return;
      }

      const initial = resolveTargetScrollY(target);
      if (!initial) return;

      // Instant jump avoids triggering intermediate SeasonalChamber video/canvas mounts.
      window.scrollTo({ top: initial.y, behavior: 'auto' });
      setActiveTarget(target.key);

      if (target.key === 'intro') {
        return;
      }

      let cancelled = false;
      const timerIds: number[] = [];
      const rafIds: number[] = [];

      const cleanup = () => {
        if (cancelled) return;
        cancelled = true;
        timerIds.forEach((id) => window.clearTimeout(id));
        rafIds.forEach((id) => window.cancelAnimationFrame(id));
        window.removeEventListener('wheel', cleanup);
        window.removeEventListener('touchmove', cleanup);
        window.removeEventListener('keydown', onUserNavKey);
      };

      const onUserNavKey = (event: KeyboardEvent) => {
        if (
          event.key === 'ArrowUp' ||
          event.key === 'ArrowDown' ||
          event.key === 'PageUp' ||
          event.key === 'PageDown' ||
          event.key === 'Home' ||
          event.key === 'End' ||
          event.key === ' '
        ) {
          cleanup();
        }
      };

      // Cancel settle re-alignment immediately if the user starts scrolling manually.
      window.addEventListener('wheel', cleanup, { passive: true });
      window.addEventListener('touchmove', cleanup, { passive: true });
      window.addEventListener('keydown', onUserNavKey);
      jumpCancelRef.current = cleanup;

      const alignIfNeeded = () => {
        if (cancelled) return false;
        const resolved = resolveTargetScrollY(target);
        if (!resolved) return false;
        if (Math.abs(window.scrollY - resolved.y) > SETTLE_DRIFT_THRESHOLD_PX) {
          window.scrollTo({ top: resolved.y, behavior: 'auto' });
        }
        setActiveTarget(target.key);
        return resolved.isExact;
      };

      let settleScheduled = false;
      const schedulePostMountSettle = () => {
        if (settleScheduled || cancelled) return;
        settleScheduled = true;
        rafIds.push(
          window.requestAnimationFrame(() => {
            alignIfNeeded();
            timerIds.push(window.setTimeout(() => alignIfNeeded(), 120));
            timerIds.push(
              window.setTimeout(() => {
                alignIfNeeded();
                cleanup();
              }, 280)
            );
          })
        );
      };

      if (initial.isExact) {
        schedulePostMountSettle();
        return;
      }

      // Wait briefly for IntersectionObserver to mount target SeasonalChamber (e.g. Winter -> Spring).
      let attempts = 0;
      const maxAttempts = 20;
      const pollForMount = () => {
        if (cancelled) return;
        const isExact = alignIfNeeded();
        if (isExact) {
          schedulePostMountSettle();
          return;
        }
        attempts += 1;
        if (attempts < maxAttempts) {
          timerIds.push(window.setTimeout(pollForMount, 40));
        } else {
          cleanup();
        }
      };

      rafIds.push(
        window.requestAnimationFrame(() => {
          timerIds.push(window.setTimeout(pollForMount, 30));
        })
      );
    },
    [closeMenu, cancelPendingJump]
  );

  return (
    <header className="fixed top-0 inset-x-0 z-40 h-14 border-b border-moss bg-botanical/85 backdrop-blur-sm px-gutter-md md:px-gutter-lg flex items-center justify-between gap-gutter-sm sm:gap-gutter-md">
      <div
        ref={menuContainerRef}
        className="relative h-full flex items-center min-w-0 shrink-0"
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onBlur={handleContainerBlur}
      >
        <button
          ref={triggerRef}
          type="button"
          id="season-menu-trigger"
          data-slot="season-menu-trigger"
          aria-haspopup="menu"
          aria-expanded={isMenuOpen}
          aria-controls="season-jump-menu"
          aria-label={menuCopy.triggerAriaLabel}
          onClick={() => {
            clearHoverCloseTimer();
            if (isMenuOpen && Date.now() - hoverOpenedAtRef.current < 350) {
              // Ignore immediate click right after mouse hover-open so menu stays pinned open.
              hoverOpenedAtRef.current = 0;
              return;
            }
            setIsMenuOpen((prev) => !prev);
          }}
          className="group flex items-center gap-1.5 whitespace-nowrap shrink-0 py-1 min-h-[32px] cursor-pointer text-cream transition-colors duration-150 motion-reduce:transition-none hover:text-chlorophyll focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
        >
          <ActiveSeasonIcon
            size={14}
            className="text-chlorophyll/90 shrink-0 transition-colors duration-150 motion-reduce:transition-none"
          />
          <TelemetryTag
            tone="cream"
            className="hidden sm:inline group-hover:text-chlorophyll transition-colors duration-150 motion-reduce:transition-none"
          >
            {copy.headerBrand}
          </TelemetryTag>
          <TelemetryTag
            tone="cream"
            className="sm:hidden group-hover:text-chlorophyll transition-colors duration-150 motion-reduce:transition-none"
          >
            {copy.headerBrandMobile}
          </TelemetryTag>
          <LeafCaretIcon
            size={12}
            className={cn(
              'text-sage shrink-0 transition-transform duration-150 motion-reduce:transition-none group-hover:text-chlorophyll',
              isMenuOpen ? 'rotate-180 text-chlorophyll' : 'rotate-0'
            )}
          />
        </button>

        {isMenuOpen ? (
          <nav
            id="season-jump-menu"
            role="menu"
            aria-label={menuCopy.navAriaLabel}
            data-slot="season-jump-menu"
            className="absolute left-0 top-full z-40 w-[min(calc(100vw-2rem),19rem)] bg-abyss/95 backdrop-blur-md border border-moss/60 border-t-0"
          >
            <ul className="flex flex-col divide-y divide-moss/35">
              {SEASON_MENU_ITEMS.map((item) => {
                const copyItem = menuCopy.items[item.key];
                const isActive = activeTarget === item.key;
                const ItemIcon = SEASON_MENU_ICONS[item.key];
                return (
                  <li key={item.key} role="none">
                    <button
                      type="button"
                      role="menuitem"
                      data-season-jump={item.key}
                      aria-current={isActive ? 'location' : undefined}
                      onClick={() => handleJump(item)}
                      className={cn(
                        'group w-full text-left px-gutter-md py-gutter-sm min-h-[44px] flex items-center justify-between gap-gutter-sm cursor-pointer transition-colors duration-150 motion-reduce:transition-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-inset focus-visible:outline-chlorophyll',
                        isActive
                          ? 'bg-leaf/80 border-l-2 border-chlorophyll text-chlorophyll'
                          : 'border-l-2 border-transparent text-cream hover:bg-leaf/60 hover:text-chlorophyll'
                      )}
                    >
                      <span className="flex items-center gap-gutter-sm min-w-0">
                        <ItemIcon
                          size={16}
                          className={cn(
                            'shrink-0 transition-colors duration-150 motion-reduce:transition-none',
                            isActive
                              ? 'text-chlorophyll'
                              : 'text-sage group-hover:text-chlorophyll'
                          )}
                        />
                        <span className="flex flex-col min-w-0 gap-0.5">
                          <span className="type-telemetry-tag whitespace-nowrap truncate flex items-center gap-1.5">
                            <span
                              className={cn(
                                'text-[10px]',
                                isActive ? 'text-chlorophyll/80' : 'text-sage/75'
                              )}
                            >
                              {copyItem.index}
                            </span>
                            <span>{copyItem.label}</span>
                          </span>
                          <span className="type-telemetry-tag text-[10px] text-sage/85 whitespace-nowrap truncate">
                            {copyItem.meta}
                          </span>
                        </span>
                      </span>
                      {isActive ? (
                        <span className="flex items-center gap-1.5 type-telemetry-tag text-[10px] text-chlorophyll whitespace-nowrap shrink-0">
                          <span
                            className="w-1 h-1 bg-chlorophyll inline-block shrink-0"
                            aria-hidden="true"
                          />
                          <span>{menuCopy.activeSuffix}</span>
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        ) : null}
      </div>

      <div className="flex items-center gap-gutter-md md:gap-gutter-lg shrink-0">
        <nav
          aria-label="Language switcher"
          className="flex items-center gap-gutter-xs type-telemetry-tag"
        >
          {LANG_OPTIONS.map((option, idx) => {
            const isActive = lang === option.code;
            return (
              <React.Fragment key={option.code}>
                {idx > 0 ? (
                  <span className="text-moss select-none" aria-hidden="true">
                    /
                  </span>
                ) : null}
                <button
                  type="button"
                  data-lang-btn={option.code}
                  aria-pressed={isActive}
                  onClick={() => setLang(option.code)}
                  className={cn(
                    'px-gutter-xs py-1 min-h-[32px] whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll',
                    isActive
                      ? 'text-chlorophyll border-b border-chlorophyll'
                      : 'text-sage hover:text-cream border-b border-transparent'
                  )}
                >
                  {option.label}
                </button>
              </React.Fragment>
            );
          })}
        </nav>

        <button
          type="button"
          id="header-archive-trigger"
          onClick={openIndexDrawer}
          className="hidden sm:inline-block whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
        >
          <TelemetryTag tone="sage" className="hover:text-cream transition-colors">
            {copy.headerArchive}
          </TelemetryTag>
        </button>
      </div>
    </header>
  );
}
