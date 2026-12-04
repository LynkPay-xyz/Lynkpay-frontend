'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, field, Notice } from '@/components/ui/primitives';
import { assets, networkPassphrase } from '@/config/deployment';
import { useWallet } from '@/store/wallet';
import { expiryOptions, sendSchema, toUnits } from '../schemas';
import { settlePayment, startPayment, type PaymentAttempt } from '../services/create';
import { WalletPanel } from '@/features/wallet/components/wallet-panel';
import { TransactionLink } from './payment-details';
import { TransactionFailed } from '@/features/transactions/services/confirmation';

export function SendForm() {
  const wallet = useWallet((state) => state.wallet);
  const router = useRouter();
  const attempt = useRef<PaymentAttempt | null>(null);
  const locked = useRef(false);
  const [phase, setPhase] = useState('');
  const [error, setError] = useState('');
  const [hash, setHash] = useState<string>();
  const [recovery, setRecovery] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<z.infer<typeof sendSchema>>({
    resolver: zodResolver(sendSchema),
    defaultValues: { asset: assets[0]?.id ?? '', amount: '', duration: '86400', description: '' },
  });

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (attempt.current?.submitted) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  async function send(values?: z.infer<typeof sendSchema>) {
    if (locked.current) return;
    locked.current = true;
    setError('');
    try {
      if (!attempt.current && wallet && values) {
        setPhase('Checking the latest Stellar ledger…');
        attempt.current = await startPayment(wallet, { ...values, amount: toUnits(values.amount), duration: Number(values.duration) });
      }
      if (!attempt.current) throw new Error('Connect your Stellar wallet to send a payment.');
      const payment = await settlePayment(attempt.current, setPhase);
      attempt.current = null;
      router.push(`/payment/${payment.id}`);
    } catch (failure) {
      setHash(attempt.current?.hash);
      if (failure instanceof TransactionFailed || !attempt.current?.submitted) attempt.current = null;
      setRecovery(Boolean(attempt.current?.submitted));
      setError(failure instanceof Error ? failure.message : 'The payment could not be completed.');
      setPhase('');
    } finally {
      locked.current = false;
    }
  }

  return <>
    <WalletPanel />
    <Card>
      <form onSubmit={(event) => void handleSubmit(send)(event)} className="space-y-5">
        <fieldset disabled={Boolean(phase) || recovery} className="space-y-5">
          <label className="block space-y-2 text-sm font-semibold">Asset
            <select className={field} {...register('asset')}>
              {!assets.length && <option value="">No assets configured</option>}
              {assets.map((asset) => <option key={asset.id} value={asset.id}>{asset.label}{asset.issuer ? ` (${asset.issuer.slice(0, 8)}…)` : ''}</option>)}
            </select>
            {errors.asset && <span role="alert" className="text-[#873216]">{errors.asset.message}</span>}
          </label>
          <label className="block space-y-2 text-sm font-semibold">Amount
            <input className={field} inputMode="decimal" placeholder="0.00" autoComplete="off" aria-invalid={Boolean(errors.amount)} {...register('amount')} />
            {errors.amount && <span role="alert" className="text-[#873216]">{errors.amount.message}</span>}
          </label>
          <label className="block space-y-2 text-sm font-semibold">Expiry
            <select className={field} {...register('duration')}>{expiryOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
          </label>
          <label className="block space-y-2 text-sm font-semibold">Description <span className="font-normal text-[var(--muted)]">(optional, saved in this browser)</span>
            <input className={field} maxLength={140} placeholder="What is this payment for?" {...register('description')} />
            {errors.description && <span role="alert" className="text-[#873216]">{errors.description.message}</span>}
          </label>
        </fieldset>
        {!assets.length && <Notice error>This deployment has no enabled assets configured.</Notice>}
        {phase && <Notice>{phase} Keep this tab open so LynkPay can share the private link after confirmation.</Notice>}
        {error && <Notice error>{error}</Notice>}
        {hash && <p className="break-all text-sm">Transaction <TransactionLink hash={hash} /></p>}
        {recovery ? <Button disabled={Boolean(phase)} onClick={() => void send()}>Check confirmation</Button>
          : <Button type="submit" disabled={!wallet || wallet.passphrase !== networkPassphrase || !assets.length || Boolean(phase)}>Review and send</Button>}
      </form>
    </Card>
  </>;
}
