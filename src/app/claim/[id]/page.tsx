import type { Metadata } from 'next';
import { Page } from '@/components/ui/primitives';
import { ClaimPageContent } from '@/features/claims/components/claim-page';

export const metadata: Metadata = { title: 'Claim a payment', robots: { index: false, follow: false } };

export default async function ClaimPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Page title="Claim a payment" subtitle="Review the payment and receive it in your Stellar wallet."><ClaimPageContent key={id} id={id.toLowerCase()} /></Page>;
}
