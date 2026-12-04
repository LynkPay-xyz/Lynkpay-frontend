import { Asset, Keypair, rpc, xdr } from '@stellar/stellar-sdk';
import { networkPassphrase, rpcUrl } from '@/config/deployment';

let server: rpc.Server | undefined;
let verified: Promise<rpc.Server> | undefined;

export function stellarRpc() {
  server ??= new rpc.Server(rpcUrl, { timeout: 15_000, allowHttp: /^http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(rpcUrl) });
  const rpcServer = server;
  verified ??= rpcServer.getNetwork().then((network) => {
    if (network.passphrase !== networkPassphrase) throw new Error('The configured Stellar RPC is on the wrong network.');
    return rpcServer;
  }).catch(() => {
    verified = undefined;
    throw new Error('Could not verify the configured Stellar RPC network.');
  });
  return verified;
}

export async function latestLedger() {
  try {
    const response = await (await stellarRpc()).getLatestLedger();
    const closeTime = Number(response.headerXdr?.scpValue.closeTime.toString() ?? response.closeTime);
    if (!Number.isSafeInteger(closeTime) || closeTime <= 0 || !Number.isInteger(response.sequence) || response.sequence <= 0) throw new Error();
    return { sequence: response.sequence, closeTime };
  } catch {
    throw new Error('Could not read the latest closed Stellar ledger.');
  }
}

export async function accountSetup(recipient: string, classic: string | null) {
  try {
    const accountId = Keypair.fromPublicKey(recipient).xdrAccountId();
    const account = xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId }));
    const [code, issuer] = classic?.split(':') ?? [];
    const trustline = code && issuer ? xdr.LedgerKey.trustline(new xdr.LedgerKeyTrustLine({
      accountId, asset: new Asset(code, issuer).toTrustLineXDRObject(),
    })) : undefined;
    const keys = trustline ? [account, trustline] : [account];
    const { entries } = await (await stellarRpc()).getLedgerEntries(...keys);
    const exists = (key: xdr.LedgerKey) => entries.some((entry) => entry.key.toXDR('base64') === key.toXDR('base64'));
    return { accountExists: exists(account), hasTrustline: !trustline || exists(trustline) };
  } catch {
    throw new Error('Could not verify the recipient account or trustline on Stellar.');
  }
}
