'use client';

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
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

type CachedFrameAsset = HTMLImageElement | ImageBitmap;

export interface AlphaSequenceCanvasProps {
  frames?: string[];
  frameCount?: number;
  getFrameUrl?: (index: number) => string;
  progress?: number; // 0.0 -> 1.0 (override ScrollTrigger)
  scrub?: boolean | number; // Default: 0.5
  pin?: boolean; // Default: true
  start?: string; // Default: 'top top'
  end?: string; // Default: '+=200%'
  objectFit?: 'contain' | 'cover'; // Default: 'contain'
  maxDpr?: number; // Default: 2
  concurrency?: number; // Parallel preload workers, default: 4
  priorityCount?: number; // Immediate priority preload batch from index 0, default: 1
  useImageBitmap?: boolean; // Default: false for mobile Safari memory safety
  showLoadingBar?: boolean; // Default: false
  reducedMotion?: boolean;
  staticFrameIndex?: number; // Frame displayed when reducedMotion is active
  onFrameChange?: (frameIndex: number, progress: number) => void;
  onLoadProgress?: (loaded: number, total: number) => void;
  overlaySlot?: (frameIndex: number, progress: number) => React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  canvasStyle?: React.CSSProperties;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function clampIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(total - 1, Math.max(0, Math.round(index)));
}

function disposeAsset(asset: CachedFrameAsset): void {
  if (
    typeof ImageBitmap !== 'undefined' &&
    asset instanceof ImageBitmap &&
    typeof asset.close === 'function'
  ) {
    asset.close();
  }
}

function getAssetDimensions(asset: CachedFrameAsset): { width: number; height: number } {
  if (typeof ImageBitmap !== 'undefined' && asset instanceof ImageBitmap) {
    return { width: asset.width, height: asset.height };
  }
  const img = asset as HTMLImageElement;
  return {
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
  };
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

async function decodeImageAsset(
  url: string,
  isCancelled: () => boolean,
  useImageBitmap: boolean
): Promise<CachedFrameAsset | null> {
  const img = new Image();
  img.decoding = 'async';
  img.src = url;

  await new Promise<void>((resolve, reject) => {
    if (img.complete && img.naturalWidth > 0) {
      resolve();
      return;
    }

    const handleLoad = () => {
      cleanup();
      resolve();
    };
    const handleError = () => {
      cleanup();
      reject(new Error(`Failed to load frame: ${url}`));
    };
    const cleanup = () => {
      img.removeEventListener('load', handleLoad);
      img.removeEventListener('error', handleError);
    };

    img.addEventListener('load', handleLoad);
    img.addEventListener('error', handleError);
  });

  if (typeof img.decode === 'function') {
    try {
      await img.decode();
    } catch {
      if (img.naturalWidth === 0) {
        return null;
      }
    }
  }

  if (isCancelled()) {
    return null;
  }

  if (useImageBitmap && typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(img);
      if (isCancelled()) {
        bitmap.close();
        return null;
      }
      return bitmap;
    } catch {
      return img;
    }
  }

  return img;
}

