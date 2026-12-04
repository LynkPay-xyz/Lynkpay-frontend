import { Asset, Networks, StrKey } from '@stellar/stellar-sdk';

export const networkPassphrase = process.env.NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE ?? Networks.TESTNET;
export const networkLabel = networkPassphrase === Networks.PUBLIC ? 'Mainnet' : networkPassphrase === Networks.TESTNET ? 'Testnet' : 'Custom network';
export const rpcUrl = process.env.NEXT_PUBLIC_STELLAR_RPC_URL ?? 'https://soroban-testnet.stellar.org';
export const escrow = process.env.NEXT_PUBLIC_STELLAR_ESCROW_ADDRESS ?? '';
export const storageScope = JSON.stringify([networkPassphrase, escrow]);

const configuredAssets = (process.env.NEXT_PUBLIC_LYNKPAY_ASSETS ?? '').split(',').map((item) => item.trim()).filter(Boolean);

function parseAsset(item: string) {
  const [code, issuer, extra] = item.split(':');
  if (item !== 'native' && (!issuer || extra !== undefined)) throw new Error('Invalid configured Stellar asset. Use CODE:ISSUER.');
  const asset = item === 'native' ? Asset.native() : new Asset(code, issuer);
  return {
    id: asset.contractId(networkPassphrase),
    label: asset.getCode(),
    classic: asset.isNative() ? null : item,
    issuer: asset.getIssuer(),
  };
}

export const assets = configuredAssets.map(parseAsset);
export const assetById = (id: string) => assets.find((asset) => asset.id === id);

export function requireEscrow(): string {
  if (!StrKey.isValidContract(escrow)) throw new Error('This deployment is missing its Stellar escrow configuration.');
  return escrow;
}

export function explorerTransaction(hash: string | null | undefined) {
  if (!hash || !/^[0-9a-f]{64}$/.test(hash) || networkLabel === 'Custom network') return null;
  return `https://stellar.expert/explorer/${networkLabel === 'Testnet' ? 'testnet' : 'public'}/tx/${hash}`;
}

export function explorerAccount(address: string) {
  if (!StrKey.isValidEd25519PublicKey(address) || networkLabel === 'Custom network') return null;
  return `https://stellar.expert/explorer/${networkLabel === 'Testnet' ? 'testnet' : 'public'}/account/${address}`;
}
