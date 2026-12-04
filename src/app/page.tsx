import Link from 'next/link';
import { Check, Clock3, Gift, Link2, ShieldCheck, Wallet } from 'lucide-react';
import { Brand } from '@/components/layout/brand';
import { Button } from '@/components/ui/button';

const steps = [
  { title: 'Create a payment', icon: Wallet, body: 'Connect your Stellar wallet, choose an asset and amount, and set a time limit.' },
  { title: 'Share one link', icon: Link2, body: 'Send the link privately or let your recipient scan its QR code.' },
  { title: 'Let them claim it', icon: Gift, body: 'Your recipient connects a wallet, registers their claim, and receives the payment after confirmation.' },
];

const faqs = [
  ['Does the recipient need a wallet when I send?', 'You can create and share a payment before they have a wallet. They need a Stellar wallet to authorize and receive the claim.'],
  ['What if the link expires?', 'Unclaimed funds become eligible for refund to the original sender once the escrow deadline passes.'],
  ['Why does claiming take two transactions?', 'The first transaction binds the claim to the recipient’s address. The escrow requires two closed ledgers before the wallet can reveal the secret.'],
  ['Who can use my link?', 'Treat a payment link like cash. Anyone with the full link can start a claim, so share it only with your intended recipient.'],
];

export default function Home() {
  return <main id="main">
    <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:py-24">
      <div>
        <p className="mb-5 flex items-center gap-2 text-sm font-semibold text-[var(--green)]"><span className="size-2 rounded-full bg-[#2c8753]" /> Claimable payment links on Stellar</p>
        <h1 className="max-w-2xl text-[clamp(2.6rem,6vw,5.5rem)] leading-[.99] font-bold tracking-[-.065em]">Send money to anyone. They don&apos;t need a wallet.</h1>
        <p className="mt-6 max-w-md text-lg leading-relaxed text-[var(--muted)]">Lock a payment in escrow and send a private link. Your recipient can set up a Stellar wallet and claim it when they’re ready.</p>
        <div className="mt-7 flex flex-wrap gap-3"><Button asChild><Link href="/send">Create a payment</Link></Button><Button asChild variant="secondary"><a href="#how-it-works">How it works</a></Button></div>
      </div>
      <div className="relative grid min-h-80 place-items-center overflow-hidden rounded-[2rem] bg-[#dff1df] p-6 sm:min-h-[24rem]">
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-45 [background-image:radial-gradient(#85b69a_1px,transparent_1px)] [background-size:18px_18px]" />
        <div className="relative w-full max-w-sm rounded-2xl border border-[#d3e5d7] bg-white p-5 shadow-[0_20px_45px_#163f2521] sm:p-7">
          <div className="flex items-center justify-between gap-3"><span className="flex items-center gap-2 text-sm font-semibold"><Gift aria-hidden size={19} /> Example payment</span><span className="rounded-full bg-[#e3f4e5] px-3 py-1 text-sm font-medium text-[#24583d]">Ready to share</span></div>
          <p className="mt-6 text-5xl font-bold tracking-tight">25 <span className="text-2xl">XLM</span></p>
          <p className="mt-3 flex items-center gap-2 text-sm text-[var(--muted)]"><Clock3 aria-hidden size={16} /> Expires in 24 hours</p>
          <div className="mt-6 flex items-center gap-3 rounded-lg border border-[#dce8dd] bg-[#f4f9f4] px-3 py-3 text-sm font-medium"><Link2 aria-hidden size={18} /> Private payment link <Check aria-hidden size={18} className="ml-auto text-[var(--green)]" /></div>
        </div>
      </div>
    </section>
    <section id="how-it-works" className="border-y border-[var(--line)] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-8 sm:py-17">
        <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">How it works</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">{steps.map(({ title, body, icon: Icon }) => <article className="rounded-2xl border border-[var(--line)] p-5" key={title}>
          <Icon aria-hidden className="text-[var(--green)]" /><h3 className="mt-4 font-bold">{title}</h3><p className="mt-2 leading-relaxed text-[var(--muted)]">{body}</p>
        </article>)}</div>
      </div>
    </section>
    <section className="mx-auto grid max-w-7xl gap-6 px-4 py-14 sm:px-8 md:grid-cols-2">
      <article className="rounded-2xl bg-[#153c2b] p-6 text-white sm:p-8"><ShieldCheck aria-hidden className="text-[#b6e8ba]" /><h2 className="mt-4 text-2xl font-bold">Protected by Stellar escrow</h2><p className="mt-3 leading-relaxed text-[#d7e8db]">Wallet signatures authorize every payment and claim. Before revealing the private link’s secret, the recipient locks their claim to an address they control.</p></article>
      <article className="rounded-2xl border border-[var(--line)] bg-white p-6 sm:p-8"><h2 className="text-2xl font-bold">Supported assets</h2><p className="mt-3 leading-relaxed text-[var(--muted)]">LynkPay uses Stellar Asset Contracts, including native XLM when enabled by the escrow. The send form lists the assets configured for this deployment.</p><Button asChild variant="secondary" className="mt-4"><Link href="/send">View send options</Link></Button></article>
    </section>
    <section className="mx-auto max-w-3xl px-4 pb-16 sm:px-8">
      <h2 className="mb-5 text-3xl font-bold tracking-tight">Frequently asked questions</h2>
      {faqs.map(([question, answer]) => <details key={question} className="border-t border-[var(--line)] py-4"><summary className="cursor-pointer font-semibold">{question}</summary><p className="mt-2 leading-relaxed text-[var(--muted)]">{answer}</p></details>)}
    </section>
    <footer className="border-t border-[var(--line)]"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-7 sm:px-8"><Brand /><p className="text-sm text-[var(--muted)]">Payments on Stellar</p></div></footer>
  </main>;
}
