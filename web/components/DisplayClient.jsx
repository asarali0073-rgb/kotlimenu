'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

// Full-screen customer display. Real-time updates through Server-Sent Events,
// with a 10-second polling fallback so it also recovers from dropped connections.
export default function DisplayClient({ id, initial }) {
  const [data, setData] = useState(initial);
  const [live, setLive] = useState(false);
  const ref = useRef(initial);
  const reduced = useReducedMotion();

  const apply = useCallback((d) => { ref.current = d; setData(d); }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/display/${id}`, { cache: 'no-store' });
      if (res.status===404) apply({restaurant:{name:'Display unavailable',subscriptionActive:false},menu:null});
      if (!res.ok) return;
      const d = await res.json();
      const cur = ref.current;
      const changed = JSON.stringify(d.restaurant) !== JSON.stringify(cur.restaurant) || d.menu?.id !== cur.menu?.id || d.restaurant.name !== cur.restaurant.name;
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

  const [ended,setEnded] = useState(false);
  useEffect(()=>{
    let timer;
    function check(){
      const remaining = restaurant.expiresAt ? Date.parse(restaurant.expiresAt)-Date.now() : Infinity;
      setEnded(remaining<=0);
      if(remaining>0 && Number.isFinite(remaining)) timer=setTimeout(check,Math.min(remaining,86400000));
    }
    check();
    return ()=>clearTimeout(timer);
  },[restaurant.expiresAt]);
  if(ended || restaurant.expired) return <Message title="Subscription Ended" text={restaurant.name + ' • Contact KotliMenu to renew.'} live={live} />;
  if (!restaurant.subscriptionActive) {
    return <Message title={restaurant.name} text="This display is currently inactive. Please contact KotliMenu to renew the subscription." live={live} />;
  }
  if (!menu) {
    return <Message title={restaurant.name} text="The menu will appear here as soon as it is uploaded." live={live} />;
  }
  return (
    <div className="display-stage fixed inset-0 bg-black">
      <AnimatePresence initial={false} mode="sync">
        <motion.div
          key={menu.id}
          className="display-image-frame"
          initial={reduced ? false : { opacity: 0, scale: 0.99 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={reduced ? undefined : { opacity: 0, scale: 1.005 }}
          transition={reduced ? { duration: 0 } : { opacity: { duration: 0.9 }, scale: { duration: 1.2, ease: 'easeOut' } }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={menu.url} alt={`${restaurant.name} menu`} className="display-menu-image" />
        </motion.div>
      </AnimatePresence>
      {(restaurant.offer || restaurant.contact) && <div className="absolute inset-x-0 bottom-0 bg-black/85 p-3 text-center text-lg text-amber-300">{restaurant.offer} {restaurant.contact && <strong className="ml-3 text-white">WhatsApp {restaurant.contact}</strong>}</div>}
      <span aria-hidden className={`fixed bottom-2 right-2 h-2 w-2 rounded-full ${live ? 'bg-green-500/60' : 'bg-red-500/60'}`} />
    </div>
  );
}

function Message({ title, text, live }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className="display-message fixed inset-0 flex flex-col items-center justify-center gap-4 bg-ink-950 p-8 text-center"
      initial={reduced ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduced ? { duration: 0 } : { duration: 0.65, ease: 'easeOut' }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-icon.png" alt="" className="h-28 w-28" />
      <h1 className="text-4xl font-bold text-white">{title}</h1>
      <p className="max-w-xl text-lg text-neutral-400">{text}</p>
      <span aria-hidden className={`fixed bottom-2 right-2 h-2 w-2 rounded-full ${live ? 'bg-green-500/60' : 'bg-red-500/60'}`} />
    </motion.div>
  );
}
