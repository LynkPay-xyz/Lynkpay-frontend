import { z } from 'zod';

const scale = 10_000_000n;
export const expiryOptions = [
  { value: '3600', label: '1 hour' },
  { value: '86400', label: '24 hours' },
  { value: '259200', label: '3 days' },
  { value: '604800', label: '7 days' },
] as const;

export function toUnits(value: string) {
  if (!/^\d{1,32}(?:\.\d{1,7})?$/.test(value)) throw new Error('Enter up to seven decimal places.');
  const [whole, fraction = ''] = value.split('.');
  const amount = BigInt(whole) * scale + BigInt(fraction.padEnd(7, '0'));
  if (amount <= 0n || amount >= 2n ** 127n) throw new Error('Enter a positive amount within the Stellar limit.');
  return amount.toString();
}

export function fromUnits(value: string) {
  const number = BigInt(value);
  const fraction = (number % scale).toString().padStart(7, '0').replace(/0+$/, '');
  return `${(number / scale).toString()}${fraction ? '.' + fraction : ''}`;
}

export const sendSchema = z.object({
  asset: z.string().min(1, 'Choose an asset.'),
  amount: z.string().trim().superRefine((value, context) => {
    try { toUnits(value); } catch (error) {
      context.addIssue({ code: 'custom', message: error instanceof Error ? error.message : 'Enter a valid amount.' });
    }
  }),
  duration: z.enum(['3600', '86400', '259200', '604800']),
  description: z.string().trim().max(140, 'Use 140 characters or fewer.'),
});
