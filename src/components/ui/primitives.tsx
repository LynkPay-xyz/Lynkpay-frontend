import type { ComponentProps, ReactNode } from 'react';

export const field = 'min-h-12 w-full rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-[var(--ink)]';
export const muted = 'text-[var(--muted)]';

export function Card({ className = '', ...props }: ComponentProps<'section'>) {
  return <section className={`rounded-2xl border border-[var(--line)] bg-white p-5 sm:p-7 ${className}`} {...props} />;
}

export function Page({ title, subtitle, children, wide = false }: { title: string; subtitle?: string; children: ReactNode; wide?: boolean }) {
  return <main id="main" className={`mx-auto w-full px-4 py-9 sm:px-8 sm:py-14 ${wide ? 'max-w-6xl' : 'max-w-3xl'}`}>
    <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
    {subtitle && <p className={`mt-2 ${muted}`}>{subtitle}</p>}
    <div className="mt-7 space-y-5">{children}</div>
  </main>;
}

export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <p role={error ? 'alert' : 'status'} className={`break-words rounded-lg px-4 py-3 text-sm ${error ? 'bg-[#fff0e9] text-[#873216]' : 'bg-[#eaf5ec] text-[#185238]'}`}>{children}</p>;
}

export function Status({ value }: { value: string }) {
  const colors = value === 'claimed' ? 'bg-[#dff3df] text-[#145535]' : value === 'pending' ? 'bg-[#fff2d2] text-[#715000]' : 'bg-[#e9edeb] text-[#40534a]';
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-sm font-medium capitalize ${colors}`}>{value}</span>;
}

export function Detail({ label, children }: { label: string; children: ReactNode }) {
  return <div className="grid gap-1 border-t border-[var(--line)] py-3 sm:grid-cols-[9rem_1fr]">
    <dt className={`text-sm ${muted}`}>{label}</dt><dd className="min-w-0 break-all text-sm font-medium">{children}</dd>
  </div>;
}
