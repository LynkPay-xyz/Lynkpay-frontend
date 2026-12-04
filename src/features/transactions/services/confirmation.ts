import { api, ApiError } from '@/lib/api-client';

export class TransactionPending extends Error {
  constructor(public hash: string) {
    super('Confirmation is still pending. Check this transaction before signing another one.');
  }
}

export class TransactionFailed extends Error {
  constructor(public hash: string) {
    super('Stellar reported a failed transaction. Review your wallet and payment status before trying again.');
  }
}

export async function waitForConfirmation(hash: string, options: { signal?: AbortSignal; interval?: number; attempts?: number } = {}) {
  const { signal, interval = 3500, attempts = 35 } = options;
  for (let count = 0; count < attempts; count++) {
    signal?.throwIfAborted();
    try {
      const transaction = await api.transaction(hash, signal);
      if (transaction.hash !== hash) throw new Error('The backend returned a different transaction hash.');
      if (transaction.status === 'confirmed') return transaction;
      if (transaction.status === 'failed') throw new TransactionFailed(hash);
    } catch (error) {
      if (!(error instanceof ApiError) || (error.status !== 404 && error.status < 500 && error.status !== 429)) throw error;
      if (error.status === 429) throw new TransactionPending(hash);
    }
    if (count + 1 < attempts) await new Promise((resolve) => setTimeout(resolve, interval));
  }
  throw new TransactionPending(hash);
}
