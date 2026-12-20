'use client';

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export interface SpotlightHudSpec {
  label: string;
  value: string;
}

export interface SpotlightTrackItem {
  id: string;
  code: string;
  title: string;
  subtitle?: string;
  imageUrl?: string;
  videoUrl?: string;
  tag?: string;
  hudSpecs?: SpotlightHudSpec[];
}

export interface HorizontalSpotlightTrackProps {
  items: SpotlightTrackItem[];
  progress?: number; // 0.0 -> 1.0 (override ScrollTrigger)
  scrollTriggerId?: string; // Optional ID for external ScrollTrigger.getById lookup
  scrub?: boolean | number; // Default: 0.6
  liftOffsetPx?: number; // Default: 28
  activeScale?: number; // Default: 1.05
  itemGapPx?: number; // Default: 48
  centerThresholdPct?: number; // Default: 12 (start: center 62%, end: center 38%)
  reducedMotion?: boolean;
  hideDefaultChrome?: boolean; // Omit built-in reticle & HUD when renderItem owns full card
  onActiveChange?: (index: number, item: SpotlightTrackItem) => void;
  onScrollProgress?: (
    progress: number,
    activeIndex: number,
    localProgress: number
  ) => void;
  onItemClick?: (item: SpotlightTrackItem, index: number) => void;
  renderItem?: (
    item: SpotlightTrackItem,
    isActive: boolean,
    index: number
  ) => React.ReactNode;
  topOverlay?: React.ReactNode;
  bottomOverlay?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function usePrefersReducedMotion(): boolean {
  const [prefersReduced, setPrefersReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReduced(mq.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReduced(event.matches);
    };

    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  return prefersReduced;
}

const CORNER_BRACKET_BASE: React.CSSProperties = {
  position: 'absolute',
  width: '12px',
  height: '12px',
  pointerEvents: 'none',
  zIndex: 4,
};

export const HorizontalSpotlightTrack: React.FC<HorizontalSpotlightTrackProps> = ({
  items,
  progress,
  scrollTriggerId,
  scrub = 0.6,
  liftOffsetPx = 28,
  activeScale = 1.05,
  itemGapPx = 48,
  centerThresholdPct = 12,
  reducedMotion,
  hideDefaultChrome = false,
  onActiveChange,
  onScrollProgress,
  onItemClick,
  renderItem,
  topOverlay,
  bottomOverlay,
  className,
  style,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const pausedTimelineRef = useRef<gsap.core.Timeline | null>(null);

  const itemsRef = useRef(items);
  const onActiveChangeRef = useRef(onActiveChange);
  const onScrollProgressRef = useRef(onScrollProgress);
  const lastActiveRef = useRef(-1);
  const lastScrollProgressRef = useRef(-1);

  itemsRef.current = items;
  onActiveChangeRef.current = onActiveChange;
  onScrollProgressRef.current = onScrollProgress;

  const prefersReducedMotion = usePrefersReducedMotion();
  const isDeterministic = typeof progress === 'number' && Number.isFinite(progress);
  const isReducedMotionActive =
    reducedMotion === true ||
    (reducedMotion === undefined && prefersReducedMotion && !isDeterministic);

  const [activeIndex, setActiveIndex] = useState(0);

  const setActiveSafe = useCallback((nextIndex: number) => {
    const currentItems = itemsRef.current;
    if (currentItems.length === 0) return;

    const clamped = Math.min(currentItems.length - 1, Math.max(0, nextIndex));
    setActiveIndex(clamped);

    if (lastActiveRef.current !== clamped) {
      lastActiveRef.current = clamped;
      const item = currentItems[clamped];
      if (item) {
        onActiveChangeRef.current?.(clamped, item);
      }
    }
  }, []);

  useEffect(() => {
    if (items.length === 0) {
      lastActiveRef.current = -1;
      setActiveIndex(0);
      return;
    }
    if (activeIndex >= items.length) {
      setActiveSafe(items.length - 1);
    }
  }, [items.length, activeIndex, setActiveSafe]);

  const computeClosestIndexFromProgress = useCallback(
    (clampedProgress: number): number => {
      const currentItems = itemsRef.current;
      if (currentItems.length <= 1) return 0;

      const container = containerRef.current;
      const track = trackRef.current;

      if (container && track) {
        const maxScroll = Math.max(0, track.scrollWidth - container.clientWidth);
        if (maxScroll > 0) {
          const nodes = track.querySelectorAll<HTMLElement>('[data-track-item]');
          const targetCenter = container.clientWidth * 0.5 + clampedProgress * maxScroll;

          let closestIdx = 0;
          let smallestDist = Number.POSITIVE_INFINITY;

          nodes.forEach((node, idx) => {
            const itemCenter = node.offsetLeft + node.offsetWidth * 0.5;
            const dist = Math.abs(itemCenter - targetCenter);
            if (dist < smallestDist) {
              smallestDist = dist;
              closestIdx = idx;
            }
          });

          return closestIdx;
        }
      }

      return Math.round(clampedProgress * (currentItems.length - 1));
    },
    []
  );

  // Build deterministic paused timeline (no ScrollTrigger).
  useIsomorphicLayoutEffect(() => {
    if (!isDeterministic || isReducedMotionActive) {
      pausedTimelineRef.current = null;
      return;
    }

    const container = containerRef.current;
    const track = trackRef.current;
    if (!container || !track || items.length === 0) {
      return;
    }

    const ctx = gsap.context(() => {
      const getMaxScroll = () => Math.max(0, track.scrollWidth - container.clientWidth);
      const tl = gsap.timeline({ paused: true });

      gsap.set(track, { x: 0 });
      tl.to(track, {
        x: () => -getMaxScroll(),
        ease: 'none',
        duration: 1,
      });

      pausedTimelineRef.current = tl;

      const clampedProgress = clamp01(progress as number);
      tl.seek(clampedProgress * tl.duration());
      setActiveSafe(computeClosestIndexFromProgress(clampedProgress));
    }, container);

    return () => {
      pausedTimelineRef.current = null;
      ctx.revert();
    };
  }, [
    isDeterministic,
    isReducedMotionActive,
    items.length,
    itemGapPx,
    computeClosestIndexFromProgress,
    setActiveSafe,
  ]);

  // Seek deterministic paused timeline whenever progress changes.
  useIsomorphicLayoutEffect(() => {
    if (!isDeterministic || isReducedMotionActive) return;

    const tl = pausedTimelineRef.current;
    const clampedProgress = clamp01(progress as number);

    if (tl) {
      tl.seek(clampedProgress * tl.duration());
    }

    setActiveSafe(computeClosestIndexFromProgress(clampedProgress));
  }, [
    progress,
    isDeterministic,
    isReducedMotionActive,
    items.length,
    computeClosestIndexFromProgress,
    setActiveSafe,
  ]);

  // Scroll-driven GSAP ScrollTrigger + containerAnimation (strictly container-scoped).
  useIsomorphicLayoutEffect(() => {
    if (isDeterministic || isReducedMotionActive) {
      return;
    }

    const container = containerRef.current;
    const track = trackRef.current;
    if (!container || !track || items.length === 0) {
      return;
    }

    const clampedThreshold = Math.max(1, Math.min(45, centerThresholdPct));
    const startPct = 50 + clampedThreshold;
    const endPct = 50 - clampedThreshold;

    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(container);
      const itemElements = q('[data-track-item]') as HTMLElement[];

      if (itemElements.length <= 1) {
        gsap.set(track, { x: 0 });
        setActiveSafe(0);
        return;
      }

      const syncContainerWidth = () => {
        container.style.setProperty('--cap-hst-cw', `${container.clientWidth}px`);
      };
      syncContainerWidth();

      const getMaxScroll = () => Math.max(0, track.scrollWidth - container.clientWidth);
      const totalSegments = Math.max(1, itemElements.length - 1);

      const horizontalTween = gsap.to(track, {
        x: () => -getMaxScroll(),
        ease: 'none',
        scrollTrigger: {
          id: scrollTriggerId,
          trigger: container,
          start: 'top top',
          end: () => `+=${Math.max(getMaxScroll(), 1)}`,
          pin: true,
          scrub,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const p = clamp01(self.progress);
            const scaled = p * totalSegments;
            const computedIdx = Math.min(
              itemElements.length - 1,
              Math.max(0, Math.round(scaled))
            );

            if (p <= 0.001) {
              setActiveSafe(0);
            } else if (p >= 0.999) {
              setActiveSafe(itemElements.length - 1);
            } else {
              setActiveSafe(computedIdx);
            }

            // Emit only when scroll progress actually changes so manual idle cycling stays intact.
            if (Math.abs(p - lastScrollProgressRef.current) > 0.0001) {
              lastScrollProgressRef.current = p;
              const localProgress = clamp01(scaled - computedIdx + 0.5);
              onScrollProgressRef.current?.(p, computedIdx, localProgress);
            }
          },
        },
      });

      itemElements.forEach((itemEl, index) => {
        ScrollTrigger.create({
          trigger: itemEl,
          containerAnimation: horizontalTween,
          horizontal: true,
          start: `center ${startPct}%`,
          end: `center ${endPct}%`,
          onEnter: () => setActiveSafe(index),
          onEnterBack: () => setActiveSafe(index),
          onToggle: (self) => {
            if (self.isActive) {
              setActiveSafe(index);
            }
          },
        });
      });

      setActiveSafe(0);
    }, container);

    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        container.style.setProperty('--cap-hst-cw', `${container.clientWidth}px`);
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          ScrollTrigger.refresh();
        }, 80);
      });
      observer.observe(container);
    }

    return () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      observer?.disconnect();
      ctx.revert();
    };
  }, [
    isDeterministic,
    isReducedMotionActive,
    scrollTriggerId,
    items.length,
    scrub,
    itemGapPx,
    centerThresholdPct,
    setActiveSafe,
  ]);

  const handleItemSelect = useCallback(
    (item: SpotlightTrackItem, index: number) => {
      if (isReducedMotionActive) {
        setActiveSafe(index);
      }
      onItemClick?.(item, index);
    },
    [isReducedMotionActive, onItemClick, setActiveSafe]
  );

  const verticalSafePadding = Math.max(40, Math.ceil(liftOffsetPx + 24));
  const motionTiming = isDeterministic
    ? 'none'
    : 'transform 560ms cubic-bezier(0.2, 0, 0, 1), opacity 420ms cubic-bezier(0.2, 0, 0, 1)';
  const bracketTiming = isDeterministic
    ? 'none'
    : 'opacity 320ms cubic-bezier(0.2, 0, 0, 1), transform 420ms cubic-bezier(0.2, 0, 0, 1)';

  return (
    <div
      ref={containerRef}
      data-cap-hst-scope=""
      data-cap-component="HorizontalSpotlightTrack"
      data-cap-tier="tier-2-kinetic"
      className={className}
      style={
        {
          position: 'relative',
          width: '100%',
          minHeight: isReducedMotionActive ? 'auto' : '100vh',
          display: 'flex',
          alignItems: 'center',
          backgroundColor: 'var(--cap-bg-void)',
          color: 'var(--cap-text-primary)',
          overflow: 'hidden',
          ['--cap-hst-card-w' as string]: 'clamp(280px, 78vw, 320px)',
          ...style,
        } as React.CSSProperties
      }
    >
      <style>{`
        @media (min-width: 768px) {
          [data-cap-hst-scope] {
            --cap-hst-card-w: clamp(320px, 32vw, 420px) !important;
          }
        }
        [data-cap-hst-scope] [data-cap-hst-scroller]::-webkit-scrollbar {
          height: 4px;
        }
        [data-cap-hst-scope] [data-cap-hst-scroller]::-webkit-scrollbar-track {
          background: transparent;
        }
        [data-cap-hst-scope] [data-cap-hst-scroller]::-webkit-scrollbar-thumb {
          background: var(--cap-border-hairline);
          border-radius: 0px;
        }
        [data-cap-hst-scope] [data-track-item]:focus-visible {
          outline: 1px solid var(--cap-accent-primary);
          outline-offset: 8px;
        }
      `}</style>

      <div
        data-cap-hst-scroller=""
        style={{
          width: '100%',
          overflowX: isReducedMotionActive ? 'auto' : 'visible',
          overflowY: 'visible',
          scrollSnapType: isReducedMotionActive ? 'x mandatory' : 'none',
          paddingTop: `${topOverlay ? Math.max(verticalSafePadding, 132) : verticalSafePadding}px`,
          paddingBottom: `${bottomOverlay ? Math.max(verticalSafePadding, 112) : verticalSafePadding}px`,
        }}
      >
        <div
          ref={trackRef}
          role="list"
          aria-label="Horizontal spotlight track"
          style={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            width: 'max-content',
            gap: `${itemGapPx}px`,
            paddingLeft:
              'calc((var(--cap-hst-cw, 100vw) / 2) - (var(--cap-hst-card-w) / 2))',
            paddingRight:
              'calc((var(--cap-hst-cw, 100vw) / 2) - (var(--cap-hst-card-w) / 2))',
            willChange: isReducedMotionActive ? 'auto' : 'transform',
          }}
        >
          {items.map((item, index) => {
            const isActive = index === activeIndex;
            const cardTransform = isReducedMotionActive
              ? 'translate3d(0, 0, 0) scale(1)'
              : isActive
                ? `translate3d(0, -${liftOffsetPx}px, 0) scale(${activeScale})`
                : 'translate3d(0, 0, 0) scale(1)';
            const bracketOpacity = isActive ? 1 : 0;
            const bracketShift = isActive ? 0 : 6;

            return (
              <article
                key={item.id}
                role="listitem"
                data-track-item=""
                data-dish-id={item.id}
                data-active={isActive ? 'true' : 'false'}
                aria-current={isActive ? 'true' : undefined}
                tabIndex={0}
                onClick={() => handleItemSelect(item, index)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    handleItemSelect(item, index);
                  }
                }}
                style={{
                  position: 'relative',
                  flex: '0 0 var(--cap-hst-card-w)',
                  width: 'var(--cap-hst-card-w)',
                  scrollSnapAlign: isReducedMotionActive ? 'center' : undefined,
                  cursor: onItemClick || isReducedMotionActive ? 'pointer' : 'default',
                  zIndex: isActive ? 15 : 1,
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    transform: cardTransform,
                    opacity: isActive ? 1 : 0.5,
                    transition: motionTiming,
                    transformOrigin: 'center center',
                    willChange: isReducedMotionActive ? 'auto' : 'transform, opacity',
                  }}
                >
                  {hideDefaultChrome ? (
                    renderItem ? renderItem(item, isActive, index) : null
                  ) : (
                    <>
                      {/* 4 Corner Reticle Brackets */}
                      <span
                        aria-hidden="true"
                        style={{
                          ...CORNER_BRACKET_BASE,
                          top: '-10px',
                          left: '-10px',
                          borderTop: '1px solid var(--cap-accent-primary)',
                          borderLeft: '1px solid var(--cap-accent-primary)',
                          opacity: bracketOpacity,
                          transform: `translate3d(-${bracketShift}px, -${bracketShift}px, 0)`,
                          transition: bracketTiming,
                        }}
                      />
                      <span
                        aria-hidden="true"
                        style={{
                          ...CORNER_BRACKET_BASE,
                          top: '-10px',
                          right: '-10px',
                          borderTop: '1px solid var(--cap-accent-primary)',
                          borderRight: '1px solid var(--cap-accent-primary)',
                          opacity: bracketOpacity,
                          transform: `translate3d(${bracketShift}px, -${bracketShift}px, 0)`,
                          transition: bracketTiming,
                        }}
                      />
                      <span
                        aria-hidden="true"
                        style={{
                          ...CORNER_BRACKET_BASE,
                          bottom: '-10px',
                          left: '-10px',
                          borderBottom: '1px solid var(--cap-accent-primary)',
                          borderLeft: '1px solid var(--cap-accent-primary)',
                          opacity: bracketOpacity,
                          transform: `translate3d(-${bracketShift}px, ${bracketShift}px, 0)`,
                          transition: bracketTiming,
                        }}
                      />
                      <span
                        aria-hidden="true"
                        style={{
                          ...CORNER_BRACKET_BASE,
                          bottom: '-10px',
                          right: '-10px',
                          borderBottom: '1px solid var(--cap-accent-primary)',
                          borderRight: '1px solid var(--cap-accent-primary)',
                          opacity: bracketOpacity,
                          transform: `translate3d(${bracketShift}px, ${bracketShift}px, 0)`,
                          transition: bracketTiming,
                        }}
                      />

                      <div
                        style={{
                          position: 'relative',
                          aspectRatio: '4 / 5',
                          width: '100%',
                          border: `1px solid ${
                            isActive
                              ? 'var(--cap-accent-primary)'
                              : 'var(--cap-border-hairline)'
                          }`,
                          backgroundColor: 'var(--cap-bg-void)',
                          overflow: 'hidden',
                          transition: isDeterministic
                            ? 'none'
                            : 'border-color 320ms ease',
                        }}
                      >
                        {renderItem ? (
                          renderItem(item, isActive, index)
                        ) : item.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            loading="lazy"
                            style={{
                              display: 'block',
                              width: '100%',
                              height: '100%',
                              objectFit: 'cover',
                            }}
                          />
                        ) : null}
                      </div>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
      {topOverlay ? (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 30,
          }}
        >
          {topOverlay}
        </div>
      ) : null}

      {bottomOverlay ? (
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 30,
          }}
        >
          {bottomOverlay}
        </div>
      ) : null}
    </div>
  );
};

export default HorizontalSpotlightTrack;
