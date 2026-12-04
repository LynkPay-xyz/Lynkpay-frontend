'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/primitives';
import { SharePanel } from '@/features/qr/components/share-panel';
import { isId } from '@/lib/api-client';
import { useLedger, usePayment } from '../hooks/use-payment';
import { shareableUrl } from '../services/secrets';
import { PaymentDetails } from './payment-details';
import { RefundPanel } from './refund-panel';

export function PaymentPageContent({ id }: { id: string }) {
  const payment = usePayment(id);
  const ledger = useLedger(payment.data?.status === 'pending');
  if (!isId(id)) return <Notice error>This payment ID is invalid.</Notice>;
  if (payment.isPending) return <Notice>Loading live payment details…</Notice>;
  if (payment.isError) return <><Notice error>{payment.error.message}</Notice><Button variant="secondary" onClick={() => void payment.refetch()}>Check payment</Button></>;
  const pending = payment.data.status === 'pending';
  const unexpired = ledger.data === undefined || ledger.data.closeTime < payment.data.expiry;
  const url = pending && unexpired && typeof window !== 'undefined' ? shareableUrl(id, window.location.origin) : null;
  return <>
    <PaymentDetails payment={payment.data} closeTime={ledger.data?.closeTime} />
    {url && <SharePanel url={url} id={id} />}
    {pending && !url && unexpired && <Notice>The private link is available in the original send session. Use a copy you saved there to share it again.</Notice>}
    {pending && !unexpired && ledger.data && <RefundPanel id={id} closeTime={ledger.data.closeTime} refresh={() => payment.refetch()} />}
    <Button asChild variant="secondary"><Link href="/history">View payment history</Link></Button>
  </>;
}
