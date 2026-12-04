import { StrKey } from '@stellar/stellar-sdk';
import { z } from 'zod';
import type { components, paths } from '@/types/api';

type Schema<T extends keyof components['schemas']> = components['schemas'][T];
type Route = keyof paths;
export type Payment = Schema<'PaymentResponse'>;
export type PaymentRequest = Schema<'PaymentRequest'>;
export type Commit = Schema<'CommitResponse'>;

export const hexId = z.string().regex(/^[a-f0-9]{64}$/);
export const isId = (id: string) => hexId.safeParse(id).success;
const account = z.string().refine(StrKey.isValidEd25519PublicKey);
const contract = z.string().refine(StrKey.isValidContract);
const ledger = z.number().int().positive();
const unix = z.number().int().positive();
const units = z.string().regex(/^[1-9][0-9]{0,38}$/);
const envelope = z.string().min(4).max(180_000).regex(/^[A-Za-z0-9+/]+={0,2}$/);
const hashRef = hexId.nullish();

const paymentResponse = z.object({
  id: hexId, sender: account, asset: contract, amount: units, expiry: unix,
  status: z.enum(['pending', 'claimed', 'refunded']),
  creation_transaction_hash: hashRef, claim_transaction_hash: hashRef, refund_transaction_hash: hashRef,
}) satisfies z.ZodType<Payment>;
const paymentRequest = z.object({ sender: account, asset: contract, amount: units, expiry: unix, secret_hash: hexId }) satisfies z.ZodType<PaymentRequest>;
const paymentPreparation = z.object({
  payment_id: hexId, transaction_hash: hexId, status: z.enum(['prepared', 'confirmed']), envelope: envelope.optional(),
}) satisfies z.ZodType<Schema<'PaymentPreparation'>>;
const signedRequest = z.object({ envelope }) satisfies z.ZodType<Schema<'SignedRequest'>>;
const submission = z.object({ hash: hexId, status: z.string() }) satisfies z.ZodType<Schema<'SubmissionResponse'>>;
const transaction = submission.extend({ ledger: ledger.nullish() }) satisfies z.ZodType<Schema<'TransactionResponse'>>;
const commitRequest = z.object({ recipient: account, commitment: hexId }) satisfies z.ZodType<Schema<'CommitRequest'>>;
const commitResponse = z.discriminatedUnion('status', [
  z.object({ status: z.literal('prepared'), hash: hexId, envelope }),
  z.object({ status: z.literal('confirmed'), hash: hexId, commitment_ledger: ledger, minimum_reveal_ledger: ledger }),
]) satisfies z.ZodType<Commit>;
const sponsor = z.object({ hash: hexId, envelope, status: z.literal('prepared') }) satisfies z.ZodType<Schema<'SponsorPreparation'>>;
const accountRequest = z.object({ recipient: account }) satisfies z.ZodType<Schema<'AccountRequest'>>;
const trustlineRequest = accountRequest.extend({
  asset: z.string().refine((value) => {
    const [code, issuer, extra] = value.split(':');
    return /^[A-Za-z0-9]{1,12}$/.test(code) && Boolean(issuer && StrKey.isValidEd25519PublicKey(issuer)) && extra === undefined;
  }),
}) satisfies z.ZodType<Schema<'TrustlineRequest'>>;
const restore = z.object({ hash: hexId, envelope }) satisfies z.ZodType<Schema<'RecoveryEnvelope'>>;

