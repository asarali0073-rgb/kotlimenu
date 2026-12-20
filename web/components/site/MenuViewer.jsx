'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ZoomIn, ZoomOut, Maximize2, ExternalLink, RotateCcw } from 'lucide-react';

const MIN = 1, MAX = 5;
const clamp = (v) => Math.min(MAX, Math.max(MIN, v));

function formatUpdated(iso) {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleString('en-GB', {
      timeZone: 'Asia/Karachi', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true,
    });
  } catch { return null; }
}

export default function MenuViewer({ menuId, uploadedAt, name }) {
  const [scale, setScale] = useState(1);
  const [fs, setFs] = useState(false);
  const stageRef = useRef(null);
  const scrollRef = useRef(null);
  const pinch = useRef({ active: false, startDist: 0, startScale: 1 });
  const lastTap = useRef(0);
  const src = `/api/media/${menuId}`;
  const updated = formatUpdated(uploadedAt);

  const zoom = useCallback((delta) => setScale((s) => clamp(+(s + delta).toFixed(2))), []);
  const reset = useCallback(() => setScale(1), []);

  // Keep the scaled image centred-ish after zoom changes via native scroll container.
  const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

  const onTouchStart = (e) => {
    if (e.touches.length === 2) {
      pinch.current = { active: true, startDist: dist(e.touches), startScale: scale };
    } else if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTap.current < 300) { setScale((s) => (s > 1 ? 1 : 2.5)); e.preventDefault(); }
      lastTap.current = now;
    }
  };
  const onTouchMove = (e) => {
    if (pinch.current.active && e.touches.length === 2) {
      e.preventDefault();
      const ratio = dist(e.touches) / (pinch.current.startDist || 1);
      setScale(clamp(+(pinch.current.startScale * ratio).toFixed(2)));
    }
  };
  const onTouchEnd = (e) => { if (e.touches.length < 2) pinch.current.active = false; };

  async function toggleFullscreen() {
    const el = stageRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) { await el.requestFullscreen(); } else { await document.exitFullscreen(); }
    } catch { /* unsupported */ }
  }
  useEffect(() => {
    const onChange = () => setFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button type="button" className="site-btn text-xs" style={{ padding: '0.55rem 0.9rem' }} onClick={() => zoom(-0.5)} aria-label="Zoom out"><ZoomOut size={15} /></button>
        <button type="button" className="site-btn text-xs" style={{ padding: '0.55rem 0.9rem' }} onClick={() => zoom(0.5)} aria-label="Zoom in"><ZoomIn size={15} /></button>
        <button type="button" className="site-btn text-xs" style={{ padding: '0.55rem 0.9rem' }} onClick={reset} aria-label="Reset zoom"><RotateCcw size={15} /></button>
        <button type="button" className="site-btn text-xs" style={{ padding: '0.55rem 0.9rem' }} onClick={toggleFullscreen} aria-label="Full screen"><Maximize2 size={15} /> {fs ? 'Exit' : 'Full screen'}</button>
        <a className="site-btn text-xs" style={{ padding: '0.55rem 0.9rem' }} href={src} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} /> Open full image</a>
      </div>

      <div
        ref={stageRef}
        className="relative overflow-hidden rounded-2xl"
        style={{ border: '1px solid var(--line)', background: '#000' }}
      >
        <div
          ref={scrollRef}
          className="max-h-[78vh] overflow-auto"
          style={{ touchAction: scale > 1 ? 'none' : 'pan-y', WebkitOverflowScrolling: 'touch' }}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onDoubleClick={() => setScale((s) => (s > 1 ? 1 : 2.5))}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={`${name} menu`}
            draggable={false}
            style={{ width: `${scale * 100}%`, height: 'auto', display: 'block', margin: '0 auto', transition: pinch.current.active ? 'none' : 'width 0.15s ease', userSelect: 'none' }}
          />
        </div>
      </div>
      {updated && <p className="mt-2 text-xs" style={{ color: 'var(--ink-faint)', fontFamily: 'var(--font-jost)' }}>Last updated {updated} (PKT)</p>}
      <p className="mt-1 text-xs" style={{ color: 'var(--ink-faint)', fontFamily: 'var(--font-jost)' }}>Pinch or double-tap to zoom.</p>
    </div>
  );
}
