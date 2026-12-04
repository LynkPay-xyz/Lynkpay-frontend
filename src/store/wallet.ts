'use client';

import { create } from 'zustand';
import { freighter } from '@/features/wallet/services/freighter';
import type { WalletConnection } from '@/features/wallet/types';

type WalletState = {
  wallet: WalletConnection | null;
  connecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  refresh: () => Promise<void>;
  disconnect: () => void;
};

let connectionAttempt = 0;

export const useWallet = create<WalletState>((set, get) => ({
  wallet: null,
  connecting: false,
  error: null,
  async connect() {
    if (get().connecting) return;
    const attempt = ++connectionAttempt;
    set({ connecting: true, error: null });
    try {
      const wallet = await freighter.connect();
      if (attempt === connectionAttempt) set({ wallet });
    } catch (error) {
      if (attempt === connectionAttempt) {
        set({ error: error instanceof Error ? error.message : 'Freighter could not connect.' });
      }
    } finally {
      if (attempt === connectionAttempt) set({ connecting: false });
    }
  },
  async refresh() {
    const wallet = get().wallet;
    if (!wallet || get().connecting) return;
    try {
      const current = await freighter.current();
      if (get().wallet === wallet && (current.address !== wallet.address || current.passphrase !== wallet.passphrase)) {
        set({ wallet: current, error: null });
      }
    } catch {
      if (get().wallet === wallet) set({ wallet: null, error: 'Reconnect Freighter to continue.' });
    }
  },
  disconnect() {
    connectionAttempt++;
    set({ wallet: null, connecting: false, error: null });
  },
}));
