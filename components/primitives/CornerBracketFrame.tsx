'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface CornerBracketFrameProps {
  children: React.ReactNode;
  className?: string;
}

export function CornerBracketFrame({
  children,
  className,
}: CornerBracketFrameProps) {
  return (
    <div className={cn('corner-brackets', className)}>
      <div className="bracket-bottom" aria-hidden="true" />
      {children}
    </div>
  );
}
