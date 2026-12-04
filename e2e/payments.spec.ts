import { expect, test } from '@playwright/test';
import { Networks } from '@stellar/stellar-sdk';
import { id, mockStellar, secret } from './stellar-fixture';

test('landing works at a mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: "Send money to anyone. They don't need a wallet." })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'How it works' })).toBeVisible();
  await page.getByRole('link', { name: 'Create a payment' }).click();
  await expect(page.getByRole('heading', { name: 'Send a payment' })).toBeVisible();
});

test('wallet mismatch prevents sending', async ({ page }) => {
  await mockStellar(page, { role: 'sender', network: Networks.PUBLIC });
  await page.goto('/send');
  await page.getByRole('button', { name: 'Connect Freighter' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Switch Freighter to Testnet' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Review and send' })).toBeDisabled();
});

test('payment settles before the private link and downloadable QR appear', async ({ page }) => {
  const state = await mockStellar(page, { role: 'sender' });
  await page.goto('/send');
  await page.getByRole('button', { name: 'Connect Freighter' }).click();
  await page.getByLabel('Amount').fill('0.00000001');
  await page.getByRole('button', { name: 'Review and send' }).click();
  await expect(page.getByText('Enter up to seven decimal places.')).toBeVisible();
  await page.getByLabel('Amount').fill('1.25');
  await page.getByLabel('Description').fill('Lunch');
  await page.getByRole('button', { name: 'Review and send' }).click();
  await expect(page.getByText(/Waiting for Stellar confirmation and indexing/)).toBeVisible();
  await expect(page.getByLabel('Private payment link')).toHaveCount(0);
  state.permitConfirm = true;
  await expect(page.getByRole('heading', { name: 'Share your payment' })).toBeVisible();
  const url = await page.getByLabel('Private payment link').inputValue();
  expect(url).toMatch(new RegExp(`/claim/${id}#[a-zA-Z0-9_-]{43}$`));
  const transactionSecret = url.split('#')[1];
  expect(JSON.stringify(state.creationBody)).not.toContain(transactionSecret);
  await expect(page.getByRole('img', { name: 'Private payment QR code' })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download QR' }).click();
  expect((await download).suggestedFilename()).toBe(`lynkpay-${id.slice(0, 12)}.png`);
  await page.getByRole('link', { name: 'History', exact: true }).click();
  await expect(page.getByRole('table').getByText('Lunch')).toBeVisible();
  await page.getByRole('textbox', { name: 'Search' }).fill('nonexistent');
  await expect(page.getByText('No payments match your search.')).toBeVisible();
  await page.getByRole('textbox', { name: 'Search' }).fill('Lunch');
  await page.getByLabel('Status').selectOption('refunded');
  await expect(page.getByText('No payments match your search.')).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).not.toContain(transactionSecret);
});

test('a failed creation never unlocks sharing', async ({ page }) => {
  await mockStellar(page, { role: 'sender', failCreate: true });
  await page.goto('/send');
  await page.getByRole('button', { name: 'Connect Freighter' }).click();
  await page.getByLabel('Amount').fill('1.25');
  await page.getByRole('button', { name: 'Review and send' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'failed transaction' })).toBeVisible();
  await expect(page.getByLabel('Private payment link')).toHaveCount(0);
});

test('claim recovers its commitment and reveals after two closed ledgers', async ({ page }) => {
  const state = await mockStellar(page);
  const url = `/claim/${id}#${secret}`;
  await page.goto(url);
  await expect(page.getByText('Private link verified.')).toBeVisible();
  expect(new URL(page.url()).hash).toBe('');
  await page.getByRole('button', { name: 'Connect Freighter' }).click();
  await page.getByRole('button', { name: 'Register or recover claim' }).click();
  await expect(page.getByText('Waiting for the required two-ledger delay.')).toBeVisible();
  state.sequence = 101;
  await page.goto('/');
  await page.goto(url);
  await page.getByRole('button', { name: 'Connect Freighter' }).click();
  await page.getByRole('button', { name: 'Register or recover claim' }).click();
  await expect(page.getByText(/Latest closed ledger: 101/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reveal and claim' })).toBeDisabled();
  expect(state.simulationCount).toBe(0);
  state.sequence = 102;
  await expect(page.getByRole('button', { name: 'Reveal and claim' })).toBeEnabled();
  await page.getByRole('button', { name: 'Reveal and claim' }).click();
  await expect(page.getByText('This payment has been claimed on Stellar.')).toBeVisible();
  expect(state.revealRequests).toBe(1);
  expect(await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage))).not.toContain(secret);
});

