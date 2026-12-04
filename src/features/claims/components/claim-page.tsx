'use client';

import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CircleCheck, LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, Notice } from '@/components/ui/primitives';
import { networkPassphrase } from '@/config/deployment';
import { WalletPanel } from '@/features/wallet/components/wallet-panel';
import type { WalletConnection } from '@/features/wallet/types';
import { useWallet } from '@/store/wallet';
import { ApiError, api, isId, type Payment } from '@/lib/api-client';
import { decodeSecret } from '@/lib/crypto';
import { claimEligibility, verifySecret } from '@/lib/soroban';
import { useLedger, usePayment } from '@/features/payments/hooks/use-payment';
import { PaymentDetails, TransactionLink } from '@/features/payments/components/payment-details';
import { recordPayment } from '@/features/payments/services/journal';
import { TransactionFailed, waitForConfirmation } from '@/features/transactions/services/confirmation';
import { RecipientOnboarding, useRecipientSetup } from '@/features/sponsorship/components/onboarding';
import { revealClaim, verifyCommitment, type ClaimStage } from '../services/claim';
import { clearAttempt, readAttempt, saveAttempt } from '../services/recovery';
import { RestorePayment } from './restore-payment';

function useSecret(id: string, active: boolean) {
  const [link, setLink] = useState<{ secret?: Uint8Array; error?: string }>();
  const [verification, setVerification] = useState<{ secret: Uint8Array; valid?: boolean; error?: string }>();
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    function consume() {
      const fragment = window.location.hash === '#main' ? '' : window.location.hash;
      if (fragment) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
      try {
        setLink({ secret: decodeSecret(fragment) });
      } catch (error) {
        setLink((previous) => fragment || !previous ? { error: error instanceof Error ? error.message : 'Open the complete claim link.' } : previous);
      }
    }
    const timer = window.setTimeout(consume, 0);
    window.addEventListener('hashchange', consume);
    return () => { window.clearTimeout(timer); window.removeEventListener('hashchange', consume); };
  }, []);

  const material = link?.secret;
  useEffect(() => {
    if (!material || !active) return;
    let current = true;
    void verifySecret(id, material).then(
      (valid) => { if (current) setVerification({ secret: material, valid }); },
      (error: unknown) => { if (current) setVerification({ secret: material, error: error instanceof Error ? error.message : 'Link verification failed.' }); },
    );
    return () => { current = false; };
  }, [active, id, material, revision]);

  const checked = verification?.secret === material ? verification : undefined;
  const retry = () => { setVerification(undefined); setRevision((value) => value + 1); };
  return { matching: checked?.valid ? material : undefined, invalid: checked?.valid === false, error: checked?.error, missing: link?.error, retry };
}

