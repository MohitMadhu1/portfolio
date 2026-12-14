import type { Metadata } from 'next';
import { Figtree, Rubik, Shantell_Sans } from 'next/font/google';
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
    <html lang="en" className={`${figtree.variable} ${rubik.variable} ${shantellSans.variable}`}>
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
