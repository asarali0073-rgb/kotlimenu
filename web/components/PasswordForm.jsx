'use client';
import { useState } from 'react';

export default function PasswordForm() {
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg({ type: '', text: '' });
    const res = await fetch('/api/auth/password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword: cur, newPassword: next }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setMsg({ type: 'err', text: data.error || 'Could not change password.' }); return; }
    setCur(''); setNext(''); setMsg({ type: 'ok', text: 'Password changed.' });
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <div><label className="label" htmlFor="cp">Current password</label><input id="cp" type="password" className="input" value={cur} onChange={(e) => setCur(e.target.value)} required autoComplete="current-password" /></div>
      <div><label className="label" htmlFor="np">New password (8+ characters)</label><input id="np" type="password" className="input" value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} autoComplete="new-password" /></div>
      {msg.text && <p role="status" className={`text-sm ${msg.type === 'ok' ? 'text-green-400' : 'text-red-300'}`}>{msg.text}</p>}
      <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
    </form>
  );
}
