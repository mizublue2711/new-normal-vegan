'use client';

import React from 'react';
import { UI_COPY } from '@/data/ui-copy';
import { useEditorialStore } from '@/store/useEditorialStore';
import { TelemetryTag } from '@/components/primitives/TelemetryTag';
import {
  InstagramLineIcon,
  LinkedInLineIcon,
  MailLineIcon,
  UnsplashLineIcon,
  type BotanicalIconProps,
} from '@/components/primitives/BotanicalIcons';

interface FooterContactLink {
  href: string;
  label: string;
  external?: boolean;
  Icon: React.ComponentType<BotanicalIconProps>;
}

const CONTACT_LINKS: FooterContactLink[] = [
  {
    href: 'mailto:mizu2711@gmail.com',
    label: 'mizu2711@gmail.com',
    Icon: MailLineIcon,
  },
  {
    href: 'https://www.instagram.com/new_normal_vegan_lala/',
    label: '@new_normal_vegan_lala',
    external: true,
    Icon: InstagramLineIcon,
  },
  {
    href: 'https://www.linkedin.com/in/thuy-thu-vu-271190/',
    label: 'LinkedIn',
    external: true,
    Icon: LinkedInLineIcon,
  },
  {
    href: 'https://unsplash.com/@mizu2711',
    label: '@mizu2711',
    external: true,
    Icon: UnsplashLineIcon,
  },
];

export function EditorialFooter() {
  const { lang } = useEditorialStore();
  const copy = UI_COPY[lang];

  const handleBackToTop = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="relative z-10 glass-corridor border-t border-moss/40 px-gutter-md md:px-gutter-lg pt-gutter-lg pb-24 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
      <div className="flex flex-wrap items-center gap-x-gutter-md gap-y-gutter-sm min-w-0">
        {CONTACT_LINKS.map((link, idx) => {
          const Icon = link.Icon;
          return (
            <React.Fragment key={link.href}>
              {idx > 0 ? (
                <span
                  aria-hidden="true"
                  className="hidden sm:block h-3 w-px bg-moss/40 shrink-0"
                />
              ) : null}
              <a
                href={link.href}
                target={link.external ? '_blank' : undefined}
                rel={link.external ? 'noopener noreferrer' : undefined}
                className="group inline-flex items-center gap-1.5 text-sage hover:text-chlorophyll transition-colors duration-150 motion-reduce:transition-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
              >
                <Icon
                  size={14}
                  className="text-sage/85 group-hover:text-chlorophyll shrink-0 transition-colors duration-150 motion-reduce:transition-none"
                />
                <TelemetryTag
                  tone="sage"
                  className="group-hover:text-chlorophyll transition-colors duration-150 motion-reduce:transition-none"
                >
                  {link.label}
                </TelemetryTag>
              </a>
            </React.Fragment>
          );
        })}
      </div>

      <a
        href="#hero-scrollytelling"
        onClick={handleBackToTop}
        className="whitespace-nowrap shrink-0 self-start sm:self-auto pt-gutter-xs sm:pt-0 border-t border-moss/35 sm:border-t-0 w-full sm:w-auto focus-visible:outline focus-visible:outline-1 focus-visible:outline-chlorophyll"
      >
        <TelemetryTag
          tone="cream"
          className="hover:text-chlorophyll transition-colors duration-150 motion-reduce:transition-none"
        >
          {copy.backToTop}
        </TelemetryTag>
      </a>
    </footer>
  );
}
