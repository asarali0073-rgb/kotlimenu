'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { UploadCloud } from 'lucide-react';
import { ScaleIn, FadeUp } from '@/components/motion';

export default function MenuUploader({ restaurantId, hasMenu }) {
  const router = useRouter();
  const input = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  function pick(f) {
    if (!f) return;
    setError(''); setDone(false);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) { setError('Only JPG, PNG or WEBP images are allowed.'); return; }
    if (f.size > 8 * 1024 * 1024) { setError('Image is larger than 8 MB.'); return; }
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  async function upload() {
    setBusy(true); setError('');
    const fd = new FormData(); fd.append('file', file);
    const res = await fetch(`/api/restaurants/${restaurantId}/menu`, { method: 'POST', body: fd });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setError(data.error || 'Upload failed.'); return; }
    setFile(null); setPreview(''); setDone(true);
    router.refresh();
  }

  return (
    <div>
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
        onClick={() => input.current?.click()}
        role="button" tabIndex={0}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
        className={`flex min-h-48 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-colors ${drag ? 'border-ember-500 bg-ember-600/10' : 'border-ink-600 hover:border-ember-600'}`}>
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <ScaleIn><img src={preview} alt="Selected menu preview" className="max-h-56 rounded-lg object-contain" /></ScaleIn>
        ) : (
          <>
            <UploadCloud size={36} className="text-neutral-400" />
            <p className="text-sm text-neutral-300">Drag and drop an image here, or click to choose</p>
            <p className="text-xs text-neutral-500">JPG, PNG or WEBP, up to 8 MB</p>
          </>
        )}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      </div>
      {error && <FadeUp><p role="alert" className="mt-2 text-sm text-red-300">{error}</p></FadeUp>}
      {done && <FadeUp><p role="status" className="mt-2 text-sm text-green-400">Menu uploaded. The display screen updates by itself.</p></FadeUp>}
      <button onClick={upload} disabled={!file || busy} className="btn-primary mt-3 w-full">
        {busy ? 'Uploading to cloud storage…' : hasMenu ? 'Replace menu' : 'Upload menu'}
      </button>
    </div>
  );
}