export const AlphaSequenceCanvas: React.FC<AlphaSequenceCanvasProps> = ({
  frames,
  frameCount,
  getFrameUrl,
  progress,
  scrub = 0.5,
  pin = true,
  start = 'top top',
  end = '+=200%',
  objectFit = 'contain',
  maxDpr = 2,
  concurrency = 4,
  priorityCount = 1,
  useImageBitmap = false,
  showLoadingBar = false,
  reducedMotion,
  staticFrameIndex = 0,
  onFrameChange,
  onLoadProgress,
  overlaySlot,
  className,
  style,
  canvasStyle,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const cacheRef = useRef<Map<number, CachedFrameAsset>>(new Map());
  const loadGenerationRef = useRef(0);
  const currentFrameRef = useRef(0);
  const currentProgressRef = useRef(0);
  const lastReportedFrameRef = useRef(-1);

  const onFrameChangeRef = useRef(onFrameChange);
  const onLoadProgressRef = useRef(onLoadProgress);
  const hasOverlayRef = useRef(Boolean(overlaySlot));
  const objectFitRef = useRef(objectFit);

  onFrameChangeRef.current = onFrameChange;
  onLoadProgressRef.current = onLoadProgress;
  hasOverlayRef.current = Boolean(overlaySlot);
  objectFitRef.current = objectFit;

  const prefersReducedMotion = usePrefersReducedMotion();
  const isDeterministic = typeof progress === 'number' && Number.isFinite(progress);
  const isReducedMotionActive =
    reducedMotion === true ||
    (reducedMotion === undefined && prefersReducedMotion && !isDeterministic);

  const resolvedFrames = useMemo<string[]>(() => {
    if (Array.isArray(frames) && frames.length > 0) {
      return frames;
    }
    if (
      typeof frameCount === 'number' &&
      frameCount > 0 &&
      typeof getFrameUrl === 'function'
    ) {
      const safeCount = Math.floor(frameCount);
      const list: string[] = new Array(safeCount);
      for (let i = 0; i < safeCount; i += 1) {
        list[i] = getFrameUrl(i);
      }
      return list;
    }
    return [];
  }, [frames, frameCount, getFrameUrl]);

  const framesSignature = useMemo(() => resolvedFrames.join('\u0000'), [resolvedFrames]);
  const stableFramesRef = useRef<string[]>(resolvedFrames);
  const lastSignatureRef = useRef<string>(framesSignature);
  if (lastSignatureRef.current !== framesSignature) {
    lastSignatureRef.current = framesSignature;
    stableFramesRef.current = resolvedFrames;
  }

  const totalFrames = resolvedFrames.length;

  const [loadState, setLoadState] = useState<{ loaded: number; total: number }>({
    loaded: 0,
    total: totalFrames,
  });
  const [overlayState, setOverlayState] = useState<{
    frameIndex: number;
    progress: number;
  }>({
    frameIndex: 0,
    progress: 0,
  });

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const findNearestCachedFrame = useCallback((targetIndex: number): CachedFrameAsset | null => {
    const cache = cacheRef.current;
    if (cache.size === 0) return null;

    const exact = cache.get(targetIndex);
    if (exact) return exact;

    const count = stableFramesRef.current.length;
    const maxDistance = Math.max(targetIndex, count - 1 - targetIndex, cache.size);

    for (let delta = 1; delta <= maxDistance; delta += 1) {
      const prev = cache.get(targetIndex - delta);
      if (prev) return prev;
      const next = cache.get(targetIndex + delta);
      if (next) return next;
    }

    const firstAvailable = cache.values().next().value;
    return firstAvailable ?? null;
  }, []);

  const drawFrame = useCallback(
    (targetIndex: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const cw = canvas.width;
      const ch = canvas.height;
      if (cw <= 0 || ch <= 0) return;

      // Always reset transform and clear buffer so transparent WebP frames never ghost.
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      const asset = findNearestCachedFrame(targetIndex);
      if (!asset) return;

      const { width: iw, height: ih } = getAssetDimensions(asset);
      if (iw <= 0 || ih <= 0) return;

      const fit = objectFitRef.current;
      const scale = fit === 'cover' ? Math.max(cw / iw, ch / ih) : Math.min(cw / iw, ch / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (cw - dw) * 0.5;
      const dy = (ch - dh) * 0.5;

      ctx.drawImage(asset, dx, dy, dw, dh);
    },
    [findNearestCachedFrame]
  );

  const commitFrame = useCallback(
    (nextFrame: number, nextProgress: number, forceDraw = false) => {
      const safeTotal = stableFramesRef.current.length;
      const clampedProgress = clamp01(nextProgress);
      const clampedFrame = safeTotal > 0 ? clampIndex(nextFrame, safeTotal) : 0;

      currentFrameRef.current = clampedFrame;
      currentProgressRef.current = clampedProgress;

      if (forceDraw || clampedFrame !== lastReportedFrameRef.current) {
        drawFrame(clampedFrame);
      }

      if (clampedFrame !== lastReportedFrameRef.current) {
        lastReportedFrameRef.current = clampedFrame;
        onFrameChangeRef.current?.(clampedFrame, clampedProgress);
        if (hasOverlayRef.current) {
          setOverlayState({ frameIndex: clampedFrame, progress: clampedProgress });
        }
      }
    },
    [drawFrame]
  );

  const clearCache = useCallback(() => {
    const cache = cacheRef.current;
    cache.forEach((asset) => disposeAsset(asset));
    cache.clear();
  }, []);

  // Progressive preload: frame 0 first paint, then priority batch (e.g. 36 frames), then background queue.
  useEffect(() => {
    const urls = stableFramesRef.current;
    const count = urls.length;
    const generation = loadGenerationRef.current + 1;
    loadGenerationRef.current = generation;

    const isCancelled = () => loadGenerationRef.current !== generation;

    clearCache();
    lastReportedFrameRef.current = -1;
    setLoadState({ loaded: 0, total: count });
    onLoadProgressRef.current?.(0, count);

    if (count === 0) {
      clearCanvas();
      return;
    }

    let loadedCount = 0;
    const safeConcurrency = Math.max(1, Math.min(12, Math.floor(concurrency || 4)));
    const safePriority = Math.max(1, Math.min(count, Math.floor(priorityCount || 1)));

    const reportLoaded = (frameIdx: number) => {
      loadedCount += 1;
      setLoadState({ loaded: loadedCount, total: count });
      onLoadProgressRef.current?.(loadedCount, count);

      if (frameIdx === currentFrameRef.current || frameIdx === 0 || loadedCount === 1) {
        drawFrame(currentFrameRef.current);
      }
    };

    const loadSingleFrame = async (index: number): Promise<void> => {
      if (isCancelled()) return;
      const url = urls[index];
      if (!url) {
        reportLoaded(index);
        return;
      }

      try {
        const asset = await decodeImageAsset(url, isCancelled, useImageBitmap);
        if (isCancelled()) {
          if (asset) disposeAsset(asset);
          return;
        }
        if (asset) {
          cacheRef.current.set(index, asset);
        }
      } catch {
        // Keep queue moving if an individual frame fails.
      }

      if (!isCancelled()) {
        reportLoaded(index);
      }
    };

    const runQueueRange = async (startIdx: number, endIdx: number) => {
      if (startIdx >= endIdx) return;
      let cursor = startIdx;
      const workerCount = Math.min(safeConcurrency, endIdx - startIdx);

      const workers = Array.from({ length: workerCount }, async () => {
        while (!isCancelled()) {
          const nextIdx = cursor;
          cursor += 1;
          if (nextIdx >= endIdx) return;
          await loadSingleFrame(nextIdx);
        }
      });

      await Promise.all(workers);
    };

    const runPreload = async () => {
      // Priority 1: frame 0 for immediate first paint.
      await loadSingleFrame(0);
      if (isCancelled() || count <= 1) return;

      // Priority 2: immediate head batch (e.g., first 36 frames of loop_360).
      if (safePriority > 1) {
        await runQueueRange(1, safePriority);
        if (isCancelled() || safePriority >= count) return;
      }

      // Priority 3: background-queue remaining frames (rest of loop_360 + falling).
      await runQueueRange(Math.max(1, safePriority), count);
    };

    void runPreload();

    return () => {
      loadGenerationRef.current += 1;
      clearCache();
    };
  }, [
    framesSignature,
    concurrency,
    priorityCount,
    useImageBitmap,
    clearCache,
    clearCanvas,
    drawFrame,
  ]);

  // Redraw when objectFit changes.
  useEffect(() => {
    drawFrame(currentFrameRef.current);
  }, [objectFit, drawFrame]);

  // Keep canvas backing store synchronized to container size * clamped DPR.
  useIsomorphicLayoutEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    const safeMaxDpr = Math.max(1, Math.min(4, maxDpr || 2));

    const updateCanvasSize = () => {
      const rect = stage.getBoundingClientRect();
      const dpr =
        typeof window !== 'undefined'
          ? Math.min(window.devicePixelRatio || 1, safeMaxDpr)
          : 1;
      const nextWidth = Math.max(1, Math.round(rect.width * dpr));
      const nextHeight = Math.max(1, Math.round(rect.height * dpr));

      if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
        canvas.width = nextWidth;
        canvas.height = nextHeight;
      }

      drawFrame(currentFrameRef.current);
    };

    updateCanvasSize();

    if (typeof ResizeObserver === 'undefined') {
      return;
    }

    const observer = new ResizeObserver(() => {
      updateCanvasSize();
    });
    observer.observe(stage);

    return () => {
      observer.disconnect();
    };
  }, [maxDpr, drawFrame]);

  // Deterministic mode & Reduced Motion mode (internal ScrollTrigger strictly disabled).
  useIsomorphicLayoutEffect(() => {
    if (!isDeterministic && !isReducedMotionActive) {
      return;
    }

    if (totalFrames === 0) {
      clearCanvas();
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    const ctx = gsap.context(() => {
      if (isReducedMotionActive) {
        const targetIndex = clampIndex(staticFrameIndex, totalFrames);
        const targetProgress = totalFrames > 1 ? targetIndex / (totalFrames - 1) : 0;
        commitFrame(targetIndex, targetProgress, true);
        return;
      }

      const clampedProgress = clamp01(progress as number);
      const playhead = { progress: 0 };
      const tl = gsap.timeline({ paused: true });
      tl.to(playhead, { progress: 1, duration: 1, ease: 'none' });
      tl.seek(clampedProgress * tl.duration());

      const deterministicProgress = clamp01(playhead.progress);
      const targetIndex = Math.round(deterministicProgress * (totalFrames - 1));
      commitFrame(targetIndex, deterministicProgress, true);
    }, container);

    return () => {
      ctx.revert();
    };
  }, [
    isDeterministic,
    isReducedMotionActive,
    progress,
    staticFrameIndex,
    totalFrames,
    commitFrame,
    clearCanvas,
  ]);

  // Scroll-driven GSAP ScrollTrigger mode (container-scoped, only when progress prop is omitted).
  useIsomorphicLayoutEffect(() => {
    if (isDeterministic || isReducedMotionActive) {
      return;
    }

    const container = containerRef.current;
    if (!container || totalFrames === 0) {
      return;
    }

    const ctx = gsap.context(() => {
      const playhead = { progress: 0 };

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: container,
          start,
          end,
          scrub,
          pin,
          invalidateOnRefresh: true,
        },
      });

      tl.to(playhead, {
        progress: 1,
        duration: 1,
        ease: 'none',
        onUpdate: () => {
          const p = clamp01(playhead.progress);
          const nextFrame = Math.round(p * (totalFrames - 1));
          commitFrame(nextFrame, p);
        },
      });

      commitFrame(0, 0, true);
    }, container);

    return () => {
      ctx.revert();
    };
  }, [
    isDeterministic,
    isReducedMotionActive,
    totalFrames,
    start,
    end,
    scrub,
    pin,
    commitFrame,
  ]);

  const loadPercent =
    loadState.total > 0
      ? Math.min(100, Math.round((loadState.loaded / loadState.total) * 100))
      : 0;
  const isLoading = loadState.total > 0 && loadState.loaded < loadState.total;

  return (
    <div
      ref={containerRef}
      className={className}
      data-cap-component="AlphaSequenceCanvas"
      data-cap-tier="tier-2-kinetic"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: '100%',
        backgroundColor: 'transparent',
        overflow: 'hidden',
        ...style,
      }}
    >
      <div
        ref={stageRef}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          minHeight: '100%',
        }}
      >
        <canvas
          ref={canvasRef}
          aria-label="Alpha image sequence canvas"
          style={{
            display: 'block',
            width: '100%',
            height: '100%',
            backgroundColor: 'transparent',
            pointerEvents: 'none',
            ...canvasStyle,
          }}
        />

        {overlaySlot ? (
          <div
            data-cap-overlay-slot
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
            }}
          >
            {overlaySlot(overlayState.frameIndex, overlayState.progress)}
          </div>
        ) : null}

        {showLoadingBar && isLoading ? (
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={loadPercent}
            aria-label="Sequence preload progress"
            style={{
              position: 'absolute',
              left: '24px',
              right: '24px',
              bottom: '24px',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                flex: 1,
                height: '2px',
                backgroundColor: 'var(--cap-border-hairline)',
                overflow: 'hidden',
                borderRadius: '0px',
              }}
            >
              <div
                style={{
                  width: `${loadPercent}%`,
                  height: '100%',
                  backgroundColor: 'var(--cap-accent-primary)',
                  transition: 'width 180ms ease-out',
                }}
              />
            </div>
            <span
              style={{
                fontSize: '11px',
                lineHeight: 1,
                letterSpacing: '0.08em',
                fontVariantNumeric: 'tabular-nums',
                color: 'var(--cap-text-secondary)',
                minWidth: '40px',
                textAlign: 'right',
              }}
            >
              {loadPercent}%
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default AlphaSequenceCanvas;
