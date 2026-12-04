import { Transaction, TransactionBuilder } from '@stellar/stellar-sdk';
import { networkPassphrase, requireEscrow } from '@/config/deployment';
import { api, type Commit } from '@/lib/api-client';
import { claimEligibility, prepareReveal, verifySecret } from '@/lib/soroban';
import { authorizePrepared } from '@/features/transactions/services/authorize';
import { waitForConfirmation } from '@/features/transactions/services/confirmation';
import { freighter, verifyWallet } from '@/features/wallet/services/freighter';
import type { WalletConnection } from '@/features/wallet/types';
import { claimCommitment } from '../commitment';

export type Committed = Extract<Commit, { status: 'confirmed' }>;
export type ClaimStage = Committed & { commitment: string };

export async function verifyCommitment(id: string, wallet: WalletConnection, secret: Uint8Array, progress: (value: string) => void, remember: (hash: string, expires: number) => void) {
  verifyWallet(wallet);
  progress('Checking or preparing your claim commitment…');
  const commitment = await claimCommitment({ networkPassphrase, escrow: requireEscrow(), paymentId: id, recipient: wallet.address, secret });
  const body = { recipient: wallet.address, commitment };
  let result = await api.commit(id, body);
  if (result.status === 'prepared') {
    const transaction = TransactionBuilder.fromXDR(result.envelope, networkPassphrase);
    const expiry = transaction instanceof Transaction ? Number(transaction.timeBounds?.maxTime) : NaN;
    if (!Number.isSafeInteger(expiry) || expiry <= 0) throw new Error('The backend returned a commitment without a valid deadline.');
    await authorizePrepared(result, wallet, progress, (hash) => remember(hash, expiry));
    result = await api.commit(id, body);
  }
  if (result.status !== 'confirmed' || result.minimum_reveal_ledger !== result.commitment_ledger + 2) {
    throw new Error('The backend has not confirmed a live commitment. Check its transaction status.');
  }
  return { ...result, commitment };
}

export async function checkReveal(id: string, wallet: WalletConnection, secret: Uint8Array, committed: ClaimStage) {
  verifyWallet(wallet);
  const current = await freighter.current();
  if (current.address !== wallet.address || current.passphrase !== networkPassphrase) throw new Error('Reconnect your recipient wallet on the LynkPay network.');
  const [payment, eligibility, verified] = await Promise.all([
    api.paymentStatus(id),
    claimEligibility(id, wallet.address, committed.commitment, committed.commitment_ledger, committed.minimum_reveal_ledger),
    verifySecret(id, secret),
  ]);
  if (payment.id !== id || payment.status !== 'pending' || eligibility.closeTime >= payment.expiry) throw new Error('This payment is no longer claimable.');
  if (!verified) throw new Error('This secret does not match the payment.');
  if (!eligibility.eligible) throw new Error('The live commitment is unavailable or the required ledgers have not closed.');
  return { payment, closeTime: eligibility.closeTime };
}

export async function revealClaim(input: {
  id: string; wallet: WalletConnection; secret: Uint8Array; stage: ClaimStage;
  progress: (message: string) => void; track: (expires: number, hash?: string) => void;
}) {
  const { id, wallet, secret, stage, progress, track } = input;
  progress('Checking payment and live commitment…');
  const { payment, closeTime } = await checkReveal(id, wallet, secret, stage);
  if (Math.min(payment.expiry - 1, closeTime + 120) <= closeTime + 5) throw new Error('There is too little time to safely reveal before expiry.');
  progress('Simulating claim on Stellar…');
  track(Math.min(payment.expiry - 1, closeTime + 120));
  const prepared = await prepareReveal({ id, recipient: wallet.address, secret, expiry: payment.expiry, closeTime });
  progress('Approve the claim reveal in Freighter…');
  const signed = await freighter.sign(prepared.envelope, wallet);
  progress('Submitting the signed claim reveal…');
  track(prepared.expires, prepared.hash);
  const submission = await api.reveal(id, signed);
  track(prepared.expires, submission.hash);
  progress(submission.status === 'submission_unknown' ? 'Checking an uncertain submission on Stellar…' : 'Waiting for claim confirmation…');
  return waitForConfirmation(submission.hash);
}
