import { Address, BASE_FEE, Contract, rpc, scValToNative, TransactionBuilder, xdr } from '@stellar/stellar-sdk';
import { networkPassphrase, requireEscrow } from '@/config/deployment';
import { hex32, sha256, toHex } from './crypto';
import { latestLedger, stellarRpc } from './stellar';
import { address, bytes, claimKey, paymentKey } from './xdr';

async function readStorage(key: xdr.ScVal, durability: xdr.ContractDataDurability) {
  const contract = Address.fromString(requireEscrow()).toScAddress();
  const ledgerKey = xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({ contract, key, durability }));
  const { entries, latestLedger } = await (await stellarRpc()).getLedgerEntries(ledgerKey);
  if (!entries.length) return null;
  const [entry] = entries;
  if (entries.length !== 1 || entry.key.toXDR('base64') !== ledgerKey.toXDR('base64') || entry.val.type !== 'contractData') throw new Error();
  const data = entry.val.contractData;
  if (data.contract.toXDR('base64') !== contract.toXDR('base64') || data.key.toXDR('base64') !== key.toXDR('base64') || data.durability.value !== durability.value) throw new Error();
  const liveUntil = entry.liveUntilLedgerSeq;
  if (!Number.isInteger(latestLedger) || !liveUntil || liveUntil < latestLedger) return null;
  return { value: data.val, latestLedger, liveUntil };
}

export async function verifySecret(id: string, secret: Uint8Array) {
  try {
    const entry = await readStorage(paymentKey(id), xdr.ContractDataDurability.persistent);
    if (!entry || entry.value.type !== 'scvMap') throw new Error();
    const payment = scValToNative(entry.value);
    if (!(payment.id instanceof Uint8Array) || toHex(payment.id) !== id || !(payment.secret_hash instanceof Uint8Array) || payment.secret_hash.length !== 32) throw new Error();
    return toHex(await sha256(secret)) === toHex(payment.secret_hash);
  } catch {
    throw new Error('Could not verify this link against live Stellar escrow storage.');
  }
}

export async function claimEligibility(id: string, recipient: string, commitment: string, confirmedLedger: number, minimumLedger: number) {
  if (minimumLedger !== confirmedLedger + 2) throw new Error('The backend returned an unexpected claim delay.');
  try {
    const [ledger, entry] = await Promise.all([
      latestLedger(),
      readStorage(claimKey(id, recipient, commitment), xdr.ContractDataDurability.temporary),
    ]);
    const live = Boolean(entry && entry.value.type === 'scvU32' && entry.value.u32 === confirmedLedger
      && confirmedLedger <= entry.latestLedger && entry.liveUntil > Math.max(ledger.sequence, entry.latestLedger));
    return {
      ...ledger, live,
      eligible: Boolean(entry && live && Math.min(ledger.sequence, entry.latestLedger) >= minimumLedger),
    };
  } catch {
    throw new Error('Could not verify the live commitment on Stellar.');
  }
}

async function prepareEscrowCall(method: 'claim_payment' | 'refund_payment', payer: string, expires: number, args: xdr.ScVal[]) {
  const server = await stellarRpc();
  const account = await server.getAccount(payer);
  const operation = new Contract(requireEscrow()).call(method, ...args);
  const tx = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase, timebounds: { minTime: 0, maxTime: expires } })
    .addOperation(operation).build();
  const simulation = await server.simulateTransaction(tx, undefined, 'record');
  if (!rpc.Api.isSimulationSuccess(simulation) || simulation.result?.auth.some((entry) => entry.credentials.type !== 'sorobanCredentialsSourceAccount')) throw new Error();
  const prepared = rpc.assembleTransaction(tx, simulation).build();
  return { envelope: prepared.toXDR(), hash: toHex(prepared.hash()), expires };
}

export async function prepareReveal(input: { id: string; recipient: string; secret: Uint8Array; expiry: number; closeTime: number }) {
  try {
    const expires = Math.min(input.expiry - 1, input.closeTime + 120);
    if (expires <= input.closeTime + 5) throw new Error();
    return await prepareEscrowCall('claim_payment', input.recipient, expires, [
      bytes(hex32(input.id)), address(input.recipient), bytes(input.secret),
    ]);
  } catch {
    throw new Error('Stellar could not prepare the reveal. Check the payment status and ensure your wallet can pay fees and receive the asset.');
  }
}

export async function prepareRefund(id: string, payer: string, closeTime: number) {
  try {
    return await prepareEscrowCall('refund_payment', payer, closeTime + 120, [bytes(hex32(id))]);
  } catch {
    throw new Error('Stellar could not prepare the refund. Check the live payment and the wallet’s XLM fee balance.');
  }
}
