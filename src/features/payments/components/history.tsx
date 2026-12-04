'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, field, Notice, Status } from '@/components/ui/primitives';
import { assetById, networkPassphrase } from '@/config/deployment';
import { WalletPanel } from '@/features/wallet/components/wallet-panel';
import { api, isId } from '@/lib/api-client';
import { usePageSize } from '@/store/preferences';
import { useWallet } from '@/store/wallet';
import { useJournal, type HistoryEntry } from '../hooks/use-journal';
import { fromUnits } from '../schemas';
import { recordPayment } from '../services/journal';
import { paymentMetadata } from '../services/metadata';
import { TransactionLink } from './payment-details';

function HistoryRow({ row }: { row: HistoryEntry }) {
  const { entry, payment, loading } = row;
  const metadata = useQuery({
    queryKey: ['payment-metadata', entry.id, payment?.creation_transaction_hash, payment?.claim_transaction_hash],
    queryFn: () => payment ? paymentMetadata(payment) : Promise.resolve(null),
    enabled: Boolean(payment?.creation_transaction_hash || payment?.claim_transaction_hash),
    staleTime: Infinity,
    retry: false,
  });
  const date = metadata.data?.createdAt;
  const dateLabel = new Date(date ?? entry.time).toLocaleDateString();
  const hash = payment?.claim_transaction_hash ?? payment?.refund_transaction_hash ?? payment?.creation_transaction_hash;
  return <tr className="border-t border-[var(--line)] align-top">
    <td className="px-3 py-3"><Link href={`/payment/${entry.id}`} className="inline-block max-w-52 break-all font-semibold text-[var(--green)] underline">{entry.id}</Link>{entry.description && <p className="mt-1 max-w-52 break-words text-[var(--muted)]">{entry.description}</p>}</td>
    <td className="px-3 py-3">{payment ? `${fromUnits(payment.amount)} ${assetById(payment.asset)?.label ?? payment.asset}` : '—'}</td>
    <td className="whitespace-nowrap px-3 py-3">{dateLabel}{!date && <span className="block text-xs text-[var(--muted)]">Recorded date</span>}</td>
    <td className="max-w-48 break-all px-3 py-3">{payment?.sender ?? '—'}</td>
    <td className="max-w-48 break-all px-3 py-3">{metadata.data?.recipient ?? entry.recipient ?? '—'}</td>
    <td className="px-3 py-3"><Status value={payment?.status ?? (loading ? 'loading' : 'unavailable')} /></td>
    <td className="max-w-44 break-all px-3 py-3"><TransactionLink hash={hash} /></td>
  </tr>;
}

export function HistoryTable({ rows }: { rows: HistoryEntry[] }) {
  return <div className="overflow-x-auto rounded-xl border border-[var(--line)]" tabIndex={0} role="region" aria-label="Payment history table">
    <table className="w-full text-left text-sm">
      <thead className="bg-[#edf5ee]"><tr>{['Payment ID', 'Amount / asset', 'Date', 'Sender', 'Recipient', 'Status', 'Transaction'].map((title) => <th key={title} scope="col" className="whitespace-nowrap px-3 py-3">{title}</th>)}</tr></thead>
      <tbody>{rows.map((row) => <HistoryRow key={row.entry.id} row={row} />)}</tbody>
    </table>
  </div>;
}

export function PaymentHistory() {
  const wallet = useWallet((state) => state.wallet);
  const address = wallet?.passphrase === networkPassphrase ? wallet.address : undefined;
  const { rows, loading, refresh } = useJournal(address);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(0);
  const [input, setInput] = useState('');
  const [adding, setAdding] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean }>();
  const pageSize = usePageSize();

  const search = query.trim().toLowerCase();
  const filtered = rows.filter(({ entry, payment }) =>
    (status === 'all' || (payment?.status ?? 'unavailable') === status)
    && [entry.id, entry.description, entry.recipient, payment?.sender, payment?.asset,
      payment?.creation_transaction_hash, payment?.claim_transaction_hash, payment?.refund_transaction_hash,
      payment && assetById(payment.asset)?.label,
    ].some((value) => value?.toLowerCase().includes(search)));
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages - 1);

  async function track(event: FormEvent) {
    event.preventDefault();
    if (!address || adding) return;
    const id = input.trim().toLowerCase();
    if (!isId(id)) { setFeedback({ text: 'Enter the full 64-character payment ID.', error: true }); return; }
    setAdding(true);
    setFeedback(undefined);
    try {
      const payment = await api.payment(id);
      const owner = payment.sender === address;
      const meta = owner ? null : await paymentMetadata(payment);
      if (!owner && meta?.recipient !== address) throw new Error('The connected wallet could not be verified as the sender or recipient.');
      recordPayment(address, { id, time: Date.now(), recipient: meta?.recipient });
      setInput('');
      setFeedback({ text: 'Payment added to this browser’s history.' });
    } catch (failure) {
      setFeedback({ text: failure instanceof Error ? failure.message : 'Payment could not be added.', error: true });
    } finally { setAdding(false); }
  }

  async function update() {
    setRefreshing(true);
    try { await refresh(); } finally { setRefreshing(false); }
  }

  return <>
    <WalletPanel />
    {address && <>
      <Card className="space-y-4">
        <h2 className="font-bold">Find a payment</h2>
        <div className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
          <label className="space-y-2 text-sm font-semibold"><span className="flex items-center gap-2"><Search size={16} aria-hidden /> Search</span>
            <input className={field} value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder="ID, asset, address, or hash" />
          </label>
          <label className="space-y-2 text-sm font-semibold">Status
            <select className={field} value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }}>
              <option value="all">All statuses</option><option value="pending">Pending</option><option value="claimed">Claimed</option><option value="refunded">Refunded</option><option value="unavailable">Unavailable</option>
            </select>
          </label>
          <Button variant="secondary" disabled={refreshing} onClick={() => void update()}>{refreshing ? 'Refreshing…' : 'Refresh status'}</Button>
        </div>
        {loading ? <Notice>Loading payments recorded on this device…</Notice> : filtered.length ? <>
          <HistoryTable rows={filtered.slice(current * pageSize, (current + 1) * pageSize)} />
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <span>Page {current + 1} of {pages} · {filtered.length} payments</span>
            <div className="flex gap-2"><Button variant="secondary" disabled={current <= 0} onClick={() => setPage(current - 1)}>Previous</Button><Button variant="secondary" disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}>Next</Button></div>
          </div>
        </> : <Notice>{rows.length ? 'No payments match your search.' : 'No payments recorded for this wallet on this device.'}</Notice>}
      </Card>
      <Card>
        <form onSubmit={(event) => void track(event)} className="flex flex-wrap items-end gap-3">
          <label className="min-w-52 flex-1 space-y-2 text-sm font-semibold">Track by payment ID<input className={field} value={input} autoComplete="off" onChange={(event) => setInput(event.target.value)} /></label>
          <Button type="submit" disabled={adding}>{adding ? 'Checking payment…' : 'Add payment'}</Button>
        </form>
        {feedback && <div className="mt-3"><Notice error={feedback.error}>{feedback.text}</Notice></div>}
      </Card>
    </>}
  </>;
}
