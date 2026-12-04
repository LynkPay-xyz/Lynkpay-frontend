# Stellar Testnet acceptance

**Run date** December 4, 2026. **Network** Stellar Testnet, Protocol 30. **Escrow** `CCBDYKK7ET2Z7BLRDG535KWC5X64Y5AQ2CPE65LSFXD2PMPTG7LEFN3Z`. **Native XLM SAC** `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`.

## Verification scope

| Layer | Result |
| --- | --- |
| Local automated checks | TypeScript, ESLint, the production build, and 25 Vitest tests passed. Six upstream XDR and SHA-256 vectors match. |
| Simulated browser coverage | Playwright exercises the frontend lifecycle, including wallet approval and rejection, QR sharing, sponsorship, two-ledger recovery, failed reveal, and refund. It supplies simulated extension and RPC responses. |
| Live browser read | LynkPay rendered the new `claimed` and `refunded` states documented below. Both payment pages returned HTTP 200 with `Referrer-Policy: no-referrer` and `Cache-Control: no-store`. The earlier refunded payment lookup also returned HTTP 200 through the Rust payment-status endpoint. |
| Real wallet extension | The official Chrome Web Store distribution loaded in an isolated Chromium profile as Varial Wallet 5.53.1. The existing Freighter SDK opened the wallet’s onboarding window when the app requested access. Canceling the pending request in LynkPay restored the Connect Freighter control. New wallet setup stopped at the Terms of Use checkbox pending authorization. |
| Live writes | The sections below record real public Testnet settlements through the Rust API and Stellar RPC using disposable SDK signers. The sender and recipient transactions in this run were signed outside the browser. |

[Official extension distribution](https://chromewebstore.google.com/detail/freighter/bcacfldlkkdogcmkkibnjlakofdplcbk) · [Stellar Foundation rebrand announcement](https://stellar.org/blog/foundation-news/freighter-is-now-varial) · [Extension terms](https://varialwallet.com/terms)

## Disposable signing accounts

| Role | Public address |
| --- | --- |
| Sender and credit-asset issuer | `GBA6PMBCOHHSXNC5GC4Z6XI2WEYFHV23NWPPPNVMJVRMD52KBBXDWRFC` |
| Recipient and refund fee payer | `GCGNB7H63ESJCVHDNFDRNLIDMPQEXCRNSUVFPZEKNL3FUP5YAVMXPEQQ` |
| Backend sponsor | `GD2ROMOJBLAQL66SYX3VRITOI47PX2IFTVTPUOZZ3R67IOBALM6CYOT5` |

The Rust service used a fresh PostgreSQL database, indexed from ledger 6074801, and authorized the recipient and the `LPA` trustline in the sponsor policy. Friendbot funded the sender and sponsor. The sponsored recipient received 4 XLM from the test sender to cover Soroban fees.

## Payment creation and claim

Payment ID `7d90034642aabc5596c095d3d1e53bf9bf8c147a5533f333c04d9da64233e0a9`. Amount 0.1 XLM.

| Step | Ledger | Transaction hash |
| --- | ---: | --- |
| Rust-prepared create, confirmed pending | 6074807 | `297796c7b5f3c5b1e94d7073a8fbddf329d79dc2ad679cb5d297df8890689a32` |
| Recipient commitment, confirmed | 6074809 | `0ee574902166eca41da9e27cdb822f8f458dd9152a05f691438190381b4fa4e8` |
| Reveal and claim settlement | 6074812 | `34fa855b19f9062d125554b9473106881999650c7c2d004009007d052d9657d9` |

The Rust API reported minimum reveal ledger 6074811. The test read Stellar RPC until that ledger had closed before preparing or simulating the reveal. The API transitioned from `pending` to `claimed`. The recipient balance moved from 39,994,182 to 40,983,284 stroops. Adding the 10,898-stroop claim fee back to the balance increase yields the exact 1,000,000-stroop payment.

## Sponsorship

| Step | Ledger | Transaction hash |
| --- | ---: | --- |
| Account activation with zero starting balance | 6074804 | `fbf7108515df159fb53933eca2764897ed94e11f86e9d038ddda38134a6ac548` |
| LPA trustline entry confirmed in Stellar RPC | 6074805 | `259f62604aff231477c818e1d82160cef229fbcac136e425beb92ae61dbbd999` |

The Rust service issued the partially signed envelopes and accepted the recipient signatures. It rejected a sponsor-only envelope with HTTP 400 `invalid_signed_envelope` and a non-allowlisted recipient with HTTP 403 `sponsorship_ineligible`. Duplicate account preparation before and after settlement and a duplicate trustline request after settlement returned HTTP 429 `sponsorship_rate_limited` in the cooldown window.

## Separate expired payment and refund

Payment ID `0d357c8a73e14c908dc67c10591737750d6adfcf81e579ec2bd70b3abea11189`. Amount 0.1 XLM.

| Step | Ledger | Transaction hash |
| --- | ---: | --- |
| Rust-prepared payment creation | 6074814 | `fcb25cb96ad00529b9da7a4061f3e2c450869b3fffcbdf27d424bc80e687d0c6` |
| First observed closed ledger at or after expiry | 6074822 | — |
| Recipient-authorized permissionless refund | 6074823 | `a3574be8016caba0e300db93cff89a0fdf338d62dafb9c2d26240b82314387ca` |

The escrow deadline was Unix time 1796397757. The Rust API reported `pending` at the expiry gate and later reconciled to `refunded` with the refund hash. The recipient paid the transaction fee. The sender’s XLM balance increased from 99,957,779,094 to 99,958,779,094 stroops, exactly the amount locked into escrow.

## Security review

- The browser consumes the fragment into memory and replaces the history entry with a fragment-free URL. Creation sends the raw secret’s SHA-256 hash. The commitment sends its canonical XDR hash. Browser flow tests cover fragment removal and check that browser storage excludes the secret.
- Next.js serves claim and payment routes with a no-referrer policy and no-store cache controls. A pasted link or exported QR can still be retained by its destination, browser extensions, or clipboard tools.
- The Rust reveal request and configured RPC simulation contain the secret once the commitment is mature. The SDK integration wraps simulation failures in sanitized messages. The Rust request middleware logs request ID, method, status, and elapsed time rather than bodies. Production proxy logging and the official wallet's transaction-scanning data path still require deployment verification.
- The wallet adapter checks the active account and passphrase before signing, then checks the returned transaction hash and signatures. The Rust backend scopes signed transaction submission to prepared operations. Payment creation uses an idempotency key and the frontend reconciles ambiguous attempts by hash before re-preparing.
- Failed reveal recovery stays manual. The frontend records only the attempt hash and deadline, checks fresh transaction and payment state, and requires a new authorization. Simulated tests cover failed reveal recovery and expired payment gating. Live failure injection and real extension rejection are outstanding.

## Outstanding acceptance

Finish the disposable wallet setup in the official extension, then repeat the creation, claim and refund through LynkPay using real wallet approval prompts. Record successful connection, public key retrieval, network mismatch and recovery, rejection handling, disconnection, sponsorship signing, and resulting ledger evidence. Keep acceptance traces and screenshots away from recovery words, private keys, unsigned or signed reveal envelopes, and full claim links.

The running OpenAPI exposes per-payment lookups. The wallet-scoped endpoint and response contract require backend work. [Cross-device history proposal](cross-device-history.md)
