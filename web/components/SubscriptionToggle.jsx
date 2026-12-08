'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';

export default function SubscriptionToggle({ id, active }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const reduced = useReducedMotion();
  async function toggle() {
    setBusy(true);
    await fetch(`/api/restaurants/${id}/subscription`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ active: !active }) });
    setBusy(false);
    router.refresh();
  }
  return (
    <button
      onClick={toggle}
      disabled={busy}
      role="switch"
      aria-checked={active}
      aria-label="Restaurant subscription"
      className="inline-flex items-center gap-3 rounded-xl border border-white/10 bg-ink-800/80 px-3 py-2 text-sm font-medium text-neutral-200 transition-colors hover:border-ember-500/30 disabled:cursor-wait disabled:opacity-70"
    >
      <span>{busy ? 'Saving…' : active ? 'Subscription active' : 'Subscription inactive'}</span>
      <span className={`relative h-6 w-11 rounded-full transition-colors ${active ? 'bg-ember-500' : 'bg-ink-600'}`}>
        <motion.span
          className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow"
          animate={{ x: active ? 20 : 0 }}
          transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 32 }}
        />
      </span>
    </button>
  );
}
