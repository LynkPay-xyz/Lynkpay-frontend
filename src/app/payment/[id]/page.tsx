import type { Metadata } from 'next';
import { Page } from '@/components/ui/primitives';
import { PaymentPageContent } from '@/features/payments/components/payment-page';

export const metadata: Metadata = { title: 'Payment details', robots: { index: false, follow: false } };

export default async function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Page title="Payment details" subtitle="Track settlement and share your private payment link."><PaymentPageContent key={id} id={id.toLowerCase()} /></Page>;
}
