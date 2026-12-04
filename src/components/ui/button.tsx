import type { ComponentProps } from 'react';
import { Slot } from 'radix-ui';
import { cva, type VariantProps } from 'class-variance-authority';
import { twMerge } from 'tailwind-merge';

const button = cva('inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50', {
  variants: { variant: {
    primary: 'bg-[#17563a] text-white hover:bg-[#10432d]',
    secondary: 'border border-[var(--line)] bg-white text-[var(--ink)] hover:bg-[#edf5ee]',
    ghost: 'text-[var(--ink)] hover:bg-[#e8f2e9]',
  } },
  defaultVariants: { variant: 'primary' },
});

export function Button({ asChild, className, variant, type, ...props }: ComponentProps<'button'> & VariantProps<typeof button> & { asChild?: boolean }) {
  const Component = asChild ? Slot.Root : 'button';
  return <Component type={asChild ? undefined : type ?? 'button'} className={twMerge(button({ variant }), className)} {...props} />;
}
