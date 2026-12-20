'use client';
import './story.css';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

// ---- Assets (exact URLs from the spec) ----
const CLIP_A = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261212_185835_f1253cbc-996a-490c-905d-677c6da14425.mp4';
const CLIP_B = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261212_185836_305ff7ff-0eaa-40a9-8ebd-80013923a8f3.mp4';
const CLIP_C = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261212_185838_789c527a-dfa7-4c0e-b4c7-0dfcd9f9d5cc.mp4';
const START_STILL = 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261212_185633_233ef90f-8e7e-4053-b048-5912caa9ab42.png&w=1920&q=85';
const PLATE = 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261212_185641_f515eecd-aa12-4321-bd19-745355e006db.png&w=1920&q=85';
const MP4BOX_URL = 'https://unpkg.com/mp4box@0.5.2/dist/mp4box.all.min.js';

// Design-coordinate helpers (1440x810 frame; --u set from JS).
const U = 'var(--u)';
const px = (n) => `calc(${n} * ${U})`;
const dx = (x) => `calc(50% + ${(x - 720).toFixed(2)} * ${U})`;
const dy = (y) => `calc(50% + ${(y - 405).toFixed(2)} * ${U})`;

const LABELS = [
  { word: 'RESTAURANTS', start: 874, y: 239 },
  { word: 'CAFES', start: 866, y: 335 },
  { word: 'LIVE MENUS', start: 898, y: 531 },
  { word: 'UPDATED DAILY', start: 866, y: 623 },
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

// The decoding worker, built from a Blob. Demuxes with mp4box, decodes with WebCodecs,
// posts one JPEG blob per frame back to the page.
const WORKER_SRC = `
importScripts(${JSON.stringify(MP4BOX_URL)});
const FPS = 25;
let queue = [], busy = false;
self.onmessage = (e) => { queue.push(e.data); pump(); };
function pump(){ if (busy || !queue.length) return; busy = true; const job = queue.shift(); decodeClip(job).catch((err)=>{ self.postMessage({ key: job.key, error: String(err && err.message || err) }); }).finally(()=>{ busy=false; pump(); }); }

async function decodeClip({ key, url }){
  const file = MP4Box.createFile();
  let track = null, description = null;
  const samples = [];
  await new Promise((resolve, reject) => {
    file.onError = reject;
    file.onReady = (info) => {
      track = info.videoTracks[0];
      const trak = file.getTrackById(track.id);
      for (const entry of trak.mdia.minf.stbl.stsd.entries){
        const box = entry.avcC || entry.hvcC || entry.vpcC || entry.av1C;
        if (box){ const ds = new DataStream(undefined, 0, DataStream.BIG_ENDIAN); box.write(ds); description = new Uint8Array(ds.buffer, 8); break; }
      }
      file.setExtractionOptions(track.id, null, { nbSamples: 100000 });
      file.onSamples = (id, user, s) => { for (const x of s) samples.push(x); };
      file.start();
    };
    fetch(url, { mode: 'cors' }).then(r => r.arrayBuffer()).then(buf => { buf.fileStart = 0; file.appendBuffer(buf); file.flush(); resolve(); }).catch(reject);
  });
  if (!track) throw new Error('no video track');

  const canvas = new OffscreenCanvas(1600, 900);
  const ctx = canvas.getContext('2d');
  let count = 0;
  const decoder = new VideoDecoder({
    output: (frame) => {
      const i = Math.round(frame.timestamp / 1e6 * FPS);
      ctx.clearRect(0, 0, 1600, 900);
      ctx.drawImage(frame, 0, 0, 1600, 900);
      frame.close();
      canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 }).then((blob) => { self.postMessage({ key, i, blob }); });
      count++;
    },
    error: (err) => { self.postMessage({ key, error: String(err.message || err) }); },
  });
  decoder.configure({ codec: track.codec, codedWidth: track.video.width, codedHeight: track.video.height, description });
  for (const s of samples){
    decoder.decode(new EncodedVideoChunk({ type: s.is_sync ? 'key' : 'delta', timestamp: s.cts * 1e6 / track.timescale, duration: s.duration * 1e6 / track.timescale, data: s.data }));
  }
  await decoder.flush();
  self.postMessage({ key, done: true, total: samples.length });
}
`;

// ---- math ----
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (v, a, b) => clamp01((v - a) / (b - a));
const smoothstep = (t) => t * t * (3 - 2 * t);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function supported() {
  if (typeof window === 'undefined') return false;
  const okCodecs = 'VideoDecoder' in window && 'EncodedVideoChunk' in window && typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined';
  const saveData = navigator.connection && navigator.connection.saveData;
  return okCodecs && !saveData;
}

export default function ScrollStory({ whatsapp }) {
  const rootRef = useRef(null);
  const [useFilm, setUseFilm] = useState(true);
  const [reduced, setReduced] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setReduced(rm);
    if (!supported()) { setUseFilm(false); return; }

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
    let worker = null, blobUrl = null;
    const still = new Image(); still.crossOrigin = 'anonymous'; let stillReady = false;

    function cacheBitmap(key, i, b) {
      const k = key + ':' + i;
      if (bmp.has(k)) { bmp.delete(k); bmp.set(k, b); return; }
      bmp.set(k, b);
      if (bmp.size > 60) { const first = bmp.keys().next().value; const old = bmp.get(first); bmp.delete(first); old && old.close && old.close(); }
    }
    function ensure(key, i) {
      if (i < 0) return;
      const blob = clips[key].frames[i];
      if (!blob) return;
      const k = key + ':' + i;
      if (bmp.has(k) || blob.__pending) return;
      blob.__pending = true;
      createImageBitmap(blob).then((b) => { if (!destroyed) cacheBitmap(key, i, b); blob.__pending = false; }).catch(() => { blob.__pending = false; });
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
      W = window.innerWidth; H = window.innerHeight; mobile = W <= 820;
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
        if (mobile) { el.style.left = (W - 148) + 'px'; el.style.top = (H * 0.28 + i * 44) + 'px'; }
        else { el.style.left = (W / 2 + (l.start - 720) * u) + 'px'; el.style.top = (H / 2 + (l.y - 405) * u) + 'px'; }
      });
      const pr = plateRect();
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

    let introStart = 0, introDone = false;
    function introT() {
      if (introDone || !introStart) return introDone ? 4.24 : 0;
      const t = (performance.now() - introStart) / 1000;
      return Math.min(t, 4.24);
    }

    function framePlacement(s) {
      if (mobile) {
        const k = easeInOutCubic(seg(s, 0.02, 0.14));
        const fw = 2.2 * W;
        const cx = lerp(0.5 * W, 0.385 * W, k);
        const cy = lerp(0.5 * H, 0.53 * H, k);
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
      plate.style.opacity = String(smoothstep(seg(s, 0.765, 0.845)));

      const { key, t } = clipAt(s);
      const fi = Math.round(t * 25);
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

      const img = (key === 'A' && !clips.A.frames.length && stillReady) ? still : nearestReady(key, fi);
      if (img) {
        if (masking) {
          ctx.save();
          ctx.drawImage(img, x, y, fw, fh);
          const mcx = x + 0.493 * fw, mcy = y + 0.53 * fh;
          const mask = clamp01(land * 3);
          const rr = lerp(3, 1, mask);
          const rgx = 0.2 * fw * rr, rgy = 0.36 * fh * rr;
          ctx.globalCompositeOperation = 'destination-in';
          const g = ctx.createRadialGradient(mcx, mcy, 0, mcx, mcy, Math.max(rgx, rgy));
          g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.8, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.save(); ctx.translate(mcx, mcy); ctx.scale(1, rgy / rgx); ctx.beginPath(); ctx.arc(0, 0, rgx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
          ctx.restore();
        } else {
          drawFrameImg(img, x, y, fw, fh);
          // seam dissolve at clip starts handled implicitly by nearestReady fallback
          feather(x, y, fw, fh);
        }
      }

      updateUI(s);
    }

    function plateRect() {
      // plate fills the 1440x810 design frame centered (desktop); on mobile 1.04W wide.
      if (mobile) { const w = 1.04 * W; const x = (W - w) / 2; const h = w * (810 / 1440); const y = H * 0.5 - h * 0.4; return { x, y, w, h }; }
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
      scrollY = window.scrollY || window.pageYOffset || 0;
      if (!introDone && scrollY / divisor() > 0) introDone = true;
      draw();
      raf = requestAnimationFrame(loop);
    }

    // ---- reveal section 1 ----
    function reveal() {
      if (reduced) { q('.reveal').forEach((el) => { el.style.opacity = '1'; el.style.transform = 'none'; }); return; }
      q('.reveal').forEach((el, i) => {
        try {
          el.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 1000, delay: 150 + 80 * i, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' });
        } catch { el.style.opacity = '1'; }
      });
      setTimeout(() => q('.reveal').forEach((el) => { el.style.opacity = '1'; }), 2600);
    }

    // ---- boot ----
    let decodeTimeout = 0, failed = false;
    function fail() { if (failed) return; failed = true; cleanup(); setUseFilm(false); }

    function startWorker() {
      try {
        blobUrl = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
        worker = new Worker(blobUrl);
      } catch { fail(); return; }
      worker.onmessage = (e) => {
        const d = e.data;
        if (d.error) { if (d.key === 'A') fail(); return; }
        if (d.done) {
          clips[d.key].done = true;
          if (d.key === 'A' && !introStart) { clearTimeout(decodeTimeout); introStart = performance.now(); }
          return;
        }
        clips[d.key].frames[d.i] = d.blob;
        if (d.key === 'A' && !introStart && clips.A.frames.length > 3) { /* have some */ }
      };
      worker.onerror = () => { if (!clips.A.done) fail(); };
      worker.postMessage({ key: 'A', url: CLIP_A });
      worker.postMessage({ key: 'B', url: CLIP_B });
      worker.postMessage({ key: 'C', url: CLIP_C });
      decodeTimeout = setTimeout(() => { if (!clips.A.frames.length) fail(); }, 15000);
    }

    resize();
    plate.src = PLATE;
    still.onload = () => { stillReady = true; };
    still.onerror = () => {};
    still.src = START_STILL;

    const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
    fontsReady.then(() => { if (!destroyed) reveal(); });

    // Lenis smooth scroll (npm, lenis@1.1.13: call lenis.raf(now) ourselves)
    if (!reduced) {
      import('lenis').then(({ default: Lenis }) => {
        if (destroyed) return;
        try { lenis = new Lenis({ duration: 1.35, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true }); } catch { lenis = null; }
      }).catch(() => {});
    }

    startWorker();
    raf = requestAnimationFrame(loop);
    window.addEventListener('resize', resize);

    function cleanup() {
      destroyed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      try { worker && worker.terminate(); } catch {}
      try { blobUrl && URL.revokeObjectURL(blobUrl); } catch {}
      try { lenis && lenis.destroy && lenis.destroy(); } catch {}
      for (const b of bmp.values()) { try { b.close && b.close(); } catch {} }
      bmp.clear();
      clearTimeout(decodeTimeout);
    }
    return cleanup;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  // The "Browse menus" / search controls take visitors to the dedicated directory page.
  const toExplore = () => (e) => {
    e && e.preventDefault();
    router.push('/explore');
  };
  const waHref = whatsapp ? `https://wa.me/${whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent('Hello KotliMenu')}` : null;

  // ---- Static fallback (no WebCodecs / Worker / OffscreenCanvas, saveData, or decode failure) ----
  if (!useFilm) {
    return (
      <div className="story" ref={rootRef}>
        <div className="story-fallback" style={{ backgroundImage: `url(${START_STILL})` }}>
          <p className="site-eyebrow">Kotli, online</p>
          <h1 className="site-h mt-3 text-5xl sm:text-6xl" style={{ maxWidth: '12ch' }}>Every table in Kotli, one tap away.</h1>
          <p className="site-p mt-4 max-w-md">Restaurants and cafes across Kotli publish their menus here, updated by the owners the moment anything changes.</p>
          <button className="site-btn mt-6 self-start" onClick={toExplore(false)}>Browse menus →</button>
        </div>
      </div>
    );
  }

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
            <div className="ui-block" id="s1a" style={{ left: dx(74), top: dy(218), width: px(500) }}>
              <div id="s1a-inner">
                <p className="eb reveal">SECTION 1 — KOTLI, ONLINE</p>
                <h1 className="h reveal" style={{ fontSize: px(52.5), lineHeight: 1.067, marginTop: px(26) }}>Every table<br />in Kotli,<br />one tap away.</h1>
                <button className="btn reveal" style={{ marginTop: px(22) }} onClick={toExplore(false)}>BROWSE MENUS
                  <svg viewBox="0 0 20 12" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M0 6h20M15 1l5 5-5 5" /></svg>
                </button>
              </div>
            </div>
            <div className="ui-block" id="s1b" style={{ left: dx(988), top: dy(255), width: px(400) }}>
              <div id="s1b-inner">
                <h2 className="h reveal" style={{ fontSize: px(52.5), lineHeight: 1.067, letterSpacing: '0.088em' }}>Fresh menus,<br />always live.</h2>
                <p className="p reveal" style={{ marginTop: px(20), width: px(380) }}>Restaurants and cafes across Kotli<br />publish their menus here,<br />updated by the owners<br />the moment anything changes.</p>
              </div>
            </div>
          </div>

          {/* Section 2 copy + labels + arrows */}
          <div className="ui" id="u2">
            <div className="ui-block" id="s2t" style={{ left: '50%', top: dy(58), transform: 'translateX(-50%)', textAlign: 'center' }}>
              <div id="s2t-inner">
                <p className="eb">SECTION 2 — HOW IT WORKS</p>
                <h2 className="h" style={{ fontSize: px(55), letterSpacing: '0.04em', marginTop: px(29) }}>Every menu, one place.</h2>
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
                <h2 className="h" style={{ fontSize: px(55), letterSpacing: '0.045em' }}>A taste for<br />every craving.</h2>
                <p className="site-italic" style={{ fontFamily: 'var(--font-castoro), serif', fontStyle: 'italic', fontSize: px(31), lineHeight: 1.2, marginTop: px(-4), color: 'var(--ink)' }}>Kotli’s menu.</p>
                <button className="btn btn-filled" style={{ height: px(55), padding: `0 ${px(34)}`, marginTop: px(24) }} onClick={toExplore(false)}>EXPLORE KOTLI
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

          <div id="dash"><i className="on" /><i /></div>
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