const messages: Record<string, string> = {
  invalid_payment: 'Check the amount, wallet, asset, and expiry.',
  invalid_signed_envelope: 'The backend could not accept the signed transaction. Check your wallet and network before trying again.',
  idempotency_conflict: 'This payment request conflicts with an existing attempt. Check the transaction status before starting over.',
  stellar_simulation_failed: 'Stellar could not prepare the transaction. Check the wallet balance, asset, and account setup.',
  stellar_submission_retry: 'Stellar could not verify submission. Check the transaction hash before signing again.',
  payment_live_state_unavailable: 'Payment state is unavailable. Check the link or restore archived storage with a funded wallet.',
  payment_not_pending: 'The payment is settled or has reached its deadline.',
  payment_already_live: 'This payment is already available.',
  transaction_unavailable: 'This transaction is currently unavailable.',
  claim_invalid_or_expired: 'The claim commitment is invalid, expired, or unavailable.',
  claim_commitment_immature: 'The commitment needs more closed Stellar ledgers.',
  sponsorship_disabled: 'This deployment does not offer sponsorship. Fund your wallet or create a trustline in your wallet.',
  sponsorship_ineligible: 'This wallet or asset is outside the sponsor’s eligibility policy.',
  sponsorship_rate_limited: 'The sponsor has reached its current limit. Check your account before requesting another transaction.',
  rate_limit_exceeded: 'The backend is busy. Wait before trying again.',
};

export class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(Object.hasOwn(messages, code) ? messages[code] : 'The LynkPay service could not complete this request. Try again when it is available.');
  }
}

async function request<T>(path: Route, schema: z.ZodType<T>, options: {
  values?: Record<string, string>; body?: object; headers?: Record<string, string>; signal?: AbortSignal;
} = {}): Promise<T> {
  const url = path.replace(/\{(\w+)\}/g, (_, key: string) => hexId.parse(options.values?.[key]));
  let response: Response;
  try {
    response = await fetch(url, {
      method: options.body ? 'POST' : 'GET',
      headers: { Accept: 'application/json', ...(options.body && { 'Content-Type': 'application/json' }), ...options.headers },
      body: options.body ? JSON.stringify(options.body) : undefined,
      cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
      signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(25_000)]) : AbortSignal.timeout(25_000),
    });
  } catch {
    throw new ApiError(503, 'connection_error');
  }
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const problem = z.object({ code: z.string() }).safeParse(payload);
    throw new ApiError(response.status, problem.success ? problem.data.code : 'unknown_error');
  }
  const result = schema.safeParse(payload);
  if (!result.success) throw new ApiError(502, 'unexpected_response');
  return result.data;
}

export const api = {
  payment: (id: string, signal?: AbortSignal) => request('/api/v1/payments/{id}', paymentResponse, { values: { id }, signal }),
  paymentStatus: (id: string, signal?: AbortSignal) => request('/api/v1/payments/{id}/status', paymentResponse, { values: { id }, signal }),
  create: (body: PaymentRequest, key: string) => request('/api/v1/payments', paymentPreparation, {
    body: paymentRequest.parse(body), headers: { 'Idempotency-Key': z.string().regex(/^[!-~]{16,128}$/).parse(key) },
  }),
  submit: (signed: string) => request('/api/v1/transactions/submit', submission, { body: signedRequest.parse({ envelope: signed }) }),
  transaction: (hash: string, signal?: AbortSignal) => request('/api/v1/transactions/{hash}', transaction, { values: { hash }, signal }),
  commit: (id: string, body: Schema<'CommitRequest'>) => request('/api/v1/claims/{id}/commit', commitResponse, { values: { id }, body: commitRequest.parse(body) }),
  reveal: (id: string, signed: string) => request('/api/v1/claims/{id}/reveal', submission, { values: { id }, body: signedRequest.parse({ envelope: signed }) }),
  sponsorAccount: (recipient: string) => request('/api/v1/sponsorship/accounts', sponsor, { body: accountRequest.parse({ recipient }) }),
  sponsorTrustline: (recipient: string, asset: string) => request('/api/v1/sponsorship/trustlines', sponsor, { body: trustlineRequest.parse({ recipient, asset }) }),
  restore: (id: string, fee_payer: string) => request('/api/v1/payments/{id}/restore', restore, { values: { id }, body: { fee_payer: account.parse(fee_payer) } }),
};
