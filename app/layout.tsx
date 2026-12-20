import type { Metadata } from 'next';
import {
  Architects_Daughter,
  Barlow,
  Barlow_Condensed,
  Figtree,
  Geist_Mono,
  Instrument_Sans,
  JetBrains_Mono,
  Patrick_Hand,
  Permanent_Marker,
  Playfair_Display,
  Rubik,
  Shantell_Sans,
  Space_Mono,
} from 'next/font/google';
import { CV } from '@/content/cv';
import './globals.css';

const figtree = Figtree({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  variable: '--font-figtree',
});

const rubik = Rubik({
  subsets: ['latin'],
  weight: ['600', '800'],
  variable: '--font-rubik',
});

const shantellSans = Shantell_Sans({
  subsets: ['latin'],
  weight: ['600'],
  variable: '--font-shantell',
});

// The companies' and projects' own typefaces, for their themed pages. Not preloaded: they
// are only fetched when one of those pages first uses them. (Font options must be literals.)
const playfair = Playfair_Display({ subsets: ['latin'], preload: false, display: 'swap', weight: ['400', '700', '800'], style: ['normal', 'italic'], variable: '--font-playfair' });
const barlowCond = Barlow_Condensed({ subsets: ['latin'], preload: false, display: 'swap', weight: ['700', '800'], style: ['normal', 'italic'], variable: '--font-barlow-cond' });
const barlow = Barlow({ subsets: ['latin'], preload: false, display: 'swap', weight: ['500', '700'], variable: '--font-barlow' });
const jetbrains = JetBrains_Mono({ subsets: ['latin'], preload: false, display: 'swap', weight: ['500', '700'], variable: '--font-jetbrains' });
const instrument = Instrument_Sans({ subsets: ['latin'], preload: false, display: 'swap', weight: ['400', '500', '600'], variable: '--font-instrument' });
const geistMono = Geist_Mono({ subsets: ['latin'], preload: false, display: 'swap', weight: ['400', '500'], variable: '--font-geist-mono' });
const architects = Architects_Daughter({ subsets: ['latin'], preload: false, display: 'swap', weight: '400', variable: '--font-architects' });
const patrickHand = Patrick_Hand({ subsets: ['latin'], preload: false, display: 'swap', weight: '400', variable: '--font-patrick' });
const marker = Permanent_Marker({ subsets: ['latin'], preload: false, display: 'swap', weight: '400', variable: '--font-marker' });
const spaceMono = Space_Mono({ subsets: ['latin'], preload: false, display: 'swap', weight: ['400', '700'], variable: '--font-mono' });
const BRAND_FONTS = [playfair, barlowCond, barlow, jetbrains, instrument, geistMono, architects, patrickHand, marker, spaceMono]
  .map((f) => f.variable)
  .join(' ');

/** Absolute base for share-preview images: set NEXT_PUBLIC_SITE_URL to the real domain. */
const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000');

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: `${CV.identity.shortName} · Portfolio`,
  description: `${CV.identity.tagline}. ${CV.careerObjective}`,
  openGraph: {
    title: `${CV.identity.shortName} · Walk the planet portfolio`,
    description: CV.identity.tagline,
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const personJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: CV.identity.name,
    email: `mailto:${CV.identity.email}`,
    telephone: CV.identity.phone,
    url: CV.identity.github,
    sameAs: [CV.identity.linkedin, CV.identity.github, CV.identity.leetcode],
    affiliation: {
      '@type': 'CollegeOrUniversity',
      name: CV.education.institution,
    },
    jobTitle: 'Software Engineer Intern',
  };

  return (
    <html lang="en" className={`${figtree.variable} ${rubik.variable} ${shantellSans.variable} ${BRAND_FONTS}`}>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}
