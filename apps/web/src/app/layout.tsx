import type { Metadata } from 'next';
import { Providers } from '@/components/providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'NexLedger — Multi-Entity Finance & Workforce ERP',
  description:
    'Multi-entity, multi-currency ERP and field workforce operations platform with double-entry accounting, UAE VAT reporting and automated approvals.',
  icons: {
    icon: [
      { url: '/favicon.png', type: 'image/png', sizes: '64x64' },
      { url: '/icon.png', type: 'image/png', sizes: '512x512' },
    ],
    shortcut: '/favicon.png',
    apple: [{ url: '/apple-icon.png', type: 'image/png', sizes: '512x512' }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
