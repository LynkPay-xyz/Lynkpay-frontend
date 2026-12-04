import { assetById, requireEscrow } from '@/config/deployment';
import { api } from '@/lib/api-client';
import { generateSecret, sha256, toHex } from '@/lib/crypto';
import { verifySecret } from '@/lib/soroban';
import { latestLedger } from '@/lib/stellar';
import { waitForConfirmation } from '@/features/transactions/services/confirmation';
import { freighter, verifyWallet } from '@/features/wallet/services/freighter';
import type { WalletConnection } from '@/features/wallet/types';
import { recordPayment } from './journal';
import { rememberSecret } from './secrets';

export type SendInput = { asset: string; amount: string; duration: number; description: string };
export type PaymentAttempt = {
  key: string; secret: Uint8Array; wallet: WalletConnection; input: SendInput; expiry: number;
  id?: string; hash?: string; submitted?: boolean;
};

export async function startPayment(wallet: WalletConnection, input: SendInput): Promise<PaymentAttempt> {
  verifyWallet(wallet);
  requireEscrow();
  if (!assetById(input.asset)) throw new Error('Choose an enabled Stellar asset.');
  const { closeTime } = await latestLedger();
  return { key: crypto.randomUUID(), secret: generateSecret(), wallet, input, expiry: closeTime + input.duration };
}

export async function settlePayment(attempt: PaymentAttempt, update: (label: string) => void) {
  if (!attempt.submitted) {
    update('Preparing payment on Stellar…');
    const prepared = await api.create({
      sender: attempt.wallet.address, asset: attempt.input.asset, amount: attempt.input.amount,
      expiry: attempt.expiry, secret_hash: toHex(await sha256(attempt.secret)),
    }, attempt.key);
    attempt.id = prepared.payment_id;
    attempt.hash = prepared.transaction_hash;
    if (prepared.status === 'prepared' && prepared.envelope) {
      update('Approve the payment in Freighter…');
      const signed = await freighter.sign(prepared.envelope, attempt.wallet);
      update('Submitting the payment…');
      attempt.submitted = true;
      const result = await api.submit(signed);
      if (result.hash !== attempt.hash) throw new Error('Stellar returned an unexpected payment transaction hash.');
    } else if (prepared.status !== 'confirmed') {
      throw new Error('The backend did not return a payment transaction.');
    }
  }
  if (!attempt.hash || !attempt.id) throw new Error('Payment reference is unavailable.');
  update('Waiting for Stellar confirmation and indexing…');
  await waitForConfirmation(attempt.hash);
  const payment = await api.payment(attempt.id);
  if (payment.id !== attempt.id || payment.sender !== attempt.wallet.address || payment.asset !== attempt.input.asset
    || payment.expiry !== attempt.expiry || payment.amount !== attempt.input.amount || payment.creation_transaction_hash !== attempt.hash) {
    throw new Error('The confirmed payment did not match this request.');
  }
  if (!await verifySecret(payment.id, attempt.secret)) throw new Error('The confirmed escrow payment has a different secret hash.');
  rememberSecret(payment.id, attempt.secret, payment.expiry);
  recordPayment(payment.sender, { id: payment.id, time: Date.now(), description: attempt.input.description || undefined });
  return payment;
}
