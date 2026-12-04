import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { Header } from '@/components/layout/header';

export const metadata: Metadata = {
  title: { default: 'LynkPay | Stellar payment links', template: '%s | LynkPay' },
  description: 'Send Stellar assets with a claimable payment link.',
  referrer: 'no-referrer',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body><Header />{children}</body></html>;
}
