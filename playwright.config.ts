import { defineConfig, devices } from '@playwright/test';
import { Networks } from '@stellar/stellar-sdk';

const port = 3100;
const origin = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 65_000,
  expect: { timeout: 30_000 },
  use: { baseURL: origin, trace: 'retain-on-failure', acceptDownloads: true },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run dev -- --hostname 127.0.0.1 --port ${port}`,
    url: origin,
    timeout: 120_000,
    env: {
      NEXT_TELEMETRY_DISABLED: '1',
      NEXT_PUBLIC_STELLAR_RPC_URL: `${origin}/test-stellar-rpc`,
      NEXT_PUBLIC_STELLAR_NETWORK_PASSPHRASE: Networks.TESTNET,
      NEXT_PUBLIC_STELLAR_ESCROW_ADDRESS: 'CBBUGQ2DINBUGQ2DINBUGQ2DINBUGQ2DINBUGQ2DINBUGQ2DINBUHSPU',
      NEXT_PUBLIC_LYNKPAY_ASSETS: 'native,USD:GBDUOR2HI5DUOR2HI5DUOR2HI5DUOR2HI5DUOR2HI5DUOR2HI5DUPJKH',
    },
  },
});
