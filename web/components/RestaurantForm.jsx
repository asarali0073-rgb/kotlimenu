'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

// mode="create" -> POST /api/restaurants ; mode="edit" -> PATCH /api/restaurants/:id
export default function RestaurantForm({ mode = 'create', restaurant }) {
  const router = useRouter();
  const [name, setName] = useState(restaurant?.name || '');
  const [contact, setContact] = useState(restaurant?.contact || '');
  const [active, setActive] = useState(restaurant?.subscriptionActive ?? true);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError(''); setSaved(false);
    const res = await fetch(mode === 'create' ? '/api/restaurants' : `/api/restaurants/${restaurant.id}`, {
      method: mode === 'create' ? 'POST' : 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, contact, subscriptionActive: active }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setError(data.error || 'Could not save.'); return; }
    if (mode === 'create') { router.push(`/admin/restaurants/${data.id}`); router.refresh(); }
    else { setSaved(true); router.refresh(); }
  }

  return (
    <form onSubmit={submit} className="card max-w-xl space-y-4 p-6">
      <div>
        <label className="label" htmlFor="rname">Restaurant name</label>
        <input id="rname" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="ABC Restaurant" required />
      </div>
      <div>
        <label className="label" htmlFor="rcontact">Contact number</label>
        <input id="rcontact" className="input" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="0300-1234567" />
      </div>
      <div>
        <span className="label">Restaurant ID</span>
        <div className="rounded-lg border border-ink-600 bg-ink-900 px-3 py-2.5 text-sm text-neutral-400">
          {mode === 'create' ? 'Generated automatically when you save (REST001, REST002, …)' : restaurant.id}
        </div>
      </div>
      {mode === 'create' && (
        <label className="flex cursor-pointer items-center gap-3">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-orange-500" />
          <span className="text-sm text-neutral-200">Subscription active</span>
        </label>
      )}
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      {saved && <p role="status" className="text-sm text-green-400">Changes saved.</p>}
      <div className="flex gap-3">
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : mode === 'create' ? 'Save restaurant' : 'Save changes'}</button>
        {mode === 'create' && <button type="button" className="btn-ghost" onClick={() => router.push('/admin/restaurants')}>Cancel</button>}
      </div>
    </form>
  );
}
