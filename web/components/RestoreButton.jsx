'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function RestoreButton({ restaurantId, menuId }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function restore() {
    setBusy(true);
    await fetch(`/api/restaurants/${restaurantId}/menu/${menuId}`, { method: 'PATCH' });
    setBusy(false);
    router.refresh();
  }
  return <button onClick={restore} disabled={busy} className="btn-ghost px-3 py-1.5 text-xs">{busy ? 'Restoring…' : 'Restore'}</button>;
}
