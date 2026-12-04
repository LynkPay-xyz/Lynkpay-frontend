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

export const useWallet = create<WalletState>((set, get) => ({
  wallet: null,
  connecting: false,
  error: null,
  async connect() {
    if (get().connecting) return;
    set({ connecting: true, error: null });
    try {
      set({ wallet: await freighter.connect() });
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Freighter could not connect.' });
    } finally {
      set({ connecting: false });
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
  disconnect() { set({ wallet: null, error: null }); },
}));
