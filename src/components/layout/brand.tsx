import Link from 'next/link';
import { Link2 } from 'lucide-react';

export function Brand() {
  return <Link href="/" className="inline-flex shrink-0 items-center gap-2.5 text-xl font-bold tracking-tight" aria-label="LynkPay home">
    <span className="grid size-9 place-items-center rounded-xl bg-[#17563a] text-white"><Link2 aria-hidden size={21} /></span>
    LynkPay
  </Link>;
}
