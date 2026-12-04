'use client';

import { useEffect } from 'react';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type Payment } from '@/lib/api-client';
import { journalEvent, readJournal, type JournalEntry } from '../services/journal';

export type HistoryEntry = { entry: JournalEntry; payment?: Payment; loading: boolean };

export function useJournal(wallet: string | undefined) {
  const client = useQueryClient();
  const local = useQuery({
    queryKey: ['payment-journal', wallet], queryFn: () => wallet ? readJournal(wallet) : [],
    enabled: Boolean(wallet), staleTime: Infinity,
  });

  useEffect(() => {
    function update() { void client.invalidateQueries({ queryKey: ['payment-journal', wallet] }); }
    window.addEventListener(journalEvent, update);
    window.addEventListener('storage', update);
    return () => { window.removeEventListener(journalEvent, update); window.removeEventListener('storage', update); };
  }, [client, wallet]);

  const entries = local.data ?? [];
  const payments = useQueries({
    queries: entries.map(({ id }) => ({
      queryKey: ['payment', id],
      queryFn: ({ signal }: { signal: AbortSignal }) => api.paymentStatus(id, signal),
      staleTime: 60_000,
      retry: false,
    })),
  });
  const rows: HistoryEntry[] = entries.map((entry, index) => ({ entry, payment: payments[index].data, loading: payments[index].isPending }));
  return { rows, loading: Boolean(wallet && local.isPending), refresh: () => client.invalidateQueries({ queryKey: ['payment'] }) };
}
