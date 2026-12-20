'use client';
import { useState } from 'react';
import Link from 'next/link';

export default function Register() {
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  async function register(e){
    e.preventDefault();
    const body=Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    try {
      const res=await fetch('/api/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      if(!res.ok) throw new Error((await res.json()).error);
      window.location.assign('/owner');
    } catch(err){setError(err.message);setBusy(false);}
  }
  return <main className="mx-auto grid min-h-screen max-w-5xl items-center gap-8 px-5 py-12 md:grid-cols-2">
    <section>
      <Link href="/" className="text-xl font-bold">Kotli<span className="text-amber-400">Menu</span></Link>
      <h1 className="mt-8 text-5xl font-bold">Your menu.<br/>Your customers.</h1>
      <p className="mt-6 max-w-sm text-lg text-neutral-300">Publish a menu, share deals and receive orders on WhatsApp. Your first two months are free.</p>
      <p className="mt-4 text-sm text-amber-300">No card required · No automatic charges</p>
    </section>
    <form className="card space-y-4 p-6 sm:p-8" onSubmit={register}>
      <h2 className="text-2xl font-semibold">Create your business account</h2>
      <label className="block">Business name<input className="input mt-1" name="name" required maxLength={120}/></label>
      <label className="block">Business type<select name="category" className="input mt-1"><option value="restaurant">Restaurant</option><option value="cafe">Cafe</option></select></label>
      <label className="block">Public WhatsApp number<input className="input mt-1" name="contact" type="tel" required placeholder="0300 1234567"/></label>
      <p className="text-xs text-neutral-400">Customers will see this number on your menu and send orders to it.</p>
      <label className="block">Email<input className="input mt-1" name="email" type="email" required autoComplete="email"/></label>
      <label className="block">Password<input className="input mt-1" type="password" name="password" minLength={8} required placeholder="At least 8 characters" autoComplete="new-password"/></label>
      {error && <p role="alert" className="text-red-300">{error}</p>}
      <button disabled={busy} className="btn-primary w-full">{busy?'Creating account…':'Start my free trial'}</button>
      <Link href="/login" className="block text-center text-sm text-amber-300">Already registered? Sign in</Link>
    </form>
  </main>;
}
