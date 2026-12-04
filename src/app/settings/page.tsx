import type { Metadata } from 'next';
import { Card, Page } from '@/components/ui/primitives';
import { WalletPanel } from '@/features/wallet/components/wallet-panel';
import { Preferences } from '@/features/payments/components/preferences';

export const metadata: Metadata = { title: 'Settings' };

export default function SettingsPage() {
  return <Page title="Settings" subtitle="Manage your wallet connection and review payment security.">
    <WalletPanel />
    <Preferences />
    <Card><h2 className="font-bold">Payment security</h2>
      <p className="mt-3 leading-relaxed text-[var(--muted)]">Freighter controls your keys. Review the account, network, and transaction in your wallet before signing. Keep full claim links private and store your copy somewhere you trust.</p>
    </Card>
  </Page>;
}
