import { Address, rpc, scValToNative } from '@stellar/stellar-sdk';
import { requireEscrow } from '@/config/deployment';
import type { Payment } from '@/lib/api-client';
import { toHex } from '@/lib/crypto';
import { stellarRpc } from '@/lib/stellar';

export async function paymentMetadata(payment: Payment) {
  const server = await stellarRpc();
  const [creation, claim] = await Promise.all([
    payment.creation_transaction_hash ? server.getTransaction(payment.creation_transaction_hash).catch(() => null) : null,
    payment.claim_transaction_hash ? server.getTransaction(payment.claim_transaction_hash).catch(() => null) : null,
  ]);
  const escrow = Address.fromString(requireEscrow()).toScAddress();
  const contractId = escrow.type === 'scAddressTypeContract' ? escrow.contractId.toXDR('base64') : '';
  const events = claim?.status === rpc.Api.GetTransactionStatus.SUCCESS ? claim.events.contractEventsXdr.flat() : [];
  const event = events.find((item) => {
    if (item.contractId?.toXDR('base64') !== contractId) return false;
    const [name, id, recipient] = item.body.value.topics;
    return name?.type === 'scvSymbol' && scValToNative(name) === 'payment_claimed'
      && id?.type === 'scvBytes' && toHex(id.value.value) === payment.id && recipient?.type === 'scvAddress';
  });
  const recipient = event ? Address.fromScVal(event.body.value.topics[2]).toString() : undefined;
  return {
    createdAt: creation?.status === rpc.Api.GetTransactionStatus.SUCCESS && Number.isFinite(creation.createdAt) ? creation.createdAt * 1000 : undefined,
    recipient,
  };
}
