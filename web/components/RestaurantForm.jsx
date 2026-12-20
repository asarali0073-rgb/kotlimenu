'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

// Categories shown on the public site. Keep in sync with restaurant-service CATEGORIES.
export const CATEGORIES = [
  { value: 'restaurant', label: 'Restaurant' },
  { value: 'cafe', label: 'Cafe' },
  { value: 'fast_food', label: 'Fast food' },
  { value: 'bakery', label: 'Bakery' },
  { value: 'other', label: 'Other' },
];

// mode="create" -> POST /api/restaurants ; mode="edit" -> PATCH /api/restaurants/:id
export default function RestaurantForm({ mode = 'create', restaurant }) {
  const router = useRouter();
  const [name, setName] = useState(restaurant?.name || '');
  const [contact, setContact] = useState(restaurant?.contact || '');
  const [category, setCategory] = useState(restaurant?.category || 'restaurant');
  const [area, setArea] = useState(restaurant?.area || '');
  const [address, setAddress] = useState(restaurant?.address || '');
  const [description, setDescription] = useState(restaurant?.description || '');
  const [offer,setOffer]=useState(restaurant?.offer || '');
  const [hours, setHours] = useState(restaurant?.hours || '');
  const [listed, setListed] = useState(restaurant?.listed ?? true);
  const [active, setActive] = useState(restaurant?.subscriptionActive ?? true);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError(''); setSaved(false);
    const payload = { name, contact, category, area, address, description, offer, hours, listed };
    if (mode === 'create') payload.subscriptionActive = active;
    const res = await fetch(mode === 'create' ? '/api/restaurants' : `/api/restaurants/${restaurant.id}`, {
      method: mode === 'create' ? 'POST' : 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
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
        <input id="rname" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="ABC Restaurant" maxLength={120} required />
      </div>
      <div>
        <label className="label" htmlFor="rcategory">Category</label>
        <select id="rcategory" className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="rcontact">Contact number</label>
        <input id="rcontact" className="input" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="0300-1234567" maxLength={40} />
      </div>
      <div>
        <label className="label" htmlFor="rarea">Area / locality in Kotli</label>
        <input id="rarea" className="input" value={area} onChange={(e) => setArea(e.target.value)} placeholder="e.g. Main Bazaar" maxLength={60} />
      </div>
      <div>
        <label className="label" htmlFor="raddress">Address</label>
        <input id="raddress" className="input" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street / plaza, Kotli" maxLength={160} />
      </div>
      <div>
        <label className="label" htmlFor="rdesc">Short description</label>
        <textarea id="rdesc" className="input" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="One or two lines about the place." maxLength={300} />
        <p className="mt-1 text-xs text-neutral-500">{description.length}/300</p>
      </div>
      <div>
        <label className="label" htmlFor="rhours">Opening hours</label>
        <input id="rhours" className="input" value={hours} onChange={(e) => setHours(e.target.value)} placeholder="e.g. 11:00 AM – 11:30 PM, daily" maxLength={120} />
      </div>
      <div>
        <span className="label">Restaurant ID</span>
        <div className="rounded-lg border border-ink-600 bg-ink-900 px-3 py-2.5 text-sm text-neutral-400">
          {mode === 'create' ? 'Generated automatically when you save (REST001, REST002, …)' : restaurant.id}
        </div>
      </div>
      <label className="block"><span className="label">Current offers · one per line</span>
        <textarea className="input" rows={4} value={offer} maxLength={500} onChange={e=>setOffer(e.target.value)} placeholder="Family deal · 2 burgers + fries for Rs 950"/>
        <span className="text-xs text-neutral-400">Shown with your menu. Clear to remove all offers.</span>
      </label>
      <label className="flex cursor-pointer items-center gap-3">
        <input type="checkbox" checked={listed} onChange={(e) => setListed(e.target.checked)} className="h-4 w-4 accent-orange-500" />
        <span className="text-sm text-neutral-200">Show on public site</span>
      </label>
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