test('failed reveal warns about exposure and requires status reconciliation', async ({ page }) => {
  const state = await mockStellar(page, { failReveal: true });
  await page.goto(`/claim/${id}#${secret}`);
  await page.getByRole('button', { name: 'Connect Freighter' }).click();
  await page.getByRole('button', { name: 'Register or recover claim' }).click();
  await expect(page.getByText('Waiting for the required two-ledger delay.')).toBeVisible();
  state.sequence = 102;
  await page.getByRole('button', { name: 'Reveal and claim' }).click();
  await expect(page.getByText(/secret may already have been exposed/)).toBeVisible();
  await expect(page.getByText(/Stellar reported a failed transaction/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reveal and claim' })).toBeDisabled();
  expect(state.revealRequests).toBe(1);
  await page.getByRole('button', { name: 'Check reveal status' }).click();
  await expect(page.getByRole('button', { name: 'Retry reveal with wallet' })).toBeEnabled();
  expect(state.revealRequests).toBe(1);
});

test('recipient account sponsorship requires wallet authorization and confirmation', async ({ page }) => {
  const state = await mockStellar(page, { uncreated: true });
  await page.goto(`/claim/${id}#${secret}`);
  await page.getByRole('button', { name: 'Connect Freighter' }).click();
  await expect(page.getByRole('button', { name: 'Register or recover claim' })).toBeDisabled();
  await page.getByRole('button', { name: 'Request sponsorship' }).click();
  await expect(page.getByText(/Sponsored transaction confirmed on Stellar/)).toBeVisible();
  expect(state.accountExists).toBe(true);
  await expect(page.getByRole('button', { name: 'Register or recover claim' })).toBeEnabled();
});

test('a wrong but well-formed secret is rejected before wallet connection', async ({ page }) => {
  await mockStellar(page);
  await page.goto(`/claim/${id}#${Buffer.alloc(32).toString('base64url')}`);
  await expect(page.getByRole('alert').filter({ hasText: 'This secret does not match the payment.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Connect Freighter' })).toHaveCount(0);
});

for (const status of ['claimed', 'refunded', 'expired'] as const) {
  test(`${status} payments cannot start a claim`, async ({ page }) => {
    await mockStellar(page, { expired: status === 'expired', status: status === 'expired' ? 'pending' : status });
    await page.goto(`/claim/${id}#${secret}`);
    await expect(page.getByText(new RegExp(`payment (has been |was |has )${status}`))).toBeVisible();
    await expect(page.getByRole('button', { name: 'Connect Freighter' })).toHaveCount(0);
  });
}

test('recipient credit trustline sponsorship adds the recipient signature', async ({ page }) => {
  const state = await mockStellar(page, { credit: true });
  await page.goto(`/claim/${id}#${secret}`);
  await page.getByRole('button', { name: 'Connect Freighter' }).click();
  await expect(page.getByRole('heading', { name: 'Create an asset trustline' })).toBeVisible();
  await page.getByRole('button', { name: 'Request sponsorship' }).click();
  await expect(page.getByText(/Sponsored transaction confirmed on Stellar/)).toBeVisible();
  expect(state.hasTrustline).toBe(true);
  await expect(page.getByRole('button', { name: 'Register or recover claim' })).toBeEnabled();
});

test('refund uses the contract and waits for chain settlement', async ({ page }) => {
  await mockStellar(page, { role: 'sender', expired: true });
  await page.goto(`/payment/${id}`);
  await page.getByRole('button', { name: 'Connect Freighter' }).click();
  await page.getByRole('button', { name: 'Review refund' }).click();
  await expect(page.getByText('refunded', { exact: true })).toBeVisible();
  await expect(page.getByText('Refund transaction', { exact: true })).toBeVisible();
});

test('Freighter rejection never submits a payment', async ({ page }) => {
  const state = await mockStellar(page, { role: 'sender', rejectSign: true });
  await page.goto('/send');
  await page.getByRole('button', { name: 'Connect Freighter' }).click();
  await page.getByLabel('Amount').fill('1.25');
  await page.getByRole('button', { name: 'Review and send' }).click();
  await expect(page.getByText(/Freighter declined or could not sign/)).toBeVisible();
  expect(state.creationBody).not.toBeNull();
  await expect(page.getByLabel('Private payment link')).toHaveCount(0);
});
