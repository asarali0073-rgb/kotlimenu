'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

// Full-screen customer display. Real-time updates through Server-Sent Events,
// with a 10-second polling fallback so it also recovers from dropped connections.
export default function DisplayClient({ id, initial }) {
  const [data, setData] = useState(initial);
  const [live, setLive] = useState(false);
  const ref = useRef(initial);

  const apply = useCallback((d) => { ref.current = d; setData(d); }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/display/${id}`, { cache: 'no-store' });
      if (!res.ok) return;
      const d = await res.json();
      const cur = ref.current;
      const changed = d.restaurant.subscriptionActive !== cur.restaurant.subscriptionActive || d.menu?.id !== cur.menu?.id || d.restaurant.name !== cur.restaurant.name;
      if (!changed) return;
      if (d.menu) {
        const img = new Image();               // preload so the swap never flashes blank
        img.onload = () => apply(d);
        img.onerror = () => apply(d);
        img.src = d.menu.url;
      } else apply(d);
    } catch {}
  }, [id, apply]);

  useEffect(() => {
    const es = new EventSource(`/api/display/${id}/events`);
    es.onopen = () => setLive(true);
    es.onerror = () => setLive(false);
    es.addEventListener('state', refresh);
    const poll = setInterval(refresh, 10000);
    return () => { es.close(); clearInterval(poll); };
  }, [id, refresh]);

  // Try to keep the screen awake on TVs / tablets
  useEffect(() => {
    let lock;
    navigator.wakeLock?.request?.('screen').then((l) => { lock = l; }).catch(() => {});
    return () => { lock?.release?.().catch(() => {}); };
  }, []);

  const { restaurant, menu } = data;

  if (!restaurant.subscriptionActive) {
    return <Message title={restaurant.name} text="This display is currently inactive. Please contact KotliMenu to renew the subscription." live={live} />;
  }
  if (!menu) {
    return <Message title={restaurant.name} text="The menu will appear here as soon as it is uploaded." live={live} />;
  }
  return (
    <div className="fixed inset-0 bg-black">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img key={menu.id} src={menu.url} alt={`${restaurant.name} menu`} className="menu-in h-full w-full object-contain" />
      <span aria-hidden className={`fixed bottom-2 right-2 h-2 w-2 rounded-full ${live ? 'bg-green-500/60' : 'bg-red-500/60'}`} />
    </div>
  );
}

function Message({ title, text, live }) {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-ink-950 p-8 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-icon.png" alt="" className="h-28 w-28" />
      <h1 className="text-4xl font-bold text-white">{title}</h1>
      <p className="max-w-xl text-lg text-neutral-400">{text}</p>
      <span aria-hidden className={`fixed bottom-2 right-2 h-2 w-2 rounded-full ${live ? 'bg-green-500/60' : 'bg-red-500/60'}`} />
    </div>
  );
}
