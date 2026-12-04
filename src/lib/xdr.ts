import { Address, xdr } from '@stellar/stellar-sdk';
import { hex32 } from './crypto';

export const address = (value: string) => Address.fromString(value).toScVal();
export const bytes = (value: Uint8Array) => xdr.ScVal.scvBytes(value);
export const symbol = (value: string) => xdr.ScVal.scvSymbol(value);
export const paymentKey = (id: string) => xdr.ScVal.scvVec([symbol('Payment'), bytes(hex32(id))]);
export const claimKey = (id: string, recipient: string, commitment: string) =>
  xdr.ScVal.scvVec([symbol('Claim'), bytes(hex32(id)), address(recipient), bytes(hex32(commitment))]);
