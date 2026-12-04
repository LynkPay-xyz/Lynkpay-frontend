import type { Metadata } from 'next';
import { Page } from '@/components/ui/primitives';
import { SendForm } from '@/features/payments/components/send-form';

export const metadata: Metadata = { title: 'Send a payment' };

export default function SendPage() {
  return <Page title="Send a payment" subtitle="Create a private claim link for a Stellar payment."><SendForm /></Page>;
}
