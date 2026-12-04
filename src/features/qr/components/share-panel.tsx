'use client';

import { useEffect, useRef, useState } from 'react';
import { Copy, Download, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, field, Notice } from '@/components/ui/primitives';
import { downloadQr, drawQr } from '../services/qr';

export function SharePanel({ url, id }: { url: string; id: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [result, setResult] = useState<{ label: string; error?: boolean }>();
  useEffect(() => {
    if (!canvas.current) return;
    let active = true;
    drawQr(canvas.current, url).then(() => { if (active) setReady(true); })
      .catch(() => { if (active) setResult({ label: 'The QR code could not be generated. Copy the link instead.', error: true }); });
    return () => { active = false; };
  }, [url]);

  async function act(action: 'copy' | 'share' | 'download') {
    try {
      if (action === 'copy') await navigator.clipboard.writeText(url);
      if (action === 'share') await navigator.share({ title: 'LynkPay payment', url });
      if (action === 'download' && canvas.current) await downloadQr(canvas.current, id);
      setResult({ label: action === 'copy' ? 'Payment link copied.' : action === 'share' ? 'Payment link shared.' : 'QR download started.' });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setResult({ label: 'This action is unavailable. You can select and copy the full payment link.', error: true });
    }
  }

  return <Card className="space-y-4">
    <h2 className="text-xl font-bold">Share your payment</h2>
    <p className="text-sm text-[var(--muted)]">Anyone with this link or QR code can start a claim. Share it privately and save a copy before closing this tab.</p>
    <input className={field} aria-label="Private payment link" value={url} readOnly onFocus={(event) => event.currentTarget.select()} spellCheck={false} autoComplete="off" />
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => void act('copy')}><Copy aria-hidden size={16} /> Copy link</Button>
      <Button variant="secondary" disabled={!ready} onClick={() => void act('download')}><Download aria-hidden size={16} /> Download QR</Button>
      {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && <Button variant="secondary" onClick={() => void act('share')}><Share2 aria-hidden size={16} /> Share</Button>}
    </div>
    {result && <Notice error={result.error}>{result.label}</Notice>}
    <canvas ref={canvas} aria-label="Private payment QR code" role="img" hidden={!ready} className="mx-auto max-w-full rounded-xl border border-[var(--line)]" />
  </Card>;
}
