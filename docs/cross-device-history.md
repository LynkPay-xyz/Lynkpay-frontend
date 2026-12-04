# Cross-device payment history

The generated Rust OpenAPI served during Testnet acceptance exposes individual lookups at `GET /api/v1/payments/{id}` and `GET /api/v1/payments/{id}/status`. It has no wallet-scoped list, discovery, or history cursor. The browser journal is a device-local convenience and can be lost when browser data is cleared.

## Proposed Rust API contract

The following interface is a backend proposal. Add it to the generated OpenAPI before the frontend consumes it.

```http
GET /api/v1/accounts/{address}/payments?direction=all&status=claimed&limit=25&cursor=…
```

- `address` is a Stellar G address. The server verifies control of that address with a short-lived, one-time wallet-signature challenge scoped to the deployment and domain. The challenge requires no on-chain transaction.
- `direction` is `sent`, `received`, or `all`. A received list includes payments whose indexed claim event identifies this address as the confirmed recipient. A pending payment has no confirmed recipient.
- Optional `status` uses the existing `pending`, `claimed`, and `refunded` wire values. An expired payment remains pending until the refund settles.
- `limit` defaults to 25 and has a bounded maximum. The service orders rows by descending creation ledger and a stable payment-ID tie breaker. It binds opaque cursors to the wallet, network, filter, and an indexing boundary to keep pages stable.
- The service queries indexed payment events. It reports indexer progress so the caller can show when recent activity may still be indexing.

```ts
type AccountPaymentPage = {
  payments: Array<{
    id: string;
    sender: string;
    recipient: string | null;
    asset: string;
    amount: string;
    expiry: number;
    status: 'pending' | 'claimed' | 'refunded';
    created_at: number;
    created_ledger: number;
    creation_transaction_hash: string;
    claim_transaction_hash: string | null;
    refund_transaction_hash: string | null;
  }>;
  next_cursor: string | null;
  indexed_through_ledger: number;
};
```

The service returns HTTP 400 for invalid filters or cursors, 401 for missing or expired wallet proof, 403 for a proof scoped to a different address, and 503 when the indexer state cannot be reported. It excludes claim secrets, secret hashes, signed envelopes, and locally entered descriptions. The frontend can keep the device journal as an explicitly local overlay for optional descriptions.

[Generated API](openapi.json) · [Contract events and payment state](https://github.com/LynkPay-xyz/Lynkpay-contract/blob/f658f00b551110448611e2c964b095a3412828cb/docs/contract-interface.md)
