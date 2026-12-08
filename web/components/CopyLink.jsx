'use client';
import { useState } from 'react';
import { Copy, Check, ExternalLink } from 'lucide-react';

export default function CopyLink({ path }) {
  const [copied, setCopied] = useState(false);
  function full() { return `${window.location.origin}${path}`; }
  async function copy() {
    try { await navigator.clipboard.writeText(full()); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {}
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <code className="rounded-lg border border-ink-600 bg-ink-900 px-3 py-2 text-sm text-ember-300">{path}</code>
      <button onClick={copy} className="btn-ghost px-3 py-2">{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? 'Copied' : 'Copy link'}</button>
      <a href={path} target="_blank" rel="noreferrer" className="btn-ghost px-3 py-2"><ExternalLink size={16} /> Open display</a>
    </div>
  );
}
