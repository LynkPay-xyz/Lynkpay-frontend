import { api } from '@/lib/api-client';
import { authorizePrepared } from '@/features/transactions/services/authorize';
import { verifyWallet } from '@/features/wallet/services/freighter';
import type { WalletConnection } from '@/features/wallet/types';

export async function sponsorRecipient(wallet: WalletConnection, classic: string | null, progress: (message: string) => void, beforeSubmit: (hash: string) => void) {
  verifyWallet(wallet);
  progress(classic ? 'Preparing a sponsored trustline…' : 'Preparing sponsored account creation…');
  const transaction = classic
    ? await api.sponsorTrustline(wallet.address, classic)
    : await api.sponsorAccount(wallet.address);
  return authorizePrepared(transaction, wallet, progress, beforeSubmit);
}
