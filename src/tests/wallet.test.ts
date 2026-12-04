import { afterEach, expect, test, vi } from 'vitest';
import { useWallet } from '@/store/wallet';
import { freighter } from '@/features/wallet/services/freighter';

afterEach(() => {
  useWallet.getState().disconnect();
  vi.restoreAllMocks();
});

test('cancels unresolved wallet onboarding and ignores the abandoned result', async () => {
  let finish: (value: Awaited<ReturnType<typeof freighter.connect>>) => void = () => {};
  const first = { address: 'old-address', network: 'TESTNET', passphrase: 'test' };
  const second = { ...first, address: 'new-address' };
  vi.spyOn(freighter, 'connect')
    .mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }))
    .mockResolvedValueOnce(second);

  const abandoned = useWallet.getState().connect();
  expect(useWallet.getState().connecting).toBe(true);
  useWallet.getState().disconnect();
  expect(useWallet.getState().connecting).toBe(false);
  await useWallet.getState().connect();
  finish(first);
  await abandoned;
  expect(useWallet.getState().wallet).toEqual(second);
});
