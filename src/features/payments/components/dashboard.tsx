'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, Notice } from '@/components/ui/primitives';
import { networkLabel, networkPassphrase } from '@/config/deployment';
import { WalletPanel } from '@/features/wallet/components/wallet-panel';
import { useWallet } from '@/store/wallet';
import { useJournal } from '../hooks/use-journal';
import { HistoryTable } from './history';

export function Dashboard() {
  const wallet = useWallet((state) => state.wallet);
  const address = wallet?.passphrase === networkPassphrase ? wallet.address : undefined;
  const { rows, loading } = useJournal(address);
  const unsettled = rows.some((row) => row.loading);
  const count = (status: string) => unsettled ? '…' : rows.filter((row) => row.payment?.status === status).length;
  return <>
    <div className="flex items-center justify-between gap-3">
      <p className="text-sm font-medium text-[var(--green)]">Stellar {networkLabel}</p>
      <Button asChild><Link href="/send">Create payment</Link></Button>
    </div>
    <WalletPanel />
    {address && <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[['Total payments', rows.length], ['Pending', count('pending')], ['Claimed', count('claimed')], ['Refunded', count('refunded')]].map(([title, value]) =>
          <Card key={title}><h2 className="text-sm font-medium text-[var(--muted)]">{title}</h2><p className="mt-2 text-3xl font-bold">{value}</p></Card>)}
      </div>
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">Recent transactions</h2><Button asChild variant="secondary"><Link href="/history">Full payment history</Link></Button></div>
        {loading ? <Notice>Loading your payment activity…</Notice> : rows.length ? <HistoryTable rows={rows.slice(0, 5)} /> : <Notice>Create a payment or add a known payment from history to see activity here.</Notice>}
      </Card>
    </>}
  </>;
}
