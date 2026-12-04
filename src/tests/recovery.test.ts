import { afterEach, expect, test, vi } from 'vitest';
import { clearAttempt, readAttempt, saveAttempt } from '@/features/claims/services/recovery';

const id = '32'.repeat(32);
const wallet = 'recipient';
afterEach(() => vi.unstubAllGlobals());

test('keeps a reveal reference in memory when storage has no capacity', () => {
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => { throw new Error('Quota exceeded'); },
    removeItem: () => undefined,
  });
  const reference = { hash: '29'.repeat(32), expires: 1000 };
  saveAttempt(id, wallet, 'reveal', reference);
  expect(readAttempt(id, wallet, 'reveal')).toEqual(reference);
  expect(readAttempt(id, wallet, 'commit')).toBeNull();
  clearAttempt(id, wallet, 'reveal');
  expect(readAttempt(id, wallet, 'reveal')).toBeNull();
});
