'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, Notice } from '@/components/ui/primitives';
import { networkPassphrase } from '@/config/deployment';
import { api } from '@/lib/api-client';
import { useWallet } from '@/store/wallet';
import { WalletPanel } from '@/features/wallet/components/wallet-panel';
import { TransactionFailed, TransactionPending, waitForConfirmation } from '@/features/transactions/services/confirmation';
import { submitRefund, type RefundAttempt } from '../services/refund';
import { TransactionLink } from './payment-details';

export function RefundPanel({ id, closeTime, refresh }: { id: string; closeTime: number; refresh: () => Promise<unknown> }) {
  const wallet = useWallet((state) => state.wallet);
  const [attempt, setAttempt] = useState<RefundAttempt>();
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const lock = useRef(false);

  async function refund() {
    if (!wallet || lock.current) return;
    lock.current = true;
    setError('');
    try {
      const hash = attempt?.hash ?? await submitRefund(id, wallet, setProgress, setAttempt);
      setProgress('Waiting for refund confirmation…');
      await waitForConfirmation(hash, { attempts: attempt && closeTime > attempt.expires ? 1 : 35 });
      const payment = await api.paymentStatus(id);
      if (payment.status !== 'refunded') throw new Error('The refund transaction confirmed. Check the live payment again before signing another transaction.');
      setConfirmed(true);
      await refresh();
    } catch (failure) {
      if (failure instanceof TransactionFailed || (failure instanceof TransactionPending && attempt && closeTime > attempt.expires)) setAttempt(undefined);
      setError(failure instanceof Error ? failure.message : 'The refund could not be completed.');
    } finally {
      lock.current = false;
      setProgress('');
    }
  }

  return <>
    <WalletPanel />
    <Card className="space-y-3">
      <h2 className="font-bold">Refund expired payment</h2>
      <p className="text-sm text-[var(--muted)]">The escrow returns funds to the original sender. The connected wallet pays the Stellar transaction fee.</p>
      {progress && <Notice>{progress}</Notice>}
      {error && <Notice error>{error}</Notice>}
      {confirmed && <Notice>Refund confirmed on Stellar.</Notice>}
      {attempt && <p className="text-sm">Refund transaction <TransactionLink hash={attempt.hash} /></p>}
      {!confirmed && <Button disabled={wallet?.passphrase !== networkPassphrase || Boolean(progress)} onClick={() => void refund()}>
        {attempt ? 'Check refund confirmation' : 'Review refund'}
      </Button>}
    </Card>
  </>;
}
