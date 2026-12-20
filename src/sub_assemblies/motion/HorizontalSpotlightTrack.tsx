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
  label: string; // VD: "TEMP", "CAL", "FOV"
  value: string; // VD: "64°C", "420", "35MM"
}

export interface SpotlightTrackItem {
  id: string;
  code: string; // VD: "01", "02"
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
  scrub?: boolean | number; // Mặc định: 0.6
  liftOffsetPx?: number; // Mặc định: 28
  activeScale?: number; // Mặc định: 1.05
  itemGapPx?: number; // Mặc định: 48
  centerThresholdPct?: number; // Mặc định: 12 (start: center 62%, end: center 38%)
  reducedMotion?: boolean;
  onActiveChange?: (index: number, item: SpotlightTrackItem) => void;
  onItemClick?: (item: SpotlightTrackItem, index: number) => void;
  renderItem?: (item: SpotlightTrackItem, isActive: boolean, index: number) => React.ReactNode;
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
  scrub = 0.6,
  liftOffsetPx = 28,
  activeScale = 1.05,
  itemGapPx = 48,
  centerThresholdPct = 12,
  reducedMotion,
  onActiveChange,
  onItemClick,
  renderItem,
  className,
  style,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const pausedTimelineRef = useRef<gsap.core.Timeline | null>(null);

  const itemsRef = useRef(items);
  const onActiveChangeRef = useRef(onActiveChange);
  const lastActiveRef = useRef(-1);

  itemsRef.current = items;
  onActiveChangeRef.current = onActiveChange;

  const prefersReducedMotion = usePrefersReducedMotion();
  const isDeterministic = typeof progress === 'number' && Number.isFinite(progress);
  const isReducedMotionActive =
    reducedMotion === true || (reducedMotion === undefined && prefersReducedMotion && !isDeterministic);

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

  // Clamp active index if items array shrinks.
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

  const computeClosestIndexFromProgress = useCallback((clampedProgress: number): number => {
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
  }, []);

  // Build deterministic paused timeline (Remotion safe — no ScrollTrigger).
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

      const getMaxScroll = () => Math.max(0, track.scrollWidth - container.clientWidth);

