import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import AnalyticsConsent from '@/components/AnalyticsConsent';
import { ackSiteUrl } from '@/lib/paths';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const viewport: Viewport = {
  themeColor: '#08090a',
  colorScheme: 'dark',
};

export const metadata: Metadata = {
  metadataBase: new URL(ackSiteUrl),
  title: 'ACK Techs — Birlikte Üretiyoruz',
  description:
    'ACK Techs ekibi, ürünleri, hedefleri ve birlikte çalışma kültürü.',
  keywords: [
    'ACK Techs',
    'teknoloji ekibi',
    'ürün geliştirme',
    'yapay zekâ',
    'tasarım',
  ],
  openGraph: {
    siteName: 'ACK Techs',
    title: 'ACK Techs — Birlikte Üretiyoruz',
    description:
      'Fikirden çalışan ürüne. Ekibimizi, üretimlerimizi ve çalışma kültürümüzü keşfedin.',
    type: 'website',
    locale: 'tr_TR',
    images: [
      {
        url: '/og.png',
        width: 1200,
        height: 630,
        alt: 'ACK Techs — Birlikte Üretiyoruz',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ACK Techs — Birlikte Üretiyoruz',
    description:
      'Fikirden çalışan ürüne. Ekibimizi ve üretimlerimizi keşfedin.',
    images: ['/og.png'],
  },
  icons: {
    icon: [
      { url: '/favicon.png', type: 'image/png', sizes: '192x192' },
      { url: '/favicon.svg', type: 'image/svg+xml', sizes: 'any' },
    ],
    apple: '/favicon.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
        <AnalyticsConsent />
      </body>
    </html>
  );
}
