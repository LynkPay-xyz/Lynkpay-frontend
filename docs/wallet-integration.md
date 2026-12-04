# Wallet integration

Freighter supplies the user’s public address and network passphrase. LynkPay checks the passphrase against deployment configuration before a transaction is prepared. Before requesting a signature it verifies Freighter’s active account and network again, then checks the returned signature, transaction hash, and any existing sponsor signatures. Disconnect clears the app’s in-memory connection. Wallet extension permissions can be managed inside Freighter.

Install Freighter from its official distribution. Create or import an account using the wallet’s own setup. To receive a payment, use the same account for commitment and reveal. The wallet must be able to sign and pay Soroban resource fees in XLM. [Freighter](https://www.freighter.app/)

## Recipient onboarding

Account activation checks live Stellar ledger state. If the recipient’s G address has no account, the frontend can request sponsorship through `POST /api/v1/sponsorship/accounts`. For a configured credit asset, it checks whether the recipient has a trustline and can request `POST /api/v1/sponsorship/trustlines`. A payment to the asset issuer needs no trustline to its own account.

Each Rust endpoint returns a partially signed envelope. Freighter adds the recipient signature and the frontend submits the complete envelope to the Rust API. After confirmation, it rechecks the account or trustline against Stellar. Sponsored accounts begin with zero XLM. Fund them before the commit and reveal. For a sponsorship-disabled or ineligible account use the wallet’s account activation and trustline tools. [Rust sponsorship configuration](https://github.com/LynkPay-xyz/Lynkpay-backend/blob/68af7b33bb46b2c4bda990f41873b16fb7700889/docs/sponsorship.md)

Real-wallet acceptance should verify that the supported Freighter release signs as the intended unactivated account and preserves the sponsor’s existing signature. The tests verify this contract with simulated extension responses and real SDK signature checks.
