'use client';
import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { motion, useAnimation, useReducedMotion } from 'framer-motion';
import Brand from '@/components/Brand';
import { FadeUp } from '@/components/motion';

const HeroScene = dynamic(() => import('@/components/three/HeroScene'), {
  ssr: false,
  loading: () => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/logo-icon.png" alt="KotliMenu logo" className="h-44 w-44 object-contain" />
  ),
});

export default function LoginForm({superAdmin=false}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const controls = useAnimation();
  const reduced = useReducedMotion();

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
    const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, portal: superAdmin ? 'admin' : 'owner' }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || 'Sign in failed.');
      setBusy(false);
      if (!reduced) controls.start({ x: [0, -7, 7, -5, 5, 0], transition: { duration: 0.38 } });
      return;
    }
    window.location.replace(data.owner ? '/owner' : '/admin');
    } catch {
      setBusy(false);
      setError('Could not reach the login service. Please try again.');
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-ink-600 bg-ink-900/90 md:grid-cols-2">
        <div className="relative hidden flex-col items-center justify-center gap-5 bg-gradient-to-br from-ember-700/40 via-ink-900 to-ink-900 p-10 md:flex">
          <HeroScene />
          <div className="text-center">
            <div className="text-4xl font-bold tracking-tight">Kotli<span className="text-ember-500">Menu</span></div>
            <p className="mt-2 text-neutral-300">{superAdmin ? 'Manage business registrations and subscriptions.' : 'Your menu, offers and orders in one place.'}</p>
          </div>
        </div>
        <motion.form animate={controls} onSubmit={submit} className="flex flex-col justify-center gap-4 p-8 md:p-12">
          <div className="md:hidden"><Brand /></div>
          <FadeUp delay={0.05}>
            <h1 className="text-2xl font-bold">{superAdmin ? 'Super admin login' : 'Owner login'}</h1>
            <p className="mt-1 text-sm text-neutral-400">{superAdmin ? 'Use your KotliMenu platform administrator account.' : 'Use the email and password you registered for your cafe or restaurant.'}</p>
          </FadeUp>
          <FadeUp delay={0.12}><div className="relative">
            <Mail size={16} className="absolute left-3 top-3.5 text-neutral-500" />
            <input className="input pl-9" type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" />
          </div></FadeUp>
          <FadeUp delay={0.19}><div className="relative">
            <Lock size={16} className="absolute left-3 top-3.5 text-neutral-500" />
            <input className="input px-9" type={show ? 'text' : 'password'} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-3 top-3 text-neutral-500 hover:text-neutral-300">
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div></FadeUp>
          {error && <FadeUp><p role="alert" className="rounded-lg border border-red-900 bg-red-950/50 px-3 py-2 text-sm text-red-300">{error}</p></FadeUp>}
          <FadeUp delay={0.26}><button className="btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button></FadeUp>
        {!superAdmin && <Link href="/register" className="text-center text-sm text-amber-400">Register your business · 2 months free</Link>}
          <Link className="text-center text-sm text-neutral-400" href="/">Back to KotliMenu</Link>
        </motion.form>
      </div>
    </div>
  );
}
