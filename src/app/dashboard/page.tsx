import type { Metadata } from 'next';
import { Page } from '@/components/ui/primitives';
import { Dashboard } from '@/features/payments/components/dashboard';

export const metadata: Metadata = { title: 'Dashboard' };

export default function DashboardPage() {
  return <Page wide title="Dashboard" subtitle="View Stellar payment activity recorded for this wallet on this device."><Dashboard /></Page>;
}
