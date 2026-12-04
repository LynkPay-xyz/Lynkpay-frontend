import { getAddress, getNetworkDetails, isConnected, requestAccess, signTransaction } from '@stellar/freighter-api';
import { Keypair, StrKey, Transaction, TransactionBuilder } from '@stellar/stellar-sdk';
import { networkLabel, networkPassphrase } from '@/config/deployment';
import { toHex } from '@/lib/crypto';
import type { WalletAdapter, WalletConnection } from '../types';

function connection(address: string, network: Awaited<ReturnType<typeof getNetworkDetails>>): WalletConnection {
  if (!StrKey.isValidEd25519PublicKey(address) || network.error || !network.networkPassphrase) {
    throw new Error('Unlock Freighter and allow LynkPay to read your Stellar account.');
  }
  return { address, passphrase: network.networkPassphrase, network: network.network };
}

export function verifyWallet(wallet: WalletConnection) {
  if (wallet.passphrase !== networkPassphrase) {
    throw new Error(`Switch Freighter to ${networkLabel} before continuing.`);
  }
}

export const freighter: WalletAdapter = {
  async connect() {
    const extension = await isConnected();
    if (!extension.isConnected || extension.error) throw new Error('Install or unlock Freighter to connect a Stellar wallet.');
    const access = await requestAccess();
    if (access.error || !access.address) throw new Error('Wallet access was declined or unavailable. Open Freighter and try again.');
    return connection(access.address, await getNetworkDetails());
  },
  async current() {
    const [account, network] = await Promise.all([getAddress(), getNetworkDetails()]);
    return connection(account.error ? '' : account.address, network);
  },
  async sign(envelope, wallet) {
    verifyWallet(wallet);
    const current = await freighter.current();
    verifyWallet(current);
    if (current.address !== wallet.address) throw new Error('The active Freighter address changed. Reconnect and review the transaction.');
    const result = await signTransaction(envelope, { address: wallet.address, networkPassphrase });
    if (result.error || !result.signedTxXdr) throw new Error('Freighter declined or could not sign the transaction. Open your wallet and try again.');
    const prepared = TransactionBuilder.fromXDR(envelope, networkPassphrase);
    const signed = TransactionBuilder.fromXDR(result.signedTxXdr, networkPassphrase);
    if (!(prepared instanceof Transaction) || !(signed instanceof Transaction)
      || result.signerAddress !== wallet.address || toHex(prepared.hash()) !== toHex(signed.hash())) {
      throw new Error('Freighter returned an unexpected transaction or account.');
    }
    const key = Keypair.fromPublicKey(wallet.address);
    const hasSignature = signed.signatures.some((signature) => key.verify(signed.hash(), signature.signature.value));
    const keptSignatures = prepared.signatures.every((signature) => signed.signatures.some((candidate) => candidate.toXDR('base64') === signature.toXDR('base64')));
    if (!hasSignature || !keptSignatures) throw new Error('A required wallet or sponsor signature is missing.');
    return result.signedTxXdr;
  },
};
