import React from 'react';
import { splitTitleByKeyword } from '@/types/editorial';

interface LocalizedTitleProps {
  title: string;
  italicKeyword?: string;
}

export function LocalizedTitle({ title, italicKeyword }: LocalizedTitleProps) {
  const { before, italic, after } = splitTitleByKeyword(title, italicKeyword);
  if (!italic) {
    return <>{title}</>;
  }
  return (
    <>
      {before}
      <em>{italic}</em>
      {after}
    </>
  );
}
