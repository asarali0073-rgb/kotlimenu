'use client';
import './story.css';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

const START_STILL = '/hero/burger-poster.jpg';
const PLATE = '/hero/lineup.webp';

// Design-coordinate helpers (1440x810 frame; --u set from JS).
const U = 'var(--u)';
const px = (n) => `calc(${n} * ${U})`;
const dx = (x) => `calc(50% + ${(x - 720).toFixed(2)} * ${U})`;
const dy = (y) => `calc(50% + ${(y - 405).toFixed(2)} * ${U})`;

const LABELS = [
  { word: 'BRIOCHE', start: 874, y: 239 },
  { word: 'HOUSE SAUCE', start: 866, y: 335 },
  { word: 'DOUBLE SMASH', start: 898, y: 531 },
  { word: 'PICKLES', start: 866, y: 623 },
];
const TAGS = [
  { word: 'CLASSIC', fx: 0.0993, fy: 0.479 },
  { word: 'BACON', fx: 0.268, fy: 0.421 },
  { word: 'TRUFFLE', fx: 0.4174, fy: 0.495 },
  { word: 'CHICKEN', fx: 0.568, fy: 0.321 },
  { word: 'FIRE', fx: 0.720, fy: 0.509 },
  { word: 'GARDEN', fx: 0.8917, fy: 0.396 },
];

const Flame = () => (
  <svg viewBox="0 0 12 16" aria-hidden="true"><path d="M6 0c1 3 5 5 5 9.5A5 5 0 0 1 1 9.5C1 7 3 6 3 3.5 4.5 5 4.8 6 5 7 6 5 6.5 3 6 0z" fill="var(--mus)" /></svg>
);
// KOTLIMENU with two flames (indices 1 and 6).
const LogoText = () => {
  const letters = 'KOTLIMENU'.split('');
  return letters.map((ch, i) => (
    <span key={i} className="flame-wrap">{(i === 1 || i === 6) && <Flame />}{ch}</span>
  ));
};

