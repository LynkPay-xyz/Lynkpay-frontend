import { StrKey } from '@stellar/stellar-sdk';
import { z } from 'zod';
import { storageScope } from '@/config/deployment';
import { hexId } from '@/lib/api-client';

const row = z.object({
  id: hexId,
  time: z.number().int().positive(),
  description: z.string().max(140).optional(),
  recipient: z.string().refine(StrKey.isValidEd25519PublicKey).optional(),
});
export type JournalEntry = z.infer<typeof row>;
export const journalEvent = 'lynkpay:journal';
const memory = new Map<string, JournalEntry[]>();
const key = (wallet: string) => `lynkpay:journal:${storageScope}:${wallet}`;

export function readJournal(wallet: string) {
  const storageKey = key(wallet);
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    const items = z.array(row).safeParse(stored);
    if (items.success && !memory.has(storageKey)) return items.data;
  } catch { /* Session memory is available when browser storage is blocked. */ }
  return memory.get(storageKey) ?? [];
}

export function recordPayment(wallet: string, input: JournalEntry) {
  const entry = row.parse(input);
  const existing = readJournal(wallet);
  const previous = existing.find((item) => item.id === entry.id);
  const items = [{ ...previous, ...entry, time: previous?.time ?? entry.time }, ...existing.filter((item) => item.id !== entry.id)].slice(0, 150);
  const storageKey = key(wallet);
  try {
    localStorage.setItem(storageKey, JSON.stringify(items));
    memory.delete(storageKey);
  } catch {
    memory.set(storageKey, items);
  }
  window.dispatchEvent(new Event(journalEvent));
}
