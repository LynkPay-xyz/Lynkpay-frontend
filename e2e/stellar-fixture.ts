import { expect, type Page } from '@playwright/test';
import { Account, Address, Asset, BASE_FEE, Contract, Keypair, Networks, Operation, scValToNative, SorobanDataBuilder, Transaction, TransactionBuilder, xdr } from '@stellar/stellar-sdk';
import { createHash } from 'node:crypto';

export const escrow = 'CBBUGQ2DINBUGQ2DINBUGQ2DINBUGQ2DINBUGQ2DINBUGQ2DINBUHSPU';
export const id = '12'.repeat(32);
export const rawSecret = Buffer.alloc(32, 0x35);
export const secret = rawSecret.toString('base64url');
const sha256 = (data: Uint8Array) => createHash('sha256').update(data).digest('hex');
const hex = (data: Uint8Array) => Buffer.from(data).toString('hex');
const sender = Keypair.random();
const recipient = Keypair.random();
const sponsor = Keypair.random();
const creditIssuer = 'GBDUOR2HI5DUOR2HI5DUOR2HI5DUOR2HI5DUOR2HI5DUOR2HI5DUPJKH';
const credit = new Asset('USD', creditIssuer);
const asset = Asset.native().contractId(Networks.TESTNET);
const symbol = (value: string) => xdr.ScVal.scvSymbol(value);
const bytes = (value: string) => xdr.ScVal.scvBytes(Buffer.from(value, 'hex'));
const address = (value: string) => Address.fromString(value).toScVal();
const contract = new Contract(escrow);

function rawLedger(sequence: number, closeTime: number) {
  const hash = Buffer.alloc(32);
  const header = new xdr.LedgerHeader({
    ledgerVersion: 30, previousLedgerHash: hash, txSetResultHash: hash, bucketListHash: hash,
    scpValue: new xdr.StellarValue({ txSetHash: hash, closeTime: BigInt(closeTime), upgrades: [], ext: xdr.StellarValueExt.stellarValueBasic() }),
    ledgerSeq: sequence, totalCoins: 0n, feePool: 0n, inflationSeq: 0, idPool: 0n, baseFee: 100,
    baseReserve: 5_000_000, maxTxSetSize: 1000, skipList: [hash, hash, hash, hash], ext: xdr.LedgerHeaderExt.v0(),
  });
  const meta = xdr.LedgerCloseMeta.v0(new xdr.LedgerCloseMetaV0({
    ledgerHeader: new xdr.LedgerHeaderHistoryEntry({ hash, header, ext: xdr.LedgerHeaderHistoryEntryExt.v0() }),
    txSet: new xdr.TransactionSet({ previousLedgerHash: hash, txs: [] }), txProcessing: [], upgradesProcessing: [], scpInfo: [],
  }));
  return { id: hex(hash), sequence, closeTime: String(closeTime), protocolVersion: 30, headerXdr: header.toXDR('base64'), metadataXdr: meta.toXDR('base64') };
}

function transaction(source: Keypair, closeTime: number, operation: xdr.Operation, sequence: number) {
  return new TransactionBuilder(new Account(source.publicKey(), String(sequence)), {
    fee: BASE_FEE, networkPassphrase: Networks.TESTNET, timebounds: { minTime: 0, maxTime: closeTime + 120 },
  }).addOperation(operation).build();
}

function readTransaction(encoded: string) {
  const tx = TransactionBuilder.fromXDR(encoded, Networks.TESTNET);
  if (!(tx instanceof Transaction)) throw new Error('Expected a regular Stellar transaction.');
  return tx;
}

