# Contributing

Run the app and checks using the instructions in [README](README.md). Use the checked-in lockfile and split commits by behavior so reviewers can verify each change independently.

When changing a route or wire type, export the generated specification from the Rust backend and run `npm run generate:api`. Keep contract fixtures byte-for-byte with the upstream source. Record the source commit when updating fixtures.

Use Playwright’s isolated fixture for browser flow tests. Live Testnet acceptance uses disposable user-owned wallets through Freighter and separately configured sponsorship. Keep wallet material and private payment links out of repository files, terminal output, screenshots, and issue reports.
