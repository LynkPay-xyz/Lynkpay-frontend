import { describe, expect, it } from 'vitest';
import vectors from './fixtures/xdr-test-vectors.json';
import fixture from './fixtures/claim-commitment.json';
import { decodeSecret, encodeSecret, generateSecret, hex32, sha256, toHex } from '@/lib/crypto';
import { claimCommitment, commitmentDomain, commitmentPreimage } from '@/features/claims/commitment';

describe('contract wire compatibility', () => {
  it('uses the upstream claim domain', () => expect(commitmentDomain).toBe(fixture.domain));
  it.each(vectors.vectors)('$name', async ({ input, expected, presentedCommitment }) => {
    const secret = hex32(input.secret);
    const args = { ...input, secret };
    const commitment = await claimCommitment(args);
    expect(toHex(await commitmentPreimage(args))).toBe(expected.preimageXdrHex);
    expect(toHex(await sha256(new TextEncoder().encode(input.networkPassphrase)))).toBe(expected.networkId);
    expect(toHex(await sha256(secret))).toBe(expected.secretHash);
    expect(commitment).toBe(expected.commitment);
    expect(commitment === presentedCommitment).toBe(expected.verifies);
  });
  it('generates 32 random bytes and preserves the exact unpadded base64url encoding', () => {
    const first = generateSecret();
    expect(first).toHaveLength(32);
    expect(first).not.toEqual(generateSecret());
    expect(encodeSecret(first)).toMatch(/^[a-z0-9_-]{43}$/i);
    expect(decodeSecret('#' + encodeSecret(first))).toEqual(first);
    expect(() => decodeSecret('#bad')).toThrow();
    expect(() => decodeSecret('#' + 'A'.repeat(42) + 'B')).toThrow();
  });
});
