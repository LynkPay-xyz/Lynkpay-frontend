import { z } from 'zod';
import { storageScope } from '@/config/deployment';
import { hexId } from '@/lib/api-client';

const attemptSchema = z.object({ hash: hexId.optional(), expires: z.number().int().positive() });
export type ClaimAttempt = z.infer<typeof attemptSchema>;
type Phase = 'commit' | 'reveal';

const memory = new Map<string, ClaimAttempt>();
const key = (id: string, recipient: string, phase: Phase) => `lynkpay:${phase}:${storageScope}:${id}:${recipient}`;

export function readAttempt(id: string, recipient: string, phase: Phase): ClaimAttempt | null {
  const index = key(id, recipient, phase);
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(index) ?? 'null');
    const result = attemptSchema.safeParse(raw);
    if (result.success && result.data) return result.data;
  } catch { /* A running tab can reconcile without persistent storage. */ }
  return memory.get(index) ?? null;
}

export function saveAttempt(id: string, recipient: string, phase: Phase, input: ClaimAttempt) {
  const index = key(id, recipient, phase);
  const attempt = attemptSchema.parse(input);
  memory.set(index, attempt);
  try { localStorage.setItem(index, JSON.stringify(attempt)); } catch { /* Retain the hash in memory. */ }
}

export function clearAttempt(id: string, recipient: string, phase: Phase) {
  const index = key(id, recipient, phase);
  memory.delete(index);
  try { localStorage.removeItem(index); } catch { /* A failed storage read will use memory. */ }
}
