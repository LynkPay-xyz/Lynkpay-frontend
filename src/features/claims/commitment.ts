import { xdr } from '@stellar/stellar-sdk';
import { hex32, sha256, toHex } from '@/lib/crypto';
import { address, bytes } from '@/lib/xdr';

export const commitmentDomain = 'lynkpay-claim-v1';
const utf8 = new TextEncoder();

type ClaimInput = {
  networkPassphrase: string; escrow: string; paymentId: string; recipient: string; secret: Uint8Array;
};

export async function commitmentPreimage(input: ClaimInput) {
  if (input.secret.length !== 32) throw new Error('Invalid claim secret length.');
  return xdr.ScVal.scvVec([
    bytes(utf8.encode(commitmentDomain)),
    bytes(await sha256(utf8.encode(input.networkPassphrase))),
    address(input.escrow),
    bytes(hex32(input.paymentId)),
    address(input.recipient),
    bytes(input.secret),
  ]).toXDR();
}

export async function claimCommitment(input: ClaimInput) {
  return toHex(await sha256(await commitmentPreimage(input)));
}
