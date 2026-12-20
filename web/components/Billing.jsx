'use client';
import {useEffect,useState} from 'react';
import {useRouter} from 'next/navigation';

const date=value=>new Date(value).toLocaleString('en-GB',{timeZone:'Asia/Karachi',dateStyle:'medium',timeStyle:'short'});

export function RefreshStatus(){
  const router=useRouter();
  useEffect(()=>{
    const timer=setInterval(()=>router.refresh(),30000);
    return ()=>clearInterval(timer);
  },[router]);
  return null;
}

export function DeleteMenu({rid,mid}){
  const router=useRouter();
  async function remove(){
    if(!confirm('Permanently delete this menu image? Deleting the live menu clears the display.')) return;
    const res=await fetch('/api/restaurants/'+rid+'/menu/'+mid,{method:'DELETE'});
    if(res.ok) router.refresh();
    else alert('Could not delete the menu.');
  }
  return <button type="button" onClick={remove} className="text-xs text-red-300 hover:underline">Delete</button>;
}

export function SignOut(){
  return <button className="btn-ghost" onClick={async()=>{
    await fetch('/api/auth/logout',{method:'POST'});
    window.location.assign('/login');
  }}>Sign out</button>;
}

export default function Billing({restaurant:r,admin=false}){
  const router=useRouter();
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  async function record(e){
    e.preventDefault();
    const form=e.currentTarget;
    const data=Object.fromEntries(new FormData(form));
    if(!confirm('Confirm receipt of PKR '+data.amount+' for '+data.months+' months for '+r.name+'?'))return;
    setBusy(true);
    try{
      const res=await fetch('/api/restaurants/'+r.id+'/payments',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...data,amount:Number(data.amount),months:Number(data.months)})});
      const result=await res.json();
      if(!res.ok) throw new Error(result.error);
      setMessage('Payment recorded. Active until '+date(result.endsAt)+' PKT.');
      form.reset();
      router.refresh();
    }catch(err){setMessage(err.message);}
    finally{setBusy(false);}
  }
  return <section className="card mb-6 space-y-4 p-5">
    <RefreshStatus/>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">Subscription</h2>
      <span role="status" className={r.subscriptionActive?'badge-green':'badge-red'}>{r.expired?'Subscription Ended':!r.subscriptionActive?'Paused':r.payments.length?'Paid':r.trialUntil?'2 months free':'Existing plan'}</span>
    </div>
    <div className="flex flex-wrap gap-6 text-sm text-neutral-300">
      {r.trialUntil && <p>Free trial ends<br/><strong>{date(r.trialUntil)} PKT</strong></p>}
      {r.expiresAt && <p>Access ends<br/><strong>{date(r.expiresAt)} PKT</strong></p>}
    </div>
    {!admin && <p className="text-sm text-neutral-400">Contact KotliMenu to renew with your business ID {r.id}. Your screen and public listing turn off when access ends. Your menu stays saved.</p>}
    {admin && <form className="space-y-3 border-t border-white/10 pt-4" onSubmit={record}>
      <p className="text-sm">Record a payment already received. Unused trial and paid time carry over. Recording a payment reactivates the display.</p>
      <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label>Amount (PKR)<input type="number" min="1" max="100000000" className="input mt-1" name="amount" required/></label>
        <label>Duration<select name="months" defaultValue="6" className="input mt-1">{[1,3,6,12].map(m=><option key={m} value={m}>{m} month{m>1?'s':''}</option>)}</select></label>
        <label>Receipt reference<input name="reference" required maxLength={80} className="input mt-1"/></label>
        <button className="btn-primary" disabled={busy}>Record payment</button>
      </div>
      <p role="status">{message}</p>
    </form>}
    {!!r.payments.length && <div><h3 className="font-semibold">Payment history</h3>
      {r.payments.map(p=><div key={p.reference} className="mt-2 break-words border-t border-white/10 pt-2 text-sm">
        <b>PKR {p.amount} · {p.months} months</b> · {p.reference}
        <p className="text-neutral-400">Received {date(p.paidAt)} · Coverage {date(p.startsAt)} – {date(p.endsAt)} PKT</p>
      </div>)}</div>}
  </section>;
}
