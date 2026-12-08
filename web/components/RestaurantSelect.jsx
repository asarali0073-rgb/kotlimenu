'use client';
import { useRouter } from 'next/navigation';

export default function RestaurantSelect({ restaurants, selected }) {
  const router = useRouter();
  return (
    <div className="mb-6 max-w-md">
      <label htmlFor="rsel" className="label">Select restaurant</label>
      <select id="rsel" className="input" value={selected || ''} onChange={(e) => router.push(`/admin/menus?r=${e.target.value}`)}>
        {restaurants.map((r) => <option key={r.id} value={r.id}>{r.id} - {r.name}</option>)}
      </select>
    </div>
  );
}
