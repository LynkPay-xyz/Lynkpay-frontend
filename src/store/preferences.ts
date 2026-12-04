'use client';

import { useSyncExternalStore } from 'react';

export const historySizes = [5, 10, 20] as const;
type Size = typeof historySizes[number];
const key = 'lynkpay:history-page-size';
let fallback: Size = 10;

function read(): Size {
  try {
    const value = Number(localStorage.getItem(key));
    return historySizes.find((size) => size === value) ?? fallback;
  } catch { return fallback; }
}

function subscribe(callback: () => void) {
  window.addEventListener(key, callback);
  window.addEventListener('storage', callback);
  return () => { window.removeEventListener(key, callback); window.removeEventListener('storage', callback); };
}

export function usePageSize() {
  return useSyncExternalStore(subscribe, read, () => 10 as Size);
}

export function setPageSize(value: number) {
  const size = historySizes.find((item) => item === value);
  if (!size) return;
  fallback = size;
  try { localStorage.setItem(key, String(size)); } catch { /* Retain the preference in the current tab. */ }
  window.dispatchEvent(new Event(key));
}
