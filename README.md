# LynkPay frontend

LynkPay lets a sender lock Stellar assets in Soroban escrow and send the recipient a private claim link. Recipients connect a Stellar wallet when they are ready to accept the payment. LynkPay uses the existing Rust API and escrow contract for transaction preparation, settlement, and recovery.

## Run locally

Use Node.js 22.13 or later. Start the [Rust backend](https://github.com/LynkPay-xyz/Lynkpay-backend) with PostgreSQL, a deployed escrow, an asset allowlist, and an active indexer. Match the frontend’s network, escrow, and assets to that deployment.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000 and install Freighter on the network selected in `.env.local`. For Testnet settlement, use disposable funded wallets for the sender and recipient.

| Variable | Configuration |
| --- | --- |
| `LYNKPAY_BACKEND_URL` | Backend origin reachable from Next.js. Defaults to `http://127.0.0.1:8080`. |
| `NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE` | Exact network passphrase shared by backend, wallet, and RPC. Defaults to Testnet. |
| `NEXT_PUBLIC_STELLAR_RPC_URL` | Browser-accessible Stellar RPC that allows the app origin. Defaults to the public Testnet endpoint. |
| `NEXT_PUBLIC_STELLAR_ESCROW_ADDRESS` | Deployed LynkPay contract StrKey. Use the same address as `STELLAR_ESCROW_ADDRESS` on the backend. |
| `NEXT_PUBLIC_LYNKPAY_ASSETS` | Comma-separated Stellar asset descriptors such as `native` or `CODE:GISSUER`. Include only assets the Rust backend and escrow allow. |

Set `NEXT_PUBLIC_*` values before building. Keep any private RPC credentials off the frontend. Deploy through HTTPS and configure the backend’s `INDEXER_START_LEDGER` so creation and settlement events can be indexed.

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Product explanation and send entry point |
| `/dashboard` | Wallet, payment counts, and recent payments recorded in this browser |
| `/send` | Prepare, sign, and confirm a new payment |
| `/payment/[id]` | Settlement status, private link, QR preview, and PNG download |
| `/claim/[id]` | Verify the link, set up the recipient wallet, commit, and reveal |
| `/history` | Search, filter, paginate, and add known payments |
| `/settings` | Network, wallet, display preferences, and security information |

The backend exposes payment lookups by ID. Dashboard counters and history cover wallet-scoped records on the current device. The sender’s description is also local. The payment page can authorize the escrow refund after expiry. The backend refund worker can automate this when enabled.

## Verification

```sh
sh scripts/check.sh
npx playwright install --with-deps chromium
npm run e2e
```

Browser tests intercept Rust responses, Stellar RPC calls, and Freighter messages. They execute the production frontend code with synthetic keys held by the Playwright process. Real-wallet acceptance should also cover send, account sponsorship, trustline sponsorship, claim, and expiry/refund on the deployment’s Testnet instance.

- [Architecture](docs/architecture.md)
- [Wallet integration](docs/wallet-integration.md)
- [Payment flows](docs/payment-flows.md)
- [Security](docs/security.md)
- [Contributing](CONTRIBUTING.md)
- [Apache-2.0 license](LICENSE)
