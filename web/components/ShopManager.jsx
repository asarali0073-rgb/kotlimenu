'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';

const actions={New:['Accepted','Declined'],Accepted:['Ready','Cancelled'],Ready:['Completed','Cancelled']};
const labels={Accepted:'Accept',Declined:'Decline',Ready:'Mark ready',Completed:'Complete',Cancelled:'Cancel'};

export default function ShopManager({shop}) {
  const router=useRouter();
  const [draft,setDraft]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const items=draft?.items||shop.items;
  const update=next=>setDraft({items:next,version:draft?.version??JSON.stringify(shop.items)});
  const change=(idx,data)=>update(items.map((item,i)=>i===idx?{...item,...data}:item));
  async function photo(item,file){
    const form=new FormData();
    if(file) form.append('file',file);
    setBusy(true);
    setError('');
    try {
      const response=await fetch('/api/restaurants/'+shop.id+'/menu/photos/'+item.id,{
        method:file?'POST':'DELETE',body:file?form:undefined});
      if(!response.ok) throw new Error('Unable to update photo. Use JPG, PNG or WebP up to 8 MB and check your subscription.');
      router.refresh();
    } catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  async function submit(path,body,method='PATCH'){
    setBusy(true);
    setError('');
    try {
      const response=await fetch('/api/restaurants/'+shop.id+path,{method,
        headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      if(!response.ok) throw new Error((await response.json()).error);
      if(method==='PUT') setDraft(null);
      router.refresh();
    } catch(e){setError(e.message||'Please try again.');}
    finally {setBusy(false);}
  }
  const pending=shop.orders.filter(o=>actions[o.status]);
  return <section className="mb-6 space-y-5">
    <div className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Shop orders · {pending.length} open</h2>
        <button className="btn-ghost" onClick={()=>router.refresh()}>Refresh orders</button>
      </div>
      <p className="mb-4 text-sm text-neutral-400">Match the order number with the customer on WhatsApp before you accept. Showing the latest 100 requests.</p>
      {!shop.orders.length && <p className="rounded-xl bg-white/5 p-4 text-sm">No orders yet. Add items below to start taking orders.</p>}
      <div className="max-h-96 overflow-y-auto">
        {[...pending,...shop.orders.filter(o=>!actions[o.status])].map(o=><article key={o.id} className="space-y-2 border-t border-white/10 py-4">
          <div className="flex flex-wrap items-center gap-3"><strong>#{o.id}</strong><span className="badge-amber">{o.status}</span>
            <time className="text-xs text-neutral-400">{new Date(o.createdAt).toLocaleString('en-GB',{timeZone:'Asia/Karachi'})} PKT</time></div>
          {o.items.map((i,k)=><p key={k} className="flex justify-between gap-3 text-sm"><span className="break-all">{i.quantity} × {i.name}</span><span>Rs {i.price*i.quantity}</span></p>)}
          <div className="flex flex-wrap items-center gap-2"><strong className="mr-auto">PKR {o.total} · {o.payment||'WhatsApp'}</strong>
            {actions[o.status]?.map((status,i)=><button key={status} disabled={busy} className={i?'btn-ghost':'btn-primary'}
              onClick={()=>submit('/orders/'+o.id,{previous:o.status,status})}>{labels[status]}</button>)}</div>
        </article>)}
      </div>
    </div>
    {error && <p role="alert" className="text-red-300">{error}</p>}
    <form className="card space-y-4 p-5" onSubmit={e=>{e.preventDefault();submit('/items',draft,'PUT');}}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Shop items</h2>
        {shop.listed && shop.subscriptionActive && <Link className="text-sm text-amber-300" href={'/restaurants/'+shop.id}>Open shop →</Link>}</div>
      <p className="text-sm text-neutral-400">Save dishes and priced deals, then add a photo to each item. Uncheck Available to hide sold-out items.</p>
      {items.map((item,k)=><div key={item.id||k} className="flex flex-wrap items-end gap-3 border-t border-white/10 pt-3 text-sm">
        {item.photo && <img alt="" className="h-16 w-16 rounded-lg object-cover" src={'/api/media/items/'+shop.id+'/'+item.id+'?v='+encodeURIComponent(item.photo)}/>}
        <label className="min-w-40 flex-1">Item name<input className="input mt-1" required maxLength={80} placeholder="Chicken burger" value={item.name} onChange={e=>change(k,{name:e.target.value})}/></label>
        <label className="w-28">Price (PKR)<input className="input mt-1" type="number" min="1" max="1000000" required value={item.price} onChange={e=>change(k,{price:e.target.value?Number(e.target.value):''})}/></label>
        <label className="py-2"><input type="checkbox" checked={item.available} onChange={e=>change(k,{available:e.target.checked})}/> Available</label>
        {item.id && !draft && <label className="btn-ghost cursor-pointer">{item.photo?'Replace photo':'Add photo'}
          <input type="file" className="sr-only" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={e=>{const f=e.target.files[0];if(f) photo(item,f);e.target.value='';}}/></label>}
        {item.photo ? <button type="button" className="p-2 text-red-300" disabled={busy||!!draft} onClick={()=>photo(item,null)}>Remove photo</button> :
          <button type="button" className="p-2 text-red-300" onClick={()=>update(items.filter((_,i)=>i!==k))}>Remove item</button>}
      </div>)}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={items.length>=100} className="btn-ghost" onClick={()=>update([...items,{name:'',price:'',available:true}])}>+ Add item</button>
        {draft && <><button disabled={busy} className="btn-primary">Save items</button><button type="button" className="btn-ghost" onClick={()=>setDraft(null)}>Discard changes</button></>}
      </div>
    </form>
  </section>;
}
