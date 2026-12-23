'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';
import { splitTitleByKeyword } from '@/types/editorial';
import { cn } from '@/lib/utils';

interface ScrollPartingHeadlineProps {
  title: string;
  italicKeyword?: string;
  /** Optional external section ref driving useScroll; falls back to an internal wrapper ref. */
  targetRef?: React.RefObject<HTMLElement | null>;
  /** Maximum horizontal displacement (px) per word on wide desktop. Auto-clamped on mobile/tablet. */
  maxPushPx?: number;
  className?: string;
  as?: 'h1' | 'h2';
  dataDesignTextToken?: string;
}

interface WordToken {
  text: string;
  isItalic: boolean;
  dir: -1 | 1;
}

const CJK_REGEX = /[\u4e00-\u9fff]/;
const PUNCT_ONLY_REGEX = /^[\s,，、。：；！？·—–\-&]+$/;

function chunkCjkFallback(text: string): string[] {
  const chars = Array.from(text.trim());
  if (chars.length <= 2) return chars.length ? [chars.join('')] : [];
  const targetSize = chars.length <= 5 ? 2 : chars.length <= 9 ? 3 : 4;
  const chunks: string[] = [];
  for (let i = 0; i < chars.length; i += targetSize) {
    chunks.push(chars.slice(i, i + targetSize).join(''));
  }
  // Avoid an orphan 1-char trailing chunk by merging it into the previous chunk
  if (chunks.length > 1 && Array.from(chunks[chunks.length - 1]).length === 1) {
    const last = chunks.pop()!;
    chunks[chunks.length - 1] += last;
  }
  return chunks;
}

function segmentTextToTokens(text: string, isCjk: boolean): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (!isCjk) {
    return trimmed.split(/\s+/).filter(Boolean);
  }

  let rawTokens: string[] = [];
  const IntlWithSegmenter = Intl as typeof Intl & {
    Segmenter?: new (
      locale?: string,
      options?: { granularity?: 'grapheme' | 'word' | 'sentence' }
    ) => { segment(input: string): Iterable<{ segment: string; isWordLike?: boolean }> };
  };

  if (typeof IntlWithSegmenter.Segmenter === 'function') {
    const segmenter = new IntlWithSegmenter.Segmenter('zh-CN', {
      granularity: 'word',
    });
    for (const part of segmenter.segment(trimmed)) {
      const seg = part.segment.trim();
      if (!seg) continue;
      if (PUNCT_ONLY_REGEX.test(seg) && rawTokens.length > 0) {
        rawTokens[rawTokens.length - 1] += seg;
      } else {
        rawTokens.push(seg);
      }
    }
  } else {
    rawTokens = chunkCjkFallback(trimmed);
  }

  // If Intl.Segmenter returned a single long token (or empty), split it balanced for smooth parting
  if (rawTokens.length === 1 && Array.from(rawTokens[0]).length >= 4) {
    return chunkCjkFallback(rawTokens[0]);
  }
  return rawTokens;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const PROGRESS_STOPS = [0, 0.12, 0.24, 0.36, 0.5, 0.64, 0.76, 0.88, 1];

function envelopeAt(p: number): number {
  if (p <= 0.12 || p >= 0.88) return 0;
  if (p < 0.36) return smoothstep(0.12, 0.36, p);
  if (p <= 0.64) return 1;
  return 1 - smoothstep(0.64, 0.88, p);
}

const ENVELOPE_VALUES = PROGRESS_STOPS.map(envelopeAt);

interface PartingWordProps {
  token: WordToken;
  scrollYProgress: MotionValue<number>;
  pushPx: number;
  reducedMotion: boolean;
}

function PartingWord({
  token,
  scrollYProgress,
  pushPx,
  reducedMotion,
}: PartingWordProps) {
  const targetOffset = reducedMotion ? 0 : token.dir * pushPx;
  const outputRange = ENVELOPE_VALUES.map((v) => v * targetOffset);
  const rawX = useTransform(scrollYProgress, PROGRESS_STOPS, outputRange);
  const springX = useSpring(rawX, {
    stiffness: 190,
    damping: 30,
    mass: 0.35,
  });

  const content = token.isItalic ? <em>{token.text}</em> : token.text;

  return (
    <motion.span
      style={{ x: reducedMotion ? 0 : springX }}
      className="inline-block will-change-transform py-[0.06em]"
    >
      {content}
    </motion.span>
  );
}

/**
 * Vertical bowl-pass parting headline powered strictly by motion/react
 * (useScroll + useTransform + useSpring per word, zero React setState on scroll).
 * Uniform per-half displacement preserves exact word spacing, Vietnamese stacked
 * diacritics, and italicKeyword <em> emphasis without viewport edge clipping.
 */
export function ScrollPartingHeadline({
  title,
  italicKeyword,
  targetRef,
  maxPushPx = 56,
  className,
  as: HeadingTag = 'h2',
  dataDesignTextToken = 'display-hero',
}: ScrollPartingHeadlineProps) {
  const localRef = useRef<HTMLDivElement>(null);
  const reducedMotion = Boolean(useReducedMotion());
  const [safePushPx, setSafePushPx] = useState(Math.min(maxPushPx, 48));

  useEffect(() => {
    const updatePush = () => {
      const vw = window.innerWidth || 1280;
      const clamped = vw < 640 ? 14 : vw < 1024 ? 32 : Math.min(maxPushPx, 96);
      setSafePushPx(clamped);
    };
    updatePush();
    window.addEventListener('resize', updatePush);
    return () => window.removeEventListener('resize', updatePush);
  }, [maxPushPx]);

  const { scrollYProgress } = useScroll({
    target: targetRef ?? localRef,
    offset: ['start end', 'end start'],
  });

  const isCjk = useMemo(() => CJK_REGEX.test(title), [title]);

  const tokens = useMemo<WordToken[]>(() => {
    const { before, italic, after } = splitTitleByKeyword(title, italicKeyword);
    const segments: Array<{ text: string; isItalic: boolean }> = [
      { text: before, isItalic: false },
      { text: italic, isItalic: true },
      { text: after, isItalic: false },
    ];

    const flat: Array<{ text: string; isItalic: boolean }> = [];
    for (const seg of segments) {
      const parts = segmentTextToTokens(seg.text, isCjk);
      for (const part of parts) {
        flat.push({ text: part, isItalic: seg.isItalic });
      }
    }

    const total = flat.length;
    const mid = Math.ceil(total / 2);

    return flat.map((item, idx) => ({
      text: item.text,
      isItalic: item.isItalic,
      dir: idx < mid ? -1 : 1,
    }));
  }, [title, italicKeyword, isCjk]);

  return (
    <div ref={localRef} className="w-full overflow-x-clip px-6 sm:px-10 md:px-16">
      <HeadingTag
        data-design-text-token={dataDesignTextToken}
        className={cn(
          'font-display font-normal tracking-[-0.02em] text-cream text-center text-balance',
          'text-[clamp(1.65rem,4.2vw,4.1rem)] leading-[1.18] py-[0.08em]',
          'flex flex-wrap items-baseline justify-center gap-y-[0.08em]',
          isCjk ? 'gap-x-[0.06em]' : 'gap-x-[0.3em]',
          className
        )}
      >
        {tokens.map((token, idx) => (
          <PartingWord
            key={`${token.text}-${idx}`}
            token={token}
            scrollYProgress={scrollYProgress}
            pushPx={safePushPx}
            reducedMotion={reducedMotion}
          />
        ))}
      </HeadingTag>
    </div>
  );
}
