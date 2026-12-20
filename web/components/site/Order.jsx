'use client';
import {useState} from 'react';
import {whatsappNumber} from './RestaurantActions';

export default function Order({name,contact,offer,separate}){
  const [payment,setPayment]=useState('Cash on delivery');
  const [items,setItems]=useState('');
  const [quantity,setQuantity]=useState(1);
  const [selected,setSelected]=useState([]);
  const [notes,setNotes]=useState('');
  const deals=[...new Set((offer||'').split('\n').map(s=>s.trim()).filter(Boolean))];
  const phone=whatsappNumber(contact);
  const available=/^[1-9]\d{7,14}$/.test(phone||'');
  function send(event){
    event.preventDefault();
    const text=['Salam '+name+'! I would like to order:',...selected.map(s=>'1 × '+s),
      items.trim() && quantity+' × '+items.trim(),notes.trim() && 'Notes: '+notes.trim(),
      'Payment: '+payment,'Please confirm availability and total price.',window.location.href].filter(Boolean).join('\n');
    window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(text),'_blank','noopener,noreferrer');
  }
  return <form onSubmit={send} className="rcard mt-6 gap-4 p-5" style={{fontFamily:'var(--font-jost)'}}>
    {!!deals.length && <div><h2 className="site-eyebrow mb-3">Current offers</h2>
      {deals.map(deal=><label key={deal} className="mb-2 flex items-center gap-3 rounded-xl border border-amber-400/20 bg-amber-400/10 p-4 text-amber-200">
        {available && <input type="checkbox" className="h-5 w-5 shrink-0 accent-amber-400" checked={selected.includes(deal)}
          onChange={e=>setSelected(e.target.checked?[...selected,deal]:selected.filter(s=>s!==deal))}/>}
        <span className="break-words">{deal}</span>
      </label>)}</div>}
    {available && <>
      <h2 className="site-h text-2xl">{separate?'Other items & offers via WhatsApp':'Order on WhatsApp'}</h2>
      {separate && <p className="site-p text-sm">This message goes directly to the shop, separately from your cart.</p>}
      <p className="text-sm text-neutral-300">{name} · {contact}</p>
      <div className="flex gap-3">
        <label className="min-w-0 flex-1">Menu item<input className="site-input mt-1" value={items} onChange={e=>setItems(e.target.value)} placeholder="e.g. Chicken burger" maxLength={180}/></label>
        <label className="w-24">Quantity<input className="site-input mt-1" type="number" required min="1" max="99" value={quantity} onChange={e=>setQuantity(e.target.value)}/></label>
      </div>
      <label>Order notes<textarea className="site-input mt-1" maxLength={400} placeholder="Other items, pickup or delivery details" value={notes} onChange={e=>setNotes(e.target.value)}/></label>
      <label>Payment method<select className="site-input mt-1" value={payment} onChange={e=>setPayment(e.target.value)}><option>Cash on delivery</option><option>Arrange directly on WhatsApp</option></select></label>
      <button className="site-btn site-btn-filled self-start disabled:opacity-50" disabled={!items.trim()&&!selected.length}>Continue to WhatsApp →</button>
      <p className="text-sm text-neutral-400">Review and press Send in WhatsApp. The restaurant will confirm the price and availability.</p>
    </>}
  </form>;
}
