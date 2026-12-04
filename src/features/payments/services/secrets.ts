import { encodeSecret } from '@/lib/crypto';

const vault = new Map<string, { secret: Uint8Array; expiry: number }>();

export function rememberSecret(id: string, secret: Uint8Array, expiry: number) {
  for (const [key, entry] of vault) if (entry.expiry <= Date.now() / 1000) vault.delete(key);
  vault.set(id, { secret: Uint8Array.from(secret), expiry });
}

export function shareableUrl(id: string, origin: string) {
  const entry = vault.get(id);
  if (!entry || entry.expiry <= Date.now() / 1000) {
    vault.delete(id);
    return null;
  }
  return new URL(`/claim/${id}#${encodeSecret(entry.secret)}`, origin).toString();
}
