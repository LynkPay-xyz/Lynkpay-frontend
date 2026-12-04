export function generateSecret() {
  return crypto.getRandomValues(new Uint8Array(32));
}

export async function sha256(bytes: Uint8Array) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', Uint8Array.from(bytes)));
}

export const toHex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

export function hex32(hex: string) {
  if (!/^[a-f0-9]{64}$/.test(hex)) throw new Error('Expected a valid 32-byte identifier.');
  return Uint8Array.from({ length: 32 }, (_, index) => parseInt(hex.slice(index * 2, index * 2 + 2), 16));
}

export function encodeSecret(secret: Uint8Array) {
  if (secret.length !== 32) throw new Error('Expected a 32-byte payment secret.');
  return btoa(String.fromCharCode(...secret)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function decodeSecret(fragment: string) {
  const value = fragment.replace(/^#/, '');
  if (!/^[A-Za-z0-9_-]{43}$/.test(value)) throw new Error('Use the complete private claim link from the sender.');
  const secret = Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/') + '='), (byte) => byte.charCodeAt(0));
  if (encodeSecret(secret) !== value) throw new Error('The private claim link contains an invalid secret.');
  return secret;
}
