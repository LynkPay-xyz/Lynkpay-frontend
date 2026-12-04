import { api, ApiError } from '@/lib/api-client';
import { freighter } from '@/features/wallet/services/freighter';
import type { WalletConnection } from '@/features/wallet/types';
import { waitForConfirmation } from './confirmation';

export async function authorizePrepared(input: { hash: string; envelope: string }, wallet: WalletConnection, progress: (message: string) => void, beforeSubmit?: (hash: string) => void) {
  progress('Approve the transaction in Freighter…');
  const signed = await freighter.sign(input.envelope, wallet);
  progress('Submitting to Stellar…');
  beforeSubmit?.(input.hash);
  try {
    const result = await api.submit(signed);
    if (result.hash !== input.hash) throw new Error('The backend returned an unexpected transaction hash.');
  } catch (error) {
    if (!(error instanceof ApiError) || error.status < 500) throw error;
  }
  progress('Waiting for confirmation on Stellar…');
  return waitForConfirmation(input.hash);
}