      const horizontalTween = gsap.to(track, {
        x: () => -getMaxScroll(),
        ease: 'none',
        scrollTrigger: {
          trigger: container,
          start: 'top top',
          end: () => `+=${Math.max(getMaxScroll(), 1)}`,
          pin: true,
          scrub,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            // Keep edge items active at very start/end even on rapid flicks.
            if (self.progress <= 0.001) {
              setActiveSafe(0);
            } else if (self.progress >= 0.999) {
              setActiveSafe(itemElements.length - 1);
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

      // Initialize item 0 as active spotlight on initial mount.
      setActiveSafe(0);
    }, container);

    return () => {
      ctx.revert();
    };
  }, [
    isDeterministic,
    isReducedMotionActive,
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

  const verticalSafePadding = Math.max(56, Math.ceil(liftOffsetPx + 36));
  const motionTiming = isDeterministic
    ? 'none'
    : 'transform 560ms cubic-bezier(0.16, 1, 0.3, 1), opacity 420ms cubic-bezier(0.16, 1, 0.3, 1)';
  const bracketTiming = isDeterministic
    ? 'none'
    : 'opacity 320ms cubic-bezier(0.16, 1, 0.3, 1), transform 420ms cubic-bezier(0.16, 1, 0.3, 1)';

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
          backgroundColor: 'var(--cap-bg-void, #070708)',
          color: 'var(--cap-text-primary, #F5F5F7)',
          overflow: 'hidden',
          ['--cap-hst-card-w' as string]: 'clamp(260px, 28vw, 400px)',
          ...style,
        } as React.CSSProperties
      }
    >
      <style>{`
        [data-cap-hst-scope] [data-cap-hst-scroller]::-webkit-scrollbar {
          height: 4px;
        }
        [data-cap-hst-scope] [data-cap-hst-scroller]::-webkit-scrollbar-track {
          background: transparent;
        }
        [data-cap-hst-scope] [data-cap-hst-scroller]::-webkit-scrollbar-thumb {
          background: var(--cap-border-hairline, rgba(255, 255, 255, 0.12));
          border-radius: 999px;
        }
        [data-cap-hst-scope] [data-track-item]:focus-visible {
          outline: 1px solid var(--cap-accent-primary, #8B6EFF);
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
          paddingTop: `${verticalSafePadding}px`,
          paddingBottom: `${verticalSafePadding}px`,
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
            paddingLeft: 'calc(50vw - (var(--cap-hst-card-w) / 2))',
            paddingRight: 'calc(50vw - (var(--cap-hst-card-w) / 2))',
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
                  zIndex: isActive ? 10 : 1,
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    transform: cardTransform,
                    opacity: isActive ? 1 : 0.65,
                    transition: motionTiming,
                    transformOrigin: 'center center',
                    willChange: isReducedMotionActive ? 'auto' : 'transform, opacity',
                  }}
                >
                  {/* 4 Corner Reticle Brackets (12x12px, 1px hairline accent) */}
                  <span
                    aria-hidden="true"
                    style={{
                      ...CORNER_BRACKET_BASE,
                      top: '-10px',
                      left: '-10px',
                      borderTop: '1px solid var(--cap-accent-primary, #8B6EFF)',
                      borderLeft: '1px solid var(--cap-accent-primary, #8B6EFF)',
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
                      borderTop: '1px solid var(--cap-accent-primary, #8B6EFF)',
                      borderRight: '1px solid var(--cap-accent-primary, #8B6EFF)',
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
                      borderBottom: '1px solid var(--cap-accent-primary, #8B6EFF)',
                      borderLeft: '1px solid var(--cap-accent-primary, #8B6EFF)',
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
                      borderBottom: '1px solid var(--cap-accent-primary, #8B6EFF)',
                      borderRight: '1px solid var(--cap-accent-primary, #8B6EFF)',
                      opacity: bracketOpacity,
                      transform: `translate3d(${bracketShift}px, ${bracketShift}px, 0)`,
                      transition: bracketTiming,
                    }}
                  />

                  {/* Card Frame */}
                  <div
                    style={{
                      position: 'relative',
                      aspectRatio: '4 / 5',
                      width: '100%',
                      border: `1px solid ${
                        isActive
                          ? 'var(--cap-accent-primary, #8B6EFF)'
                          : 'var(--cap-border-hairline, rgba(255, 255, 255, 0.12))'
                      }`,
                      backgroundColor: 'var(--cap-bg-void, #070708)',
                      overflow: 'hidden',
                      transition: isDeterministic ? 'none' : 'border-color 320ms ease',
                    }}
                  >
                    {renderItem ? (
                      renderItem(item, isActive, index)
                    ) : item.videoUrl ? (
                      <video
                        src={item.videoUrl}
                        poster={item.imageUrl}
                        muted
                        loop
                        playsInline
                        autoPlay={isActive && !isReducedMotionActive && !isDeterministic}
                        style={{
                          display: 'block',
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                        }}
                      />
                    ) : item.imageUrl ? (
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
                    ) : (
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontFamily:
                            'var(--cap-font-mono, ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace)',
                          fontSize: '12px',
                          letterSpacing: '0.16em',
                          color: 'var(--cap-text-secondary, rgba(255, 255, 255, 0.65))',
                        }}
                      >
                        {item.code}
                      </div>
                    )}

                    {item.tag ? (
                      <span
                        style={{
                          position: 'absolute',
                          top: '12px',
                          left: '12px',
                          padding: '4px 8px',
                          fontSize: '10px',
                          lineHeight: 1,
                          letterSpacing: '0.12em',
                          textTransform: 'uppercase',
                          fontFamily:
                            'var(--cap-font-mono, ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace)',
                          color: 'var(--cap-text-primary, #F5F5F7)',
                          border: '1px solid var(--cap-border-hairline, rgba(255, 255, 255, 0.12))',
                          backgroundColor: 'var(--cap-bg-void, #070708)',
                        }}
                      >
                        {item.tag}
                      </span>
                    ) : null}
                  </div>

                  {/* HUD Telemetry Panel */}
                  <div
                    data-cap-hud-panel=""
                    style={{
                      marginTop: '14px',
                      paddingTop: '10px',
                      borderTop: '1px solid var(--cap-border-hairline, rgba(255, 255, 255, 0.12))',
                      opacity: isActive ? 1 : 0.45,
                      transform: isActive || isReducedMotionActive ? 'translate3d(0, 0, 0)' : 'translate3d(0, 6px, 0)',
                      transition: bracketTiming,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'baseline',
                        justifyContent: 'space-between',
                        gap: '12px',
                      }}
                    >
                      <span
                        style={{
                          fontFamily:
                            'var(--cap-font-mono, ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace)',
                          fontSize: '11px',
                          letterSpacing: '0.14em',
                          fontVariantNumeric: 'tabular-nums',
                          color: isActive
                            ? 'var(--cap-accent-primary, #8B6EFF)'
                            : 'var(--cap-text-secondary, rgba(255, 255, 255, 0.65))',
                        }}
                      >
                        [{item.code}]
                      </span>
                      <h3
                        style={{
                          margin: 0,
                          flex: 1,
                          fontSize: '15px',
                          fontWeight: 500,
                          lineHeight: 1.25,
                          letterSpacing: '0.01em',
                          color: 'var(--cap-text-primary, #F5F5F7)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {item.title}
                      </h3>
                    </div>

                    {item.subtitle ? (
                      <p
                        style={{
                          margin: '4px 0 0',
                          fontSize: '12px',
                          lineHeight: 1.4,
                          color: 'var(--cap-text-secondary, rgba(255, 255, 255, 0.65))',
                        }}
                      >
                        {item.subtitle}
                      </p>
                    ) : null}

                    {item.hudSpecs && item.hudSpecs.length > 0 ? (
                      <dl
                        style={{
                          margin: '10px 0 0',
                          padding: 0,
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(76px, 1fr))',
                          gap: '8px 12px',
                          fontFamily:
                            'var(--cap-font-mono, ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace)',
                          fontVariantNumeric: 'tabular-nums',
                          opacity: isActive ? 1 : 0,
                          transition: bracketTiming,
                        }}
                      >
                        {item.hudSpecs.map((spec, specIndex) => (
                          <div
                            key={`${spec.label}-${specIndex}`}
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '2px',
                              borderLeft: '1px solid var(--cap-border-hairline, rgba(255, 255, 255, 0.12))',
                              paddingLeft: '8px',
                            }}
                          >
                            <dt
                              style={{
                                fontSize: '9px',
                                letterSpacing: '0.14em',
                                textTransform: 'uppercase',
                                color: 'var(--cap-text-secondary, rgba(255, 255, 255, 0.65))',
                              }}
                            >
                              {spec.label}
                            </dt>
                            <dd
                              style={{
                                margin: 0,
                                fontSize: '12px',
                                letterSpacing: '0.04em',
                                color: 'var(--cap-text-primary, #F5F5F7)',
                              }}
                            >
                              {spec.value}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default HorizontalSpotlightTrack;