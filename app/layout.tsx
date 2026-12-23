import type { Metadata } from 'next';
import {
  Newsreader,
  Noto_Serif_SC,
  Noto_Sans_SC,
  JetBrains_Mono,
} from 'next/font/google';
import './globals.css';

const newsreader = Newsreader({
  subsets: ['latin', 'vietnamese'],
  weight: ['400'],
  style: ['normal', 'italic'],
  variable: '--font-newsreader',
  display: 'swap',
});

const notoSerifSC = Noto_Serif_SC({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-noto-serif-sc',
  display: 'swap',
});

const notoSansSC = Noto_Sans_SC({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-noto-sans-sc',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin', 'vietnamese'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'NEW NORMAL VEGAN — Botanical Noir Editorial',
  description:
    'A multilingual botanical noir editorial archive of 100% plant-based compositions photographed in darkness, featuring scrollytelling plating, daily field notes, an interactive dish corridor, and scalable recipes.',
  openGraph: {
    title: 'NEW NORMAL VEGAN — Botanical Noir Editorial',
    description:
      'One hundred percent plant-based compositions photographed in darkness, where roasted roots, wild mushrooms, and living herbs emerge from shadow.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NEW NORMAL VEGAN — Botanical Noir Editorial',
    description:
      'One hundred percent plant-based compositions photographed in darkness, where roasted roots, wild mushrooms, and living herbs emerge from shadow.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`dark scroll-smooth ${newsreader.variable} ${notoSerifSC.variable} ${notoSansSC.variable} ${jetbrainsMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="bg-abyss text-on-botanical antialiased selection:bg-chlorophyll selection:text-on-chlorophyll overflow-x-clip"
      >
        {children}
      </body>
    </html>
  );
}
