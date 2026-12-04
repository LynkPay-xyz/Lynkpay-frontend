import { Transaction, TransactionBuilder } from '@stellar/stellar-sdk';
import { networkPassphrase } from '@/config/deployment';
import { api } from '@/lib/api-client';
import { prepareRefund } from '@/lib/soroban';
import { latestLedger, stellarRpc } from '@/lib/stellar';
import { freighter, verifyWallet } from '@/features/wallet/services/freighter';
import type { WalletConnection } from '@/features/wallet/types';

export type RefundAttempt = { hash: string; expires: number };

export async function submitRefund(id: string, wallet: WalletConnection, progress: (value: string) => void, track: (attempt: RefundAttempt) => void) {
  verifyWallet(wallet);
  progress('Checking refund eligibility on Stellar…');
  const [payment, ledger] = await Promise.all([api.paymentStatus(id), latestLedger()]);
  if (payment.id !== id || payment.status !== 'pending' || ledger.closeTime < payment.expiry) throw new Error('This payment is unavailable for refund.');
  const prepared = await prepareRefund(id, wallet.address, ledger.closeTime);
  progress('Approve the refund fee in Freighter…');
  const signed = await freighter.sign(prepared.envelope, wallet);
  const transaction = TransactionBuilder.fromXDR(signed, networkPassphrase);
  if (!(transaction instanceof Transaction)) throw new Error('Freighter returned an unsupported refund transaction.');
  const server = await stellarRpc();
  progress('Submitting the refund to Stellar…');
  track({ hash: prepared.hash, expires: prepared.expires });
  try { await server.sendTransaction(transaction); }
  catch { /* A transport failure can occur after submission. Poll the original hash. */ }
  return prepared.hash;
}
