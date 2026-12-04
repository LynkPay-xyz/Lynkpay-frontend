'use client';

import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { assetById, networkLabel } from '@/config/deployment';
import { Button } from '@/components/ui/button';
import { Card, Notice } from '@/components/ui/primitives';
import { accountSetup } from '@/lib/stellar';
import { TransactionLink } from '@/features/payments/components/payment-details';
import { TransactionFailed, waitForConfirmation } from '@/features/transactions/services/confirmation';
import type { WalletConnection } from '@/features/wallet/types';
import { sponsorRecipient } from '../services/sponsor';

export function useRecipientSetup(recipient: string | undefined, asset: string, enabled: boolean) {
  const entry = assetById(asset);
  const classic = entry?.issuer === recipient ? null : entry?.classic ?? null;
  return useQuery({
    queryKey: ['recipient-setup', recipient, asset],
    queryFn: () => {
      if (!recipient) throw new Error('Connect your recipient wallet.');
      return accountSetup(recipient, classic);
    },
    enabled: Boolean(recipient && enabled),
  });
}

export function RecipientOnboarding({ wallet, asset, setup }: {
  wallet: WalletConnection; asset: string; setup: ReturnType<typeof useRecipientSetup>;
}) {
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState('');
  const [error, setError] = useState('');
  const [hash, setHash] = useState<string>();
  const [checking, setChecking] = useState(false);
  const [confirmed, setConfirmed] = useState<'account' | 'trustline'>();
  const kind = useRef<'account' | 'trustline'>('account');
  const lock = useRef(false);
  const started = useRef<string | undefined>(undefined);
  const currentSetup = setup.data;
  const needsAccount = currentSetup?.accountExists === false;
  const needsTrustline = currentSetup?.hasTrustline === false && !needsAccount;
  const classic = assetById(asset)?.classic ?? null;

  async function onboard() {
    if (lock.current) return;
    lock.current = true;
    setError('');
    setConfirmed(undefined);
    try {
      if (started.current) {
        setPhase('Checking sponsored transaction confirmation…');
        await waitForConfirmation(started.current);
      } else {
        kind.current = needsAccount ? 'account' : 'trustline';
        await sponsorRecipient(wallet, needsAccount ? null : classic, setPhase, (value) => {
          started.current = value;
          setChecking(true);
          setHash(value);
        });
      }
      started.current = undefined;
      setChecking(false);
      await queryClient.invalidateQueries({ queryKey: ['recipient-setup', wallet.address, asset] });
      setConfirmed(kind.current);
    } catch (failure) {
      if (failure instanceof TransactionFailed) { started.current = undefined; setChecking(false); }
      setError(failure instanceof Error ? failure.message : 'Sponsorship could not be completed.');
    } finally {
      lock.current = false;
      setPhase('');
    }
  }

  if (setup.isPending) return <Notice>Checking the recipient account on Stellar…</Notice>;
  if (setup.isError) return <Card className="space-y-3"><Notice error>{setup.error.message}</Notice><Button variant="secondary" onClick={() => void setup.refetch()}>Check account setup</Button></Card>;
  if (!needsAccount && !needsTrustline && !confirmed) return null;
  return <Card className="space-y-3">
    <h2 className="font-bold">{needsAccount ? 'Activate your Stellar account' : needsTrustline ? 'Create an asset trustline' : 'Recipient setup'}</h2>
    {needsAccount && <p className="text-sm text-[var(--muted)]">Create or import a wallet using Freighter’s own setup, then connect its public address here. Eligible accounts can request sponsorship. Fund the account with XLM before committing or claiming to cover Soroban fees.</p>}
    {needsTrustline && <p className="text-sm text-[var(--muted)]">This credit asset requires a trustline. Eligible wallets can request sponsorship or add the asset in Freighter.</p>}
    {phase && <Notice>{phase}</Notice>}
    {error && <Notice error>{error}</Notice>}
    {confirmed && <Notice>Sponsored transaction confirmed on Stellar.{confirmed === 'account' && ' Fund the account with XLM to cover claim fees.'}</Notice>}
    {hash && <p className="text-sm">Sponsorship transaction <TransactionLink hash={hash} /></p>}
    {(needsAccount || needsTrustline) && <div className="flex flex-wrap gap-2">
      <Button disabled={Boolean(phase)} onClick={() => void onboard()}>{checking ? 'Check confirmation' : 'Request sponsorship'}</Button>
      <Button disabled={Boolean(phase) || setup.isFetching} variant="secondary" onClick={() => void setup.refetch()}>Check account setup</Button>
    </div>}
    {networkLabel === 'Testnet' && <p className="text-sm text-[var(--muted)]">Testnet wallets can use the Stellar testnet faucet to obtain fee funds.</p>}
  </Card>;
}
