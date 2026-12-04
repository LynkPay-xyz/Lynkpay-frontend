import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '@/lib/api-client';
import { TransactionFailed, TransactionPending, waitForConfirmation } from '@/features/transactions/services/confirmation';
import { fromUnits, sendSchema, toUnits } from '@/features/payments/schemas';

const hash = '42'.repeat(32);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
afterEach(() => vi.unstubAllGlobals());

describe('payment form amounts', () => {
  it('preserves Stellar precision with bigint', () => {
    expect(toUnits('1.2500001')).toBe('12500001');
    expect(fromUnits('12500001')).toBe('1.2500001');
    expect(fromUnits(toUnits('1234567890123456789.1234567'))).toBe('1234567890123456789.1234567');
  });
  it.each(['0', '0.0000000', '0.00000001', '1e8', '-1', '1,000', '99999999999999999999999999999999'])('rejects %s', (amount) => {
    expect(sendSchema.safeParse({ asset: 'asset', amount, duration: '86400', description: '' }).success).toBe(false);
  });
});

describe('transaction confirmation', () => {
  it('waits through unavailable, submitted and indexing states', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(json({ code: 'transaction_unavailable' }, 404))
      .mockResolvedValueOnce(json({ hash, status: 'submitted', ledger: null }))
      .mockResolvedValueOnce(json({ hash, status: 'awaiting_indexing', ledger: 42 }))
      .mockResolvedValueOnce(json({ hash, status: 'confirmed', ledger: 42 }));
    vi.stubGlobal('fetch', fetch);
    await expect(waitForConfirmation(hash, { interval: 0 })).resolves.toMatchObject({ hash, ledger: 42, status: 'confirmed' });
    expect(fetch).toHaveBeenCalledTimes(4);
  });
  it('surfaces a terminal failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ hash, status: 'failed', ledger: 42 })));
    await expect(waitForConfirmation(hash)).rejects.toBeInstanceOf(TransactionFailed);
  });
  it('preserves the hash after a confirmation timeout', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ hash, status: 'prepared', ledger: null })));
    await expect(waitForConfirmation(hash, { attempts: 1 })).rejects.toMatchObject({ hash });
    await expect(waitForConfirmation(hash, { attempts: 1 })).rejects.toBeInstanceOf(TransactionPending);
  });
  it('rejects an unexpected hash', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ hash: '43'.repeat(32), status: 'confirmed', ledger: 42 })));
    await expect(waitForConfirmation(hash, { attempts: 1 })).rejects.toThrow('different transaction hash');
  });
  it('keeps server diagnostic details out of errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ code: 'unknown', envelope: 'private diagnostic' }, 400)));
    await expect(api.transaction(hash)).rejects.toBeInstanceOf(ApiError);
    await expect(api.transaction(hash)).rejects.not.toThrow('private diagnostic');
  });
  it('keeps a reveal envelope in the dedicated POST body and never retries it', async () => {
    const fetch = vi.fn().mockResolvedValue(json({ code: 'stellar_rpc_failed' }, 502));
    vi.stubGlobal('fetch', fetch);
    await expect(api.reveal(hash, 'AQID')).rejects.toBeInstanceOf(ApiError);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(`/api/v1/claims/${hash}/reveal`, expect.objectContaining({
      body: '{"envelope":"AQID"}', method: 'POST', referrerPolicy: 'no-referrer',
    }));
  });
});