// ---- math ----
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (v, a, b) => clamp01((v - a) / (b - a));
const smoothstep = (t) => t * t * (3 - 2 * t);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export default function ScrollStory({ whatsapp }) {
  const rootRef = useRef(null);

  const [reduced, setReduced] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setReduced(rm);


    const root = rootRef.current;
    if (!root) return;
    const $ = (id) => root.querySelector('#' + id);
    const q = (sel) => Array.from(root.querySelectorAll(sel));

    const storyEl = $('story'), stageEl = $('stage');
    const cv = $('cv'), plate = $('plate');
    const ctx = cv.getContext('2d');

    let W = 0, H = 0, u = 1, dpr = Math.min(2, window.devicePixelRatio || 1);
    let mobile = window.innerWidth <= 820;
    let destroyed = false;

    // ---- decode state ----
    const clips = { A: { frames: [], done: false }, B: { frames: [], done: false }, C: { frames: [], done: false } };
    const bmp = new Map(); // "clip:i" -> ImageBitmap (LRU, 60)
    const abort = new AbortController();
    let dirty = true, lastImage = null;
    // Each local pack contains 25 fps JPEGs prefixed by a 4-byte big-endian size.
    // Decode only the small window around the playhead, even on plain HTTP.
    async function loadClip(key) {
      const res = await fetch('/hero/' + key + '.bin', { signal: abort.signal });
      if (!res.ok) throw new Error('Missing hero clip ' + key);
      const data = await res.arrayBuffer();
      if (destroyed) return;
      const view = new DataView(data);
      const frames = clips[key].frames;
      for (let pos = 0; pos < data.byteLength;) {
        const size = view.getUint32(pos);
        pos += 4;
        frames.push(new Blob([new Uint8Array(data, pos, size)], { type: 'image/jpeg' }));
        pos += size;
      }
      dirty = true;
      if (key === 'A' && !introDone) introStart = performance.now();
    }
    const still = new Image(); still.crossOrigin = 'anonymous'; let stillReady = false;

    function cacheBitmap(key, i, b) {
      const k = key + ':' + i;
      if (bmp.has(k)) { bmp.delete(k); bmp.set(k, b); return; }
      bmp.set(k, b);
      if (bmp.size > (mobile ? 22 : 48)) { const first = bmp.keys().next().value; const old = bmp.get(first); bmp.delete(first); if (old !== lastImage) old.close(); }
    }
    function ensure(key, i) {
      if (i < 0) return;
      const blob = clips[key].frames[i];
      if (!blob) return;
      const k = key + ':' + i;
      if (bmp.has(k) || blob.__pending) return;
      blob.__pending = true;
      createImageBitmap(blob).then((b) => { if (!destroyed) { cacheBitmap(key, i, b); dirty = true; } else b.close(); blob.__pending = false; }).catch(() => { blob.__pending = false; });
    }
    function nearestReady(key, i) {
      for (let j = i; j >= 0; j--) { const b = bmp.get(key + ':' + j); if (b) return b; }
      return null;
    }
    function prefetch(key, i, dir) {
      const from = dir >= 0 ? i - 3 : i - 8, to = dir >= 0 ? i + 8 : i + 3;
      for (let j = from; j <= to; j++) ensure(key, j);
    }

    // ---- sizing ----
    function resize() {
      dirty = true; W = stageEl.clientWidth; H = stageEl.clientHeight; mobile = W <= 820;
      u = mobile ? 1 : Math.min(W / 1440, H / 810);
      root.style.setProperty('--u', u + 'px');
      storyEl.style.height = (mobile ? 6.2 : 7) * H + 'px';
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      root.classList.toggle('is-mobile', mobile);
      layout();
    }
    const divisor = () => (mobile ? 5.2 : 6) * H;

    // Position labels (design coords on desktop, a right column on phones) and tags (always
    // relative to the plate rect so they sit on the right burgers in both layouts).
    function layout() {
      q('.lab').forEach((el, i) => {
        const l = LABELS[i];
        const line = el.querySelector('.line');
        if (mobile) {
          const f = framePlacement(.45);
          const left = f.x + [.612,.595,.617,.598][i] * f.fw + 7;
          el.style.left = left + 'px';
          el.style.top = f.y + [.232,.357,.598,.710][i] * f.fh + 'px';
          line.style.width = Math.max(6, .655 * W - left) + 'px';
        }
        else { line.style.width = (960-l.start)*u + "px"; el.style.left = (W / 2 + (l.start - 720) * u) + 'px'; el.style.top = (H / 2 + (l.y - 405) * u) + 'px'; }
      });
      const pr = plateRect();
      Object.assign(plate.style, { left: pr.x+'px', top: pr.y+'px', width: pr.w+'px', height: pr.h+'px' });
      q('.tag').forEach((el, i) => {
        const t = TAGS[i];
        el.style.left = (pr.x + t.fx * pr.w) + 'px';
        el.style.top = (pr.y + t.fy * pr.h) + 'px';
      });
    }

    // ---- scroll progress ----
    let scrollY = 0, dir = 1, lastFrameIndex = 0;
    const progress = () => clamp01(scrollY / divisor());

    // ---- film placement + draw ----
    function clipAt(s) {
      // returns { key, t } time in seconds within the clip (or intro)
      if (s <= 0) return { key: 'A', t: introT() };
      if (s < 0.30) return { key: 'B', t: lerp(0, 2.0, s / 0.30) };
      if (s < 0.40) return { key: 'B', t: lerp(2.0, 4.2, easeOutCubic(seg(s, 0.30, 0.40))) };
      if (s < 0.55) return { key: 'B', t: 4.2 };
      if (s < 0.75) return { key: 'C', t: lerp(0, 3.3, seg(s, 0.55, 0.75)) };
      return { key: 'C', t: 3.3 };
    }

    let introStart = 0, introDone = rm;
    function introT() {
      if (introDone || !introStart) return introDone ? 4.24 : 0;
      const t = (performance.now() - introStart) / 1000;
      return Math.min(t, 4.24);
    }

    function framePlacement(s) {
      if (mobile) {
        const k = easeInOutCubic(seg(s, 0.02, 0.14));
        const fw = Math.min(2.2 * W, Math.max(230, (H - 330) * 2.1));
        const cx = lerp(0.5 * W, 0.385 * W, k);
        const cy = lerp(0.54 * H, 0.56 * H, k);
        const x = cx - 0.485 * fw;
        const y = cy - fw * (9 / 16) / 2;
        return { x, y, fw, fh: fw * 9 / 16 };
      }
      const k2 = easeInOutCubic(seg(s, 0.02, 0.14));
      const fw = lerp(1394, 1477, k2) * u;
      const y = H / 2 + lerp(-431, -374, k2) * u;
      const x = W / 2 + lerp(4, -16, k2) * u - lerp(0.492, 0.48, k2) * fw;
      return { x, y, fw, fh: fw * 9 / 16 };
    }

    function drawFrameImg(img, x, y, fw, fh) {
      ctx.drawImage(img, x, y, fw, fh);
      // top stretch: pull the frame's top 2 source rows up into the gap above it (sauce bottle / pour run off the page top)
      if (y > 0) {
        const srcH = Math.max(1, Math.round(img.height * (2 / 900)));
        ctx.drawImage(img, 0, 0, img.width, srcH, x, 0, fw, y);
      }
    }

    function feather(x, y, fw, fh) {
      const f = Math.max(40, fw * 0.04);
      // left
      let g = ctx.createLinearGradient(x, 0, x + f, 0); g.addColorStop(0, '#110E09'); g.addColorStop(1, 'rgba(17,14,9,0)');
      ctx.fillStyle = g; ctx.fillRect(x, 0, f, H);
      // right
      g = ctx.createLinearGradient(x + fw, 0, x + fw - f, 0); g.addColorStop(0, '#110E09'); g.addColorStop(1, 'rgba(17,14,9,0)');
      ctx.fillStyle = g; ctx.fillRect(x + fw - f, 0, f, H);
      // bottom
      g = ctx.createLinearGradient(0, y + fh, 0, y + fh - f); g.addColorStop(0, '#110E09'); g.addColorStop(1, 'rgba(17,14,9,0)');
      ctx.fillStyle = g; ctx.fillRect(0, y + fh - f, W, f);
      // solid outside left/right/bottom
      ctx.fillStyle = '#110E09';
      if (x > 0) ctx.fillRect(0, 0, x, H);
      if (x + fw < W) ctx.fillRect(x + fw, 0, W - (x + fw), H);
      if (y + fh < H) ctx.fillRect(0, y + fh, W, H - (y + fh));
    }

    function draw() {
      const s = progress();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#110E09';
      ctx.fillRect(0, 0, W, H);

      // plate opacity
      stageEl.style.backgroundImage = 'none';
      plate.style.opacity = String(smoothstep(seg(s, 0.765, 0.845)));

      const { key, t } = clipAt(s);
      const frame = Math.min(105, t * 25);
      const fi = Math.floor(frame);
      const previous = key === 'B' ? 'A' : 'B';
      const dissolve = key !== 'A' && t < .5;
      if (dissolve) ensure(previous,105);
      dir = fi >= lastFrameIndex ? 1 : -1; lastFrameIndex = fi;
      prefetch(key, fi, dir);

      const place = framePlacement(s);

      // landing transform (s .75 -> .85)
      const land = easeInOutCubic(seg(s, 0.75, 0.85));
      let x = place.x, y = place.y, fw = place.fw, fh = place.fh;
      let masking = false;
      if (land > 0 && plate.naturalWidth) {
        const pr = plateRect();
        const kScale = (0.151 * pr.w) / (0.346 * place.fw);
        const burgerCx = place.x + 0.493 * place.fw;
        const burgerCy = place.y + 0.53 * place.fh;
        const targetCx = pr.x + 0.4155 * pr.w;
        const targetCy = pr.y + 0.808 * pr.h - (0.833 - 0.53) * place.fh * kScale;
        const sc = lerp(1, kScale, land);
        const cx = lerp(burgerCx, targetCx, land);
        const cy = lerp(burgerCy, targetCy, land);
        fw = place.fw * sc; fh = place.fh * sc;
        x = cx - 0.493 * fw; y = cy - 0.53 * fh;
        masking = true;
      }

      const img = bmp.get(key + ':' + fi) || nearestReady(key, fi) || lastImage || (stillReady ? still : null);
      if (img) lastImage = img;
      if (img) {
        if (masking) {
          ctx.save();
          ctx.drawImage(img, x, y, fw, fh);
          const mcx = x + 0.493 * fw, mcy = y + 0.53 * fh;
          const mask = clamp01(land * 3);
          const rr = lerp(3, 1, mask);
          const rgx = 0.2 * fw * rr, rgy = 0.36 * fh * rr;
          ctx.globalCompositeOperation = 'destination-in';
          ctx.translate(mcx, mcy);
          ctx.scale(rgx, rgy);
          const g = ctx.createRadialGradient(0,0,0,0,0,1);
          g.addColorStop(0.8, '#000'); g.addColorStop(1, 'transparent');
          ctx.fillStyle = g;
          ctx.fillRect(-mcx/rgx,-mcy/rgy,W/rgx,H/rgy);
          ctx.restore();
        } else {
          drawFrameImg(img, x, y, fw, fh);
          const next = bmp.get(key + ':' + (fi+1));
          const seam = dissolve && bmp.get(previous + ':105');
          if (next) { ctx.globalAlpha = frame-fi; drawFrameImg(next,x,y,fw,fh); }
          if (seam) { ctx.globalAlpha = 1-smoothstep(t/.5); drawFrameImg(seam,x,y,fw,fh); }
          ctx.globalAlpha = 1;
          feather(x, y, fw, fh);
        }
      }

      updateUI(s);
    }

    function plateRect() {
      // plate fills the 1440x810 design frame centered (desktop); on mobile 1.04W wide.
      if (mobile) { const w = 1.04 * W; const x = (W - w) / 2; const h = w * (810 / 1440); const y = ($('s3t').offsetTop + $('s3t').offsetHeight + 24 + H - 70 - h)/2; return { x, y, w, h }; }
      const w = 1440 * u, h = 810 * u; const x = W / 2 - 720 * u, y = H / 2 - 405 * u; return { x, y, w, h };
    }

    // ---- UI timing ----
    function setOpacity(el, o, ty) {
      if (!el) return;
      el.style.opacity = String(o);
      el.style.visibility = o <= 0.001 ? 'hidden' : 'visible';
      if (ty !== undefined) el.style.transform = `translateY(${ty}px)`;
    }
    function updateUI(s) {
      const s1 = 1 - smoothstep(seg(s, 0.02, 0.085));
      const s1drift = seg(s, 0, 0.1) * 60 * u;
      setOpacity($('s1a-inner'), s1, -s1drift);
      setOpacity($('s1b-inner'), s1, -s1drift);

      const s2in = smoothstep(seg(s, 0.06, 0.12));
      const s2out = 1 - smoothstep(seg(s, 0.60, 0.72));
      const s2move = easeInOutCubic(seg(s, 0.60, 0.72)) * 0.28 * H;
      setOpacity($('s2t-inner'), s2in * s2out, lerp(26 * u, 0, s2in) - s2move);

      q('.lab').forEach((el, i) => {
        const labin = smoothstep(seg(s, 0.36 + 0.012 * i, 0.40 + 0.012 * i));
        const labout = 1 - smoothstep(seg(s, 0.555, 0.585));
        el.style.opacity = String(labin * labout);
        el.style.visibility = labin * labout <= 0.001 ? 'hidden' : 'visible';
        const line = el.querySelector('.line');
        if (line) line.style.transform = `scaleX(${lerp(0.2, 1, easeOutCubic(labin))})`;
      });

      const arrowsO = smoothstep(seg(s, 0.10, 0.14)) * (1 - smoothstep(seg(s, 0.58, 0.66)));
      q('.chev').forEach((el) => { el.style.opacity = String(arrowsO); el.style.visibility = arrowsO <= 0.001 ? 'hidden' : 'visible'; });

      const dashRow = $('dash');
      if (dashRow) { dashRow.style.opacity = String(1 - smoothstep(seg(s, 0.68, 0.76))); const bars = dashRow.querySelectorAll('i'); bars[0].classList.toggle('on', s < 0.08); bars[1].classList.toggle('on', s >= 0.08); }

      const s3o = smoothstep(seg(s, 0.80, 0.88));
      setOpacity($('s3t-inner'), s3o, lerp(30 * u, 0, easeOutCubic(s3o)));

      q('.tag').forEach((el, i) => {
        const o = smoothstep(seg(s, 0.83 + 0.01 * i, 0.89 + 0.01 * i));
        el.style.opacity = String(o);
        el.style.visibility = o <= 0.001 ? 'hidden' : 'visible';
        const inner = el.querySelector('.tag-in');
        if (inner) inner.style.transform = `translateY(${lerp(10, 0, easeOutCubic(o))}px)`;
      });
    }

    // ---- Lenis smooth scroll ----
    let lenis = null, raf = 0;
    function loop(now) {
      if (destroyed) return;
      if (lenis) lenis.raf(now);
      const oldY = scrollY;
      scrollY = window.scrollY || 0;
      if (!introDone && scrollY / divisor() > 0) introDone = true;
      if (dirty || oldY !== scrollY || (introStart && !introDone)) {
        dirty = false;
        draw();
        if (introT() >= 4.24) introDone = true;
      }
      raf = requestAnimationFrame(loop);
    }

    // ---- reveal section 1 ----
    function reveal() {
      if (rm) { q('.reveal').forEach((el) => { el.style.opacity = '1'; el.style.transform = 'none'; }); return; }
      q('.reveal').forEach((el, i) => {
        try {
          el.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 1000, delay: 150 + 80 * i, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' });
        } catch { el.style.opacity = '1'; }
      });
      setTimeout(() => q('.reveal').forEach((el) => { el.style.opacity = '1'; }), 2600);
    }

    // ---- boot ----
    resize();
    plate.onload = () => { dirty = true; };
    plate.src = PLATE;
    still.onload = () => { stillReady = true; dirty = true; };
    still.onerror = () => {};
    still.src = START_STILL;

    const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
    fontsReady.then(() => { if (!destroyed) { resize(); reveal(); } });

    // Lenis smooth scroll (npm, lenis@1.1.13: call lenis.raf(now) ourselves)
    if (!rm) {
      import('lenis').then(({ default: Lenis }) => {
        if (destroyed) return;
        try { lenis = new Lenis({ duration: 1.35, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true }); } catch { lenis = null; }
      }).catch(() => {});
    }

    async function boot() {
      for (const key of ['A','B','C']) {
        try { await loadClip(key); }
        catch { if (destroyed) return; }
      }
    }
    boot();
    raf = requestAnimationFrame(loop);
    window.addEventListener('resize', resize);

    function cleanup() {
      destroyed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      abort.abort();
      try { lenis && lenis.destroy && lenis.destroy(); } catch {}
      for (const b of bmp.values()) { try { b.close && b.close(); } catch {} }
      bmp.clear();

    }
    return cleanup;

  }, []);

  // The "Browse menus" / search controls take visitors to the dedicated directory page.
  const toExplore = () => (e) => {
    e && e.preventDefault();
    router.push('/explore');
  };
  const waHref = whatsapp ? `https://wa.me/${whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent('Hello KotliMenu')}` : null;

  return (
    <div className="story" ref={rootRef}>
      <nav id="nav">
        <button className="menu-icon" aria-label="Menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}><span /><span /><span /></button>
        <Link className="center-logo" href="/" aria-label="KotliMenu home"><LogoText /></Link>
        <span className="links">
          <Link href="/restaurants">RESTAURANTS</Link>
          <Link href="/cafes">CAFES</Link>
          <Link href="/how-it-works">HOW IT WORKS</Link>
        </span>
        <button className="pill" onClick={toExplore(false)}>BROWSE MENUS</button>
        <button className="search" aria-label="Search" onClick={toExplore(true)}>
          <svg viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="10.5" cy="10.5" r="7" /><line x1="16" y1="16" x2="22" y2="22" /></svg>
        </button>
      </nav>

      {menuOpen && (
        <div className="nav-menu" onClick={() => setMenuOpen(false)}>
          <Link href="/restaurants">Restaurants</Link>
          <Link href="/cafes">Cafes</Link>
          <Link href="/how-it-works">How it works</Link>
          <Link href="/explore">Browse menus</Link>
          <Link href="/register">Register business</Link>
          <Link href="/login">Owner sign in</Link>
        </div>
      )}

      {waHref && (
        <a id="chat" href={waHref} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp">
          <svg viewBox="0 0 24 24" fill="none" stroke="#17130F" strokeWidth="1.9"><path d="M4 5.5h16v10.5H10l-4.5 3.5V16H4z" /></svg>
        </a>
      )}

      <section id="story">
        <div id="stage">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img id="plate" alt="" crossOrigin="anonymous" />
          <canvas id="cv" />

          {/* Section 1 copy */}
          <div className="ui" id="u1">
            <div className="ui-block" id="s1a" style={{ left: dx(74), top: dy(218), width: px(510) }}>
              <div id="s1a-inner">
                <p className="eb reveal">SECTION 1 — THE BURGER</p>
                <h1 className="h reveal" style={{ fontSize: px(52.5), lineHeight: 1.067, marginTop: px(26) }}>Burgers,<br />stacked one<br />layer at a time.</h1>
                <button className="btn reveal" style={{ marginTop: px(22) }} onClick={toExplore(false)}>BROWSE MENUS
                  <svg viewBox="0 0 20 12" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M0 6h20M15 1l5 5-5 5" /></svg>
                </button>
              </div>
            </div>
            <div className="ui-block" id="s1b" style={{ left: dx(988), top: dy(255), width: px(400) }}>
              <div id="s1b-inner">
                <h2 className="h reveal" style={{ fontSize: px(52.5), lineHeight: 1.067, letterSpacing: '0.088em' }}>Smashed<br />to order.</h2>
                <p className="p reveal" style={{ marginTop: px(20), width: px(380) }}>Fresh beef, real ingredients, <br />thoughtfully layered and <br />smash-seared for maximum <br />flavour in every bite.</p>
                <Link className="btn mobile-browse" href="/explore">Browse menus →</Link>
              </div>
            </div>
          </div>

          {/* Section 2 copy + labels + arrows */}
          <div className="ui" id="u2">
            <div className="ui-block" id="s2t" style={{ left: '50%', top: dy(81), transform: 'translateX(-50%)', textAlign: 'center' }}>
              <div id="s2t-inner">
                <p className="eb">SECTION 2 — THE BUILD</p>
                <h2 className="h" style={{ fontSize: px(55), letterSpacing: '0.04em', marginTop: px(29) }}>Flavour in every layer.</h2>
              </div>
            </div>
            {LABELS.map((l, i) => (
              <div key={i} className="lab">
                <span className="line" style={{ width: px(960 - l.start), transformOrigin: 'left center' }} />
                <span className="word">{l.word}</span>
              </div>
            ))}
            <button className="chev" style={{ left: px(28) }} aria-label="Previous" onClick={() => window.scrollTo({ top: 0.30 * (mobileDivisorForScroll()), behavior: reduced ? 'auto' : 'smooth' })}>
              <svg viewBox="0 0 26 44" fill="none" stroke="currentColor" strokeWidth="2"><path d="M24 2L3 22l21 20" /></svg>
            </button>
            <button className="chev" style={{ right: px(28) }} aria-label="Next" onClick={() => window.scrollTo({ top: 0.40 * (mobileDivisorForScroll()), behavior: reduced ? 'auto' : 'smooth' })}>
              <svg viewBox="0 0 26 44" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 2l21 20L2 42" /></svg>
            </button>
          </div>

          {/* Section 3 copy + tags */}
          <div className="ui" id="u3">
            <div className="ui-block" id="s3t" style={{ left: dx(76), top: dy(84), width: px(600) }}>
              <div id="s3t-inner">
                <h2 className="h" style={{ fontSize: px(55), letterSpacing: '0.045em' }}>A burger for<br />every craving.</h2>
                <p className="site-italic" style={{ fontFamily: 'var(--font-castoro), serif', fontStyle: 'italic', fontSize: px(31), lineHeight: 1.2, marginTop: px(-4), color: 'var(--ink)' }}>The house menu.</p>
                <button className="btn btn-filled" style={{ height: px(55), padding: `0 ${px(34)}`, marginTop: px(24) }} onClick={toExplore(false)}>SEE THE MENU
                  <svg viewBox="0 0 20 12" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M0 6h20M15 1l5 5-5 5" /></svg>
                </button>
              </div>
            </div>
            {TAGS.map((t, i) => (
              <div key={i} className="tag">
                <div className="tag-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <span className="word">{t.word}</span>
                  <span className="tick" />
                </div>
              </div>
            ))}
          </div>

          <div id="dash"><i className="on" /><i /><i /></div>
        </div>
      </section>
    </div>
  );

  // scroll target helper for chevrons (divisor in px). Defined via closure fallback.
  function mobileDivisorForScroll() {
    const h = typeof window !== 'undefined' ? window.innerHeight : 800;
    const m = typeof window !== 'undefined' && window.innerWidth <= 820;
    return (m ? 5.2 : 6) * h;
  }
}
