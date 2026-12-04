import { Card, Detail, Status } from '@/components/ui/primitives';
import { assetById, explorerTransaction, networkLabel } from '@/config/deployment';
import type { Payment } from '@/lib/api-client';
import { fromUnits } from '../schemas';

export function TransactionLink({ hash }: { hash?: string | null }) {
  const href = explorerTransaction(hash);
  if (!hash) return <span>Unavailable</span>;
  return href ? <a className="break-all underline" href={href} target="_blank" rel="noreferrer">{hash}</a> : <span className="break-all">{hash}</span>;
}

function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const days = Math.floor(minutes / 1440);
  if (days) return `${days}d ${Math.floor(minutes % 1440 / 60)}h`;
  if (minutes >= 60) return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  if (minutes) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}

export function PaymentDetails({ payment, closeTime }: { payment: Payment; closeTime?: number }) {
  const asset = assetById(payment.asset);
  const remaining = closeTime === undefined ? null : payment.expiry - closeTime;
  const status = payment.status === 'pending' && remaining !== null && remaining <= 0 ? 'expired' : payment.status;
  return <Card>
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-sm text-[var(--muted)]">{networkLabel}</p>
      <p className="mt-1 break-all text-3xl font-bold tracking-tight">{fromUnits(payment.amount)} {asset?.label ?? 'units'}</p></div>
      <Status value={status} />
    </div>
    <dl>
      <Detail label="Asset contract">{payment.asset}</Detail>
      <Detail label="Payment ID">{payment.id}</Detail>
      <Detail label="Sender">{payment.sender}</Detail>
      <Detail label="Expiry"><time dateTime={new Date(payment.expiry * 1000).toISOString()}>{new Date(payment.expiry * 1000).toUTCString()}</time>{status === 'pending' && remaining !== null && ` · ${duration(remaining)} remaining`}</Detail>
      {payment.creation_transaction_hash && <Detail label="Creation transaction"><TransactionLink hash={payment.creation_transaction_hash} /></Detail>}
      {payment.claim_transaction_hash && <Detail label="Claim transaction"><TransactionLink hash={payment.claim_transaction_hash} /></Detail>}
      {payment.refund_transaction_hash && <Detail label="Refund transaction"><TransactionLink hash={payment.refund_transaction_hash} /></Detail>}
    </dl>
  </Card>;
}
