'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function SubscriptionToggle({ id, active }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    await fetch(`/api/restaurants/${id}/subscription`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ active: !active }) });
    setBusy(false);
    router.refresh();
  }
  return (
    <button onClick={toggle} disabled={busy} className={active ? 'btn-danger' : 'btn-primary'}>
      {busy ? 'Saving…' : active ? 'Deactivate subscription' : 'Activate subscription'}
    </button>
  );
}
