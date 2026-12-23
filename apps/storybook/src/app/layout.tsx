import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'NexLedger Docs — Architecture, Supabase & Product Guide',
    template: '%s · NexLedger Docs',
  },
  description:
    'Complete documentation for NexLedger — a multi-entity, multi-currency ERP and workforce operations platform built with Next.js, Expo, Supabase and PostgreSQL.',
  icons: {
    icon: [
      { url: '/favicon.png', type: 'image/png', sizes: '64x64' },
      { url: '/icon.png', type: 'image/png', sizes: '512x512' },
    ],
    shortcut: '/favicon.png',
    apple: [{ url: '/apple-icon.png', type: 'image/png', sizes: '512x512' }],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
