import Link from 'next/link';
import { Brand } from './brand';
import { Button } from '@/components/ui/button';

export function Header() {
  return <header className="border-b border-[var(--line)] bg-[#f7faf7]">
    <a href="#main" className="sr-only focus:not-sr-only">Skip to content</a>
    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-5 gap-y-3 px-4 py-3 sm:px-8 sm:py-4">
      <Brand />
      <nav aria-label="Main navigation" className="order-3 flex w-full flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-[var(--muted)] sm:order-none sm:w-auto sm:gap-7">
        <Link className="hover:text-[var(--green)]" href="/dashboard">Dashboard</Link>
        <Link className="hover:text-[var(--green)]" href="/history">History</Link>
        <Link className="hover:text-[var(--green)]" href="/settings">Settings</Link>
      </nav>
      <Button asChild><Link href="/send">Send payment</Link></Button>
    </div>
  </header>;
}
