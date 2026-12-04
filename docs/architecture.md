# Frontend architecture

```text
src/
  app/                 App Router pages and shared layout
  components/          Shared layout and shadcn-style UI primitives
  config/              Stellar network, escrow, assets, and explorer configuration
  features/
    claims/            Commitment encoding, eligibility, reveal, recovery
    payments/          Create, share, dashboard, history, and local journal
    qr/                QR rendering and PNG export
    sponsorship/       Recipient activation and trustline sponsorship
    transactions/      Wallet authorization and confirmation polling
    wallet/            Freighter adapter and connection controls
  lib/                 Rust API transport, cryptography, XDR, and Stellar RPC
  store/               Wallet session state and local display preferences
  tests/               Vitest, React Testing Library, and upstream fixtures
  types/               Generated OpenAPI types
e2e/                   Playwright specs and isolated test doubles
docs/                  Developer guides and generated API snapshot
```

Next.js serves the application and rewrites same-origin `/api/v1/*` requests to the configured Rust API. The frontend uses Zod at the API boundary and TanStack Query for read caching and polling. Transaction writes run from explicit user actions. Hook Form validates input before preparing a payment. Zustand keeps connection metadata in memory while navigating between routes.

The API snapshot was exported from the Rust service’s generated endpoint and covers its 13 documented operations. Refresh it after a backend interface change.

```sh
curl --fail http://127.0.0.1:8080/api/v1/openapi.json -o /tmp/lynkpay-openapi.json
python3 -m json.tool /tmp/lynkpay-openapi.json docs/openapi.json
npm run generate:api
```

Review [the pinned OpenAPI snapshot](openapi.json), [Rust API documentation](https://github.com/LynkPay-xyz/Lynkpay-backend/blob/68af7b33bb46b2c4bda990f41873b16fb7700889/docs/api.md), and [escrow interface](https://github.com/LynkPay-xyz/Lynkpay-contract/blob/f658f00b551110448611e2c964b095a3412828cb/docs/contract-interface.md) together when upgrading.

The API and ledger lookup remain the authority for payment status. The wallet-scoped browser journal stores up to 50 tracked payment IDs, descriptions, recorded dates, and known recipient addresses. Dates and recipients are enriched from confirmed transaction metadata when the RPC still retains it. A date marked “Recorded date” is the browser journal date. Metadata fields can be unavailable once RPC retention expires.

RPC is accessed directly from the browser for ledger verification, limited metadata reads and reveal simulation. The same-origin backend proxy aggregates upstream rate limits behind its source IP. Use an appropriately configured deployment ingress and validate its rate capacity during load testing.
