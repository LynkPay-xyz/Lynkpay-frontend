'use client';

import { useQuery } from '@tanstack/react-query';
import { api, isId } from '@/lib/api-client';
import { latestLedger } from '@/lib/stellar';

export function usePayment(id: string) {
  return useQuery({
    queryKey: ['payment', id],
    queryFn: ({ signal }) => api.paymentStatus(id, signal),
    enabled: isId(id),
    refetchInterval: (query) => query.state.data?.status === 'pending' ? 12_000 : false,
  });
}

export function useLedger(active: boolean) {
  return useQuery({ queryKey: ['ledger'], queryFn: latestLedger, enabled: active, refetchInterval: 5_000, staleTime: 2_000 });
}