function ClaimActions({ payment, wallet, secret, closeTime, refresh }: {
  payment: Payment; wallet: WalletConnection; secret: Uint8Array; closeTime: number; refresh: () => Promise<unknown>;
}) {
  const id = payment.id;
  const recipient = wallet.address;
  const setup = useRecipientSetup(recipient, payment.asset, true);
  const [stage, setStage] = useState<ClaimStage>();
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [commitAttempt, setCommitAttempt] = useState(() => readAttempt(id, recipient, 'commit'));
  const [revealAttempt, setRevealAttempt] = useState(() => readAttempt(id, recipient, 'reveal'));
  const [checkedForRetry, setCheckedForRetry] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const lock = useRef(false);
  const gate = useQuery({
    queryKey: ['claim-eligibility', id, recipient, stage?.commitment, stage?.commitment_ledger, stage?.minimum_reveal_ledger],
    queryFn: () => {
      if (!stage) throw new Error('Confirm the commitment first.');
      return claimEligibility(id, recipient, stage.commitment, stage.commitment_ledger, stage.minimum_reveal_ledger);
    },
    enabled: Boolean(stage && !confirmed),
    refetchInterval: 5000,
    staleTime: 1000,
  });

  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setError('');
    try { await action(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'The claim could not be completed.'); }
    finally { lock.current = false; setProgress(''); }
  }

  const clearCommit = () => {
    clearAttempt(id, recipient, 'commit');
    setCommitAttempt(null);
  };

  async function register() {
    setCheckedForRetry(false);
    if (commitAttempt?.hash && closeTime < commitAttempt.expires) {
      setProgress('Checking commitment transaction confirmation…');
      try { await waitForConfirmation(commitAttempt.hash); }
      catch (error) {
        if (error instanceof TransactionFailed) clearCommit();
        throw error;
      }
    }
    const state = await verifyCommitment(id, wallet, secret, setProgress, (hash, expires) => {
      const attempt = { hash, expires };
      saveAttempt(id, recipient, 'commit', attempt);
      setCommitAttempt(attempt);
    });
    setStage(state);
    clearCommit();
  }

  async function reconcile() {
    if (!revealAttempt) return;
    setProgress('Checking the transaction and live payment status…');
    const [live, transaction] = await Promise.all([
      api.paymentStatus(id),
      revealAttempt.hash ? api.transaction(revealAttempt.hash).catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }) : Promise.resolve(null),
    ]);
    await refresh();
    if (live.status !== 'pending') return;
    if (transaction?.status === 'confirmed') {
      throw new Error('The transaction confirmed. Wait for the payment status to reconcile before taking another action.');
    }
    if (transaction?.status !== 'failed' && closeTime <= revealAttempt.expires) {
      throw new Error('The outcome remains uncertain. Check again after the transaction deadline.');
    }
    setCheckedForRetry(true);
  }

  async function reveal() {
    if (!stage) return;
    const result = await revealClaim({ id, wallet, secret, stage, progress: setProgress, track(expires, hash) {
      const attempt = { expires, hash };
      saveAttempt(id, recipient, 'reveal', attempt);
      setRevealAttempt(attempt);
      setCheckedForRetry(false);
    } });
    const live = await api.paymentStatus(id);
    if (live.status !== 'claimed' || live.claim_transaction_hash !== result.hash) throw new Error('The reveal was confirmed. Check the payment status until indexing is complete.');
    recordPayment(recipient, { id, time: Date.now(), recipient });
    clearAttempt(id, recipient, 'reveal');
    setConfirmed(true);
    await refresh();
  }

  const canCommit = setup.data?.accountExists && setup.data.hasTrustline;
  const canReveal = !gate.isError && gate.data?.eligible && gate.data.closeTime < payment.expiry;
  const retryReady = Boolean(revealAttempt && checkedForRetry);

  return <>
    <RecipientOnboarding key={recipient} wallet={wallet} asset={payment.asset} setup={setup} />
    <Card className="space-y-4">
      <h2 className="flex items-center gap-2 text-xl font-bold"><LockKeyhole size={20} aria-hidden /> {stage ? 'Reveal claim' : 'Register your claim'}</h2>
      {!stage && <p className="text-sm leading-relaxed text-[var(--muted)]">Bind this claim to your wallet on Stellar. If you already registered, LynkPay can recover the confirmed commitment with the original link and same wallet.</p>}
      {stage && <div className="space-y-2 text-sm">
        <p className="flex items-center gap-2 text-[var(--green)]"><CircleCheck aria-hidden size={17} /> Commitment confirmed at ledger {stage.commitment_ledger}</p>
        <p>Reveal opens at ledger {stage.minimum_reveal_ledger}. {gate.data ? `Latest closed ledger: ${gate.data.sequence}.` : 'Checking Stellar’s closed ledger…'}</p>
        {gate.isError && <Notice error>{gate.error.message}</Notice>}
        {gate.data && !gate.data.live && <Notice error>The commitment has expired or is no longer live. Register it again before revealing.</Notice>}
        {gate.data?.live && !gate.data.eligible && <Notice>Waiting for the required two-ledger delay.</Notice>}
      </div>}
      {revealAttempt && !confirmed && <Notice error>The secret may already have been exposed during simulation or submission. Check Stellar before retrying. A new reveal still needs a live commitment.</Notice>}
      {progress && <Notice>{progress}</Notice>}
      {error && <Notice error>{error}</Notice>}
      {commitAttempt?.hash && <p className="text-sm">Commitment transaction <TransactionLink hash={commitAttempt.hash} /></p>}
      {revealAttempt?.hash && <p className="text-sm">Reveal transaction <TransactionLink hash={revealAttempt.hash} /></p>}
      <div className="flex flex-wrap gap-2">
        {(revealAttempt && !confirmed) && <Button variant="secondary" disabled={Boolean(progress)} onClick={() => void run(reconcile)}>Check reveal status</Button>}
        {(!stage || gate.data?.live === false) && !confirmed && <Button disabled={!canCommit || Boolean(progress) || Boolean(revealAttempt && !retryReady)} onClick={() => void run(register)}>{commitAttempt?.hash ? 'Check commitment' : 'Register or recover claim'}</Button>}
        {stage && !confirmed && <Button disabled={!canReveal || !canCommit || Boolean(progress) || Boolean(revealAttempt && !retryReady)} onClick={() => void run(reveal)}>{retryReady ? 'Retry reveal with wallet' : 'Reveal and claim'}</Button>}
      </div>
      <p className="text-sm text-[var(--muted)]">Keep the original private link so you can reopen this claim if the page closes. The same wallet is required to recover your commitment.</p>
    </Card>
  </>;
}

