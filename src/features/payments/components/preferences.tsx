'use client';

import { Card, field } from '@/components/ui/primitives';
import { historySizes, setPageSize, usePageSize } from '@/store/preferences';

export function Preferences() {
  const pageSize = usePageSize();
  return <Card>
    <h2 className="mb-3 font-bold">Display preferences</h2>
    <label className="block max-w-xs space-y-2 text-sm font-semibold">Payments per history page
      <select value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))} className={field}>
        {historySizes.map((size) => <option value={size} key={size}>{size}</option>)}
      </select>
    </label>
  </Card>;
}