export async function mockStellar(page: Page, options: {
  role?: 'sender' | 'recipient'; network?: string; status?: 'pending' | 'claimed' | 'refunded'; expired?: boolean;
  uncreated?: boolean; credit?: boolean; failCreate?: boolean; failReveal?: boolean; rejectSign?: boolean;
} = {}) {
  const wallet = options.role === 'sender' ? sender : recipient;
  await page.exposeFunction('mockWalletSignature', (encoded: string) => {
    const tx = readTransaction(encoded);
    tx.sign(wallet);
    return tx.toXDR();
  });
  await page.addInitScript(({ publicKey, networkPassphrase, rejectSign }) => {
    window.addEventListener('message', async (event) => {
      const data = event.data;
      if (event.source !== window || data?.source !== 'FREIGHTER_EXTERNAL_MSG_REQUEST') return;
      let payload = {};
      if (data.type === 'REQUEST_ACCESS' || data.type === 'REQUEST_PUBLIC_KEY') payload = { publicKey };
      if (data.type === 'REQUEST_CONNECTION_STATUS') payload = { isConnected: true };
      if (data.type === 'REQUEST_NETWORK_DETAILS') payload = { networkDetails: { network: networkPassphrase.includes('Test') ? 'TESTNET' : 'PUBLIC', networkPassphrase } };
      if (data.type === 'SUBMIT_TRANSACTION') {
        const { mockWalletSignature } = window as unknown as { mockWalletSignature: (xdr: string) => Promise<string> };
        payload = rejectSign ? { apiError: { code: -4 } } : { signerAddress: publicKey, signedTransaction: await mockWalletSignature(data.transactionXdr) };
      }
      window.postMessage({ ...payload, source: 'FREIGHTER_EXTERNAL_MSG_RESPONSE', messagedId: data.messageId }, location.origin);
    });
  }, { publicKey: wallet.publicKey(), networkPassphrase: options.network ?? Networks.TESTNET, rejectSign: options.rejectSign });

  const closeTime = Math.floor(Date.now() / 1000);
  const state = {
    sequence: 100, commitLedger: 0, simulationCount: 0, revealRequests: 0, accountExists: !options.uncreated,
    creationBody: null as Record<string, string> | null,
    permitConfirm: false, hasTrustline: !options.credit,
  };
  let commitment = '';
  let secretHash = sha256(rawSecret);
  let payment = {
    id, sender: sender.publicKey(), asset: options.credit ? credit.contractId(Networks.TESTNET) : asset, amount: '12500000', expiry: closeTime + (options.expired ? -1 : 3600),
    status: options.status ?? 'pending', creation_transaction_hash: null as string | null, claim_transaction_hash: null as string | null, refund_transaction_hash: null as string | null,
  };
  const known = new Map<string, 'creation' | 'commitment' | 'reveal' | 'sponsorship' | 'trustline' | 'refund'>();
  const track = (tx: Transaction, type: 'creation' | 'commitment' | 'reveal' | 'sponsorship' | 'trustline' | 'refund') => {
    const hash = hex(tx.hash());
    known.set(hash, type);
    return { hash, envelope: tx.toXDR(), status: 'prepared' };
  };

  await page.route('**/test-stellar-rpc', async (route) => {
    const message = route.request().postDataJSON();
    let result: object;
    switch (message.method) {
      case 'getNetwork':
        result = { passphrase: Networks.TESTNET, protocolVersion: 30 };
        break;
      case 'getLatestLedger':
        result = rawLedger(state.sequence, closeTime + (state.sequence - 100) * 5);
        break;
      case 'getLedgerEntries': {
        const entries = (message.params.keys as string[]).flatMap((encoded) => {
          const key = xdr.LedgerKey.fromXDR(encoded, 'base64');
          if (key.type === 'account' && state.accountExists) {
            const data = xdr.LedgerEntryData.account(new xdr.AccountEntry({
              accountId: key.account.accountId, balance: 100_000_000n, seqNum: 30n, numSubEntries: 0,
              inflationDest: null, flags: 0, homeDomain: '', thresholds: Buffer.from([1, 0, 0, 0]), signers: [], ext: xdr.AccountEntryExt.v0(),
            }));
            return [{ key: encoded, xdr: data.toXDR('base64') }];
          }
          if (key.type === 'trustline' && state.hasTrustline) {
            const data = xdr.LedgerEntryData.trustline(new xdr.TrustLineEntry({
              accountId: key.trustLine.accountId, asset: key.trustLine.asset, balance: 0n,
              limit: 100_000_000n, flags: 1, ext: xdr.TrustLineEntryExt.v0(),
            }));
            return [{ key: encoded, xdr: data.toXDR('base64') }];
          }
          if (key.type !== 'contractData') return [];
          const storageKey = key.contractData.key;
          if (storageKey.type !== 'scvVec') return [];
          const [name, keyId, actor, digest] = storageKey.value ?? [];
          if (keyId?.type !== 'scvBytes' || hex(keyId.value.value) !== id) return [];
          let value: xdr.ScVal;
          if (scValToNative(name) === 'Payment') {
            value = xdr.ScVal.scvMap([
              new xdr.ScMapEntry({ key: symbol('id'), val: bytes(id) }),
              new xdr.ScMapEntry({ key: symbol('secret_hash'), val: bytes(secretHash) }),
            ]);
          } else if (scValToNative(name) === 'Claim' && state.commitLedger && scValToNative(actor) === wallet.publicKey()
            && digest?.type === 'scvBytes' && hex(digest.value.value) === commitment) {
            value = xdr.ScVal.scvU32(state.commitLedger);
          } else return [];
          const data = xdr.LedgerEntryData.contractData(new xdr.ContractDataEntry({
            ext: xdr.ExtensionPoint.v0(), contract: key.contractData.contract,
            key: storageKey, durability: key.contractData.durability, val: value,
          }));
          return [{ key: encoded, xdr: data.toXDR('base64'), liveUntilLedgerSeq: 2000 }];
        });
        result = { latestLedger: state.sequence, entries };
        break;
      }
      case 'simulateTransaction': {
        state.simulationCount++;
        const tx = readTransaction(message.params.transaction);
        expect(tx.source).toBe(wallet.publicKey());
        const operation = tx.operations[0];
        expect(operation.type).toBe('invokeHostFunction');
        if (operation.type !== 'invokeHostFunction' || operation.func.type !== 'hostFunctionTypeInvokeContract') throw new Error('Expected a reveal invocation.');
        const args = operation.func.value.args.map(scValToNative);
        expect(hex(args[0])).toBe(id);
        if (operation.func.value.functionName.asStringOrBytes() === 'claim_payment') {
          expect(state.sequence).toBeGreaterThanOrEqual(state.commitLedger + 2);
          expect(args[1]).toBe(wallet.publicKey());
          expect(hex(args[2])).toBe(hex(rawSecret));
        } else {
          expect(operation.func.value.functionName.asStringOrBytes()).toBe('refund_payment');
          expect(args).toHaveLength(1);
        }
        result = { latestLedger: state.sequence, transactionData: new SorobanDataBuilder().build().toXDR('base64'), minResourceFee: '500', results: [{ auth: [] }] };
        break;
      }
      case 'sendTransaction': {
        const tx = readTransaction(message.params.transaction);
        expect(tx.signatures.some((signature) => wallet.verify(tx.hash(), signature.signature.value))).toBe(true);
        const hash = hex(tx.hash());
        known.set(hash, 'refund');
        result = { status: 'PENDING', hash, latestLedger: state.sequence, latestLedgerCloseTime: closeTime };
        break;
      }
      case 'getTransaction':
        result = { status: 'NOT_FOUND', latestLedger: state.sequence };
        break;
      default: throw new Error(`Unexpected RPC method ${message.method}`);
    }
    await route.fulfill({ json: { jsonrpc: '2.0', id: message.id, result } });
  });

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace('/api/v1', '');
    if (path === '/payments' && request.method() === 'POST') {
      const body = request.postDataJSON();
      expect(Object.keys(body).sort()).toEqual(['amount', 'asset', 'expiry', 'secret_hash', 'sender']);
      expect(request.headers()['idempotency-key']).toMatch(/^[\da-f-]{36}$/);
      expect(body.amount).toBe('12500000');
      expect(body.sender).toBe(sender.publicKey());
      expect(body.asset).toBe(asset);
      state.creationBody = body;
      secretHash = body.secret_hash;
      const tx = transaction(sender, closeTime, contract.call('create_payment', bytes(id), address(sender.publicKey()),
        address(asset), xdr.ScVal.scvI128(new xdr.Int128Parts({ hi: 0n, lo: 12_500_000n })), bytes(secretHash), xdr.ScVal.scvU64(BigInt(body.expiry))), 10);
      const prepared = track(tx, 'creation');
      payment = { ...payment, expiry: body.expiry };
      return route.fulfill({ status: 202, json: { payment_id: id, transaction_hash: prepared.hash, envelope: prepared.envelope, status: prepared.status } });
    }
    if (path === `/payments/${id}` || path === `/payments/${id}/status`) return route.fulfill({ json: payment });
    if (path === `/claims/${id}/commit`) {
      const body = request.postDataJSON();
      expect(Object.keys(body).sort()).toEqual(['commitment', 'recipient']);
      expect(body.recipient).toBe(wallet.publicKey());
      expect(body.commitment).toMatch(/^[a-f0-9]{64}$/);
      commitment = body.commitment;
      const tx = transaction(wallet, closeTime, contract.call('commit_claim', bytes(id), address(wallet.publicKey()), bytes(commitment)), 20);
      const prepared = track(tx, 'commitment');
      return route.fulfill({ status: state.commitLedger ? 200 : 202, json: state.commitLedger ? {
        hash: prepared.hash, commitment_ledger: state.commitLedger, minimum_reveal_ledger: state.commitLedger + 2, status: 'confirmed',
      } : prepared });
    }
    if (path === '/sponsorship/accounts') {
      expect(request.postDataJSON()).toEqual({ recipient: wallet.publicKey() });
      const tx = transaction(sponsor, closeTime, Operation.createAccount({ destination: wallet.publicKey(), startingBalance: '1' }), 40);
      tx.sign(sponsor);
      return route.fulfill({ status: 202, json: track(tx, 'sponsorship') });
    }
    if (path === '/sponsorship/trustlines') {
      expect(request.postDataJSON()).toEqual({ recipient: wallet.publicKey(), asset: `USD:${creditIssuer}` });
      const tx = transaction(sponsor, closeTime, Operation.changeTrust({ asset: credit, source: wallet.publicKey() }), 41);
      tx.sign(sponsor);
      return route.fulfill({ status: 202, json: track(tx, 'trustline') });
    }
    if (path === '/transactions/submit' || path === `/claims/${id}/reveal`) {
      const body = request.postDataJSON();
      expect(Object.keys(body)).toEqual(['envelope']);
      const tx = readTransaction(body.envelope);
      expect(tx.signatures.some((signature) => wallet.verify(tx.hash(), signature.signature.value))).toBe(true);
      const hash = hex(tx.hash());
      if (path.endsWith('/reveal')) {
        state.revealRequests++;
        known.set(hash, 'reveal');
        expect(tx.timeBounds?.maxTime).toBe(String(Math.min(payment.expiry - 1, closeTime + (state.sequence - 100) * 5 + 120)));
      }
      if (!known.has(hash)) throw new Error('Unexpected transaction hash.');
      return route.fulfill({ status: 202, json: { hash, status: 'submitted' } });
    }
    if (path.startsWith('/transactions/')) {
      const hash = path.split('/').at(-1)!;
      const type = known.get(hash);
      if (!type) return route.fulfill({ status: 404, json: { code: 'transaction_unavailable' } });
      if ((type === 'creation' && options.failCreate) || (type === 'reveal' && options.failReveal)) return route.fulfill({ json: { hash, ledger: state.sequence, status: 'failed' } });
      if (type === 'creation' && !state.permitConfirm) return route.fulfill({ json: { hash, ledger: state.sequence, status: 'awaiting_indexing' } });
      if (type === 'creation') payment.creation_transaction_hash = hash;
      if (type === 'commitment') state.commitLedger ||= state.sequence;
      if (type === 'sponsorship') state.accountExists = true;
      if (type === 'trustline') state.hasTrustline = true;
      if (type === 'refund') payment = { ...payment, status: 'refunded', refund_transaction_hash: hash };
      if (type === 'reveal') payment = { ...payment, status: 'claimed', claim_transaction_hash: hash };
      return route.fulfill({ json: { hash, ledger: state.sequence, status: 'confirmed' } });
    }
    return route.fulfill({ status: 404, json: { code: 'route_not_found' } });
  });

  return state;
}
