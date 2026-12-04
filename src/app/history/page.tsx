import type { Metadata } from 'next';
import { Page } from '@/components/ui/primitives';
import { PaymentHistory } from '@/features/payments/components/history';

export const metadata: Metadata = { title: 'Payment history' };

export default function HistoryPage() {
  return <Page wide title="Payment history" subtitle="Search up to 50 recent payments recorded for this wallet on this device."><PaymentHistory /></Page>;
}
