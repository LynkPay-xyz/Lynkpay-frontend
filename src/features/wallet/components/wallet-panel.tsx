'use client';

import { useEffect } from 'react';
import { Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, Detail, Notice } from '@/components/ui/primitives';
import { explorerAccount, networkLabel, networkPassphrase } from '@/config/deployment';
import { useWallet } from '@/store/wallet';

export function WalletPanel() {
  const { wallet, connect, disconnect, refresh, connecting, error } = useWallet();
  useEffect(() => {
    const update = () => { void refresh(); };
    window.addEventListener('focus', update);
    return () => window.removeEventListener('focus', update);
  }, [refresh]);

  const explorer = wallet?.passphrase === networkPassphrase ? explorerAccount(wallet.address) : null;
  return <Card className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 font-bold"><Wallet aria-hidden size={20} /> Stellar wallet</h2>
      {wallet ? <Button variant="secondary" onClick={disconnect}>Disconnect</Button>
        : connecting ? <Button variant="secondary" onClick={disconnect}>Cancel connection</Button>
          : <Button onClick={() => void connect()}>Connect Freighter</Button>}
    </div>
    {connecting && <Notice>Finish connecting in your wallet window.</Notice>}
    {error && <Notice error>{error}</Notice>}
    {wallet ? <dl>
      <Detail label="Address">{explorer ? <a className="underline" href={explorer} target="_blank" rel="noreferrer">{wallet.address}</a> : wallet.address}</Detail>
      <Detail label="Wallet network">{wallet.network}</Detail>
      <Detail label="LynkPay network">{networkLabel}</Detail>
    </dl> : <p className="text-sm text-[var(--muted)]">Connect the Freighter browser extension to authorize Stellar transactions. <a href="https://www.freighter.app/" target="_blank" rel="noreferrer" className="underline">Get Freighter</a></p>}
    {wallet && wallet.passphrase !== networkPassphrase && <Notice error>Switch Freighter to {networkLabel} before signing. <button className="font-bold underline" type="button" onClick={() => void refresh()}>Check network</button></Notice>}
  </Card>;
}
