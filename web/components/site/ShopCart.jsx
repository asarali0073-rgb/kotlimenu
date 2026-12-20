'use client';
import {useState} from 'react';
import {whatsappNumber} from './RestaurantActions';

export default function ShopCart({shop}) {
  const [payment,setPayment]=useState('Cash on delivery');
  const [counts,setCounts]=useState({});
  const [order,setOrder]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const phone=whatsappNumber(shop.contact);
  const lines=shop.items.filter(i=>counts[i.id]).map(i=>({...i,quantity:counts[i.id]}));
  const total=lines.reduce((sum,i)=>sum+i.price*i.quantity,0);
  const quantity=lines.reduce((sum,i)=>sum+i.quantity,0);
  function adjust(id,delta) {
    setCounts(prev=>({...prev,[id]:Math.max(0,Math.min(99,(prev[id]||0)+delta))}));
  }
  async function checkout(){
    setBusy(true);
    setError('');
    try {
      const res=await fetch('/api/public/restaurants/'+shop.id+'/orders',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({payment,lines:lines.map(({id,quantity,price})=>({id,quantity,price}))})});
      const data=await res.json();
      if(!res.ok) throw new Error(data.error);
      setOrder(data);
      setCounts({});
    } catch(e){setError(e.message||'Could not place order.');}
    finally{setBusy(false);}
  }
  if(order) {
    const message=['Salam '+shop.name+', please confirm order #'+order.id,
      ...order.items.map(i=>i.quantity+' × '+i.name+' — Rs '+i.quantity*i.price),
      'Subtotal PKR '+order.total,'Payment: '+order.payment,'Please confirm payment and pickup or delivery.'].join('\n');
    return <section className="rcard mb-8 gap-4" role="status">
      <h2 className="site-h text-2xl">Order request #{order.id}</h2>
      <p>Sent to {shop.name} · PKR {order.total} · {order.payment}</p>
      <p className="site-p">Send your order number on WhatsApp so the shop can confirm availability and delivery. No payment has been taken.</p>
      <a className="site-btn site-btn-filled self-start" target="_blank" rel="noopener noreferrer" href={'https://wa.me/'+phone+'?text='+encodeURIComponent(message)}>Confirm on WhatsApp →</a>
      <button className="self-start text-sm underline" onClick={()=>setOrder(null)}>Start another order</button>
    </section>;
  }
  return <section className="mb-8">
    <h2 className="site-eyebrow mb-4">Order from {shop.name}</h2>
    <div className="grid items-start gap-5 md:grid-cols-[1.5fr_1fr]">
      <div className="divide-y divide-white/10">
        {shop.items.map(i=><div className="flex items-center gap-3 py-4" key={i.id}>
          {i.photo && <img loading="lazy" alt="" className="h-16 w-16 rounded-xl object-cover" src={'/api/media/items/'+shop.id+'/'+i.id+'?v='+encodeURIComponent(i.photo)}/>}
          <div className="min-w-0 flex-1"><h3 className="site-h break-words text-xl">{i.name}</h3><p className="text-sm text-amber-300">Rs {i.price}</p></div>
          <div className="flex items-center gap-2 rounded-full border border-amber-400/40 text-amber-200">
            {!!counts[i.id] && <><button className="h-10 w-10" disabled={busy} aria-label={'Remove one '+i.name} onClick={()=>adjust(i.id,-1)}>−</button><span>{counts[i.id]}</span></>}
            <button className="h-10 min-w-10 px-3" aria-label={'Add '+i.name} disabled={busy||counts[i.id]>=99} onClick={()=>adjust(i.id,1)}>{counts[i.id]?'+':'+ Add'}</button>
          </div>
        </div>)}
      </div>
      <aside className="rcard gap-4 md:sticky md:top-24">
        <h3 className="site-h text-2xl">Your cart ({quantity})</h3>
        {!quantity && <p className="site-p text-sm">Add dishes from this shop to get started.</p>}
        {lines.map(i=><div key={i.id} className="flex justify-between gap-2 text-sm"><span className="break-words">{i.quantity} × {i.name}</span><span className="shrink-0">Rs {i.quantity*i.price}</span></div>)}
        <strong className="border-t border-white/10 pt-3">Subtotal · PKR {total}</strong>
        <fieldset className="space-y-2 text-sm"><legend className="font-semibold">Payment method</legend>
          {['Cash on delivery','WhatsApp'].map(p=><label key={p} className="flex items-center gap-2"><input type="radio" name="payment" checked={payment===p} onChange={()=>setPayment(p)}/>{p==='WhatsApp'?'Arrange directly on WhatsApp':p}</label>)}
        </fieldset>
        <p className="site-p text-sm">Confirm delivery charges and payment with the shop on WhatsApp after placing your request.</p>
        {error && <p role="alert" className="text-red-300">{error}</p>}
        {/^923[0-9]{9}$/.test(phone||'') ? <button disabled={!quantity||busy} className="site-btn site-btn-filled disabled:opacity-50" onClick={checkout}>{busy?'Sending…':'Place order request'}</button> : <p>Ordering unavailable</p>}
      </aside>
    </div>
  </section>;
}
