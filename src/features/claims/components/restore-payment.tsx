'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, Notice } from '@/components/ui/primitives';
import { api } from '@/lib/api-client';
import { authorizePrepared } from '@/features/transactions/services/authorize';
import { TransactionFailed, waitForConfirmation } from '@/features/transactions/services/confirmation';
import { WalletPanel } from '@/features/wallet/components/wallet-panel';
import { networkPassphrase } from '@/config/deployment';
import { useWallet } from '@/store/wallet';
import { TransactionLink } from '@/features/payments/components/payment-details';

export function RestorePayment({ id, refresh }: { id: string; refresh: () => Promise<unknown> }) {
  const wallet = useWallet((state) => state.wallet);
  const [phase, setPhase] = useState('');
  const [error, setError] = useState('');
  const [hash, setHash] = useState<string>();
  const lock = useRef(false);

  async function restore() {
    if (!wallet || lock.current) return;
    lock.current = true;
    setError('');
    try {
      if (hash) {
        setPhase('Checking restoration confirmation…');
        await waitForConfirmation(hash);
      } else {
        setPhase('Checking archived Stellar storage…');
        await authorizePrepared(await api.restore(id, wallet.address), wallet, setPhase, setHash);
      }
      await refresh();
      setPhase('Restoration confirmed. Checking payment state…');
    } catch (failure) {
      if (failure instanceof TransactionFailed) setHash(undefined);
      setError(failure instanceof Error ? failure.message : 'The restoration could not be completed.');
      setPhase('');
    } finally {
      lock.current = false;
    }
  }

  return <>
    <WalletPanel />
    <Card className="space-y-3">
      <h2 className="font-bold">Restore archived payment</h2>
      <p className="text-sm text-[var(--muted)]">If this payment was archived, a funded wallet can pay Stellar’s storage restoration fee.</p>
      {phase && <Notice>{phase}</Notice>}
      {error && <Notice error>{error}</Notice>}
      {hash && <p className="text-sm">Restoration transaction <TransactionLink hash={hash} /></p>}
      <Button disabled={Boolean(phase) || wallet?.passphrase !== networkPassphrase} onClick={() => void restore()}>{hash ? 'Check restoration confirmation' : 'Prepare restoration'}</Button>
    </Card>
  </>;
}
