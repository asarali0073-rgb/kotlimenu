'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, Pencil, Trash2 } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { FadeUp } from '@/components/motion';

const CATEGORY_LABELS = { restaurant: 'Restaurant', cafe: 'Cafe', fast_food: 'Fast food', bakery: 'Bakery', other: 'Other' };

export default function RestaurantsTable({ restaurants }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const reduced = useReducedMotion();
  const list = restaurants.filter((r) => (r.id + r.name + r.contact).toLowerCase().includes(q.toLowerCase()));

  async function remove(r) {
    if (!confirm(`Delete ${r.name} (${r.id}) and all of its menus? This cannot be undone.`)) return;
    const res = await fetch(`/api/restaurants/${r.id}`, { method: 'DELETE' });
    if (!res.ok) { setError('Could not delete the restaurant.'); return; }
    router.refresh();
  }

  return (
    <div className="card overflow-hidden">
      <div className="relative p-4">
        <Search size={16} className="absolute left-7 top-7 text-neutral-500" />
        <input className="input pl-9" placeholder="Search by ID, name or contact" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {error && <FadeUp><p role="alert" className="px-4 pb-3 text-sm text-red-300">{error}</p></FadeUp>}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="border-y border-ink-600 bg-ink-900/60">
            <tr><th className="th">ID</th><th className="th">Name</th><th className="th">Category</th><th className="th">Contact</th><th className="th">Menu</th><th className="th">Subscription</th><th className="th">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-ink-600">
            {list.length === 0 && <tr><td colSpan={7} className="td text-neutral-400">{restaurants.length ? 'No restaurant matches your search.' : 'No restaurants yet. Use “Add restaurant” to create the first one.'}</td></tr>}
            {list.map((r) => (
              <motion.tr key={r.id} initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={reduced ? { duration: 0 } : { duration: 0.25 }} className="transition-colors hover:bg-white/[0.025]">
                <td className="td font-mono text-xs">{r.id}</td>
                <td className="td font-medium">
                  <Link href={`/admin/restaurants/${r.id}`} className="hover:text-ember-400">{r.name}</Link>
                  {r.listed === false && <span className="badge-amber ml-2" title="Hidden from the public site">Hidden</span>}
                </td>
                <td className="td"><span className="badge-blue">{CATEGORY_LABELS[r.category] || 'Restaurant'}</span></td>
                <td className="td">{r.contact || '-'}</td>
                <td className="td"><span className={r.hasMenu ? 'badge-green' : 'badge-amber'}>{r.hasMenu ? 'Active' : 'No menu'}</span></td>
                <td className="td"><span className={r.subscriptionActive ? 'badge-green' : 'badge-red'}>{r.expired ? 'Subscription Ended' : r.subscriptionActive ? 'Active' : 'Inactive'}</span></td>
                <td className="td">
                  <div className="flex gap-3">
                    <Link href={`/admin/restaurants/${r.id}`} aria-label={`Open ${r.name}`} className="text-neutral-300 hover:text-white"><Pencil size={16} /></Link>
                    <button onClick={() => remove(r)} aria-label={`Delete ${r.name}`} className="text-red-400 hover:text-red-300"><Trash2 size={16} /></button>
                  </div>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