export function ClaimPageContent({ id }: { id: string }) {
  const payment = usePayment(id);
  const wallet = useWallet((state) => state.wallet);
  const current = payment.data;
  const ledger = useLedger(current?.status === 'pending');
  const closeTime = ledger.data?.closeTime;
  const active = current?.status === 'pending' && closeTime !== undefined && closeTime < current.expiry;
  const secret = useSecret(id, active);
  const refresh = async () => payment.refetch();

  if (!isId(id)) return <Notice error>This claim has an invalid payment ID.</Notice>;
  if (payment.isPending) return <Notice>Loading the payment from Stellar…</Notice>;
  if (payment.isError && !current) return <>
    <Notice error>{payment.error.message}</Notice>
    <Button variant="secondary" onClick={() => void refresh()}>Check payment again</Button>
    {payment.error instanceof ApiError && payment.error.code === 'payment_live_state_unavailable' && <RestorePayment id={id} refresh={refresh} />}
  </>;
  if (!current) return <Notice error>Payment details are unavailable.</Notice>;
  return <>
    <PaymentDetails payment={current} closeTime={closeTime} />
    {current.status === 'claimed' && <Notice>This payment has been claimed on Stellar.</Notice>}
    {current.status === 'refunded' && <Notice>This payment was refunded to its sender.</Notice>}
    {current.status === 'pending' && closeTime === undefined && <Notice error={ledger.isError}>{ledger.isError ? 'Could not check the Stellar ledger. Claiming is paused.' : 'Checking the latest Stellar ledger…'}</Notice>}
    {current.status === 'pending' && closeTime !== undefined && !active && <Notice>This payment has expired and is eligible for refund to the sender.</Notice>}
    {active && !secret.matching && <>
      {secret.missing ? <Notice error>{secret.missing}</Notice> : secret.invalid ? <Notice error>This secret does not match the payment. Ask the sender for the complete link.</Notice>
        : secret.error ? <><Notice error>{secret.error}</Notice><Button variant="secondary" onClick={secret.retry}>Verify link again</Button></>
          : <Notice>Verifying the private link on your device…</Notice>}
    </>}
    {active && secret.matching && <>
      <Notice>Private link verified.</Notice>
      <WalletPanel />
      {wallet?.passphrase === networkPassphrase && closeTime !== undefined && <ClaimActions key={wallet.address} payment={current} wallet={wallet} closeTime={closeTime} secret={secret.matching} refresh={refresh} />}
    </>}
  </>;
}
