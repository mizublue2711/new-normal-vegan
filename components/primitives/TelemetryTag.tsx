'use client';

import React from 'react';
import { cn } from '@/lib/utils';

type TelemetryTone = 'cream' | 'sage' | 'chlorophyll';

interface TelemetryTagProps {
  children: React.ReactNode;
  tone?: TelemetryTone;
  className?: string;
  as?: 'span' | 'div' | 'p';
}

const TONE_CLASS: Record<TelemetryTone, string> = {
  cream: 'text-cream',
  sage: 'text-sage',
  chlorophyll: 'text-chlorophyll',
};

export function TelemetryTag({
  children,
  tone = 'sage',
  className,
  as: Component = 'span',
}: TelemetryTagProps) {
  return (
    <Component
      data-design-text-token="telemetry-tag"
      className={cn(
        'type-telemetry-tag whitespace-nowrap shrink-0',
        TONE_CLASS[tone],
        className
      )}
    >
      {children}
    </Component>
  );
}
