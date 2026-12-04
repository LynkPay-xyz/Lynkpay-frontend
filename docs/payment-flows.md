# Payment and claim flows

## Create and share

1. Select a deployment-enabled Stellar asset, exact decimal amount, and expiry duration. The form converts seven-decimal SAC amounts into integer strings and bases the expiry on a recent closed ledger.
2. Generate 32 random bytes with Web Crypto. Send SHA-256 of those raw bytes to the Rust preparation route with an idempotency key.
3. Sign in Freighter, submit the signed XDR, and poll its hash. Share becomes available after backend confirmation and a live escrow read verify that the payment and secret hash match.
4. Copy, share, or download the private QR. Save the link privately before leaving the browser session.

If submission is uncertain, use “Check confirmation” to poll the same hash. Keep the send tab open while settlement is pending so it can retain the creation secret in memory. If you lose the link and the secret is no longer in memory, the escrow can still refund the original sender after expiry.

## Commit and reveal

1. The recipient opens the complete private link. The browser removes the fragment from the address bar and verifies the secret against the live escrow hash locally.
2. The recipient connects Freighter on the correct network. Where eligible, the backend can sponsor account creation and a credit-asset trustline. A funded wallet pays claim fees.
3. The browser derives the canonical Soroban commitment and asks the Rust API to prepare or recover it. The wallet authorizes the commitment. A confirmed commitment includes the original ledger and the minimum reveal ledger.
4. The browser checks live commitment storage, ledger sequence, TTL, and payment expiry. It unlocks reveal only when the required ledger closes. To recover, reopen the original private link, connect the same wallet, and choose “Register or recover claim.”
5. The browser prepares the contract’s `claim_payment` invocation, simulates it on the configured RPC, and obtains the recipient’s signature. The signed envelope goes only to the reveal endpoint. The Rust API validates the exact invocation and live state before submitting.

If a reveal fails, assume the secret has been exposed. The UI records the attempt’s hash and deadline, checks the transaction and live payment, and requires an explicit new wallet authorization after the earlier attempt finishes or expires. An uncertain reveal is never automatically broadcast again.

## Expiry and recovery

The contract uses ledger close time. A payment can remain pending on-chain while eligible for refund. If the optional backend refund worker is enabled, it submits the contract refund to the original sender after the deadline. The payment page also lets a funded wallet authorize the contract’s permissionless refund. It submits directly to Stellar and checks confirmation through the Rust transaction lookup and live payment state. Funds always return to the sender recorded in escrow.

A missing live payment may be archived. On a claim link, a funded fee payer can authorize the backend’s restoration envelope and check live payment state again after confirmation. Temporary commitment entries must be re-registered if they expire. [Backend recovery documentation](https://github.com/LynkPay-xyz/Lynkpay-backend/blob/68af7b33bb46b2c4bda990f41873b16fb7700889/docs/api.md)
