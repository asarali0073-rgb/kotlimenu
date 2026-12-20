'use client';
import { useState } from 'react';
import { Phone, MessageCircle, MapPin, Share2 } from 'lucide-react';

// Normalise Pakistani numbers (e.g. 0300xxxxxxx -> 92300xxxxxxx) for wa.me.
export function whatsappNumber(contact) {
  const digits = String(contact || '').replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('92')) return digits;
  if (digits.startsWith('0')) return '92' + digits.slice(1);
  if (digits.length === 10 && digits.startsWith('3')) return '92' + digits;
  return digits;
}
const looksLikePhone = (c) => String(c || '').replace(/\D/g, '').length >= 7;

export default function RestaurantActions({ name, contact, address }) {
  const [copied, setCopied] = useState(false);
  const phone = looksLikePhone(contact);
  const wa = phone ? whatsappNumber(contact) : null;
  const mapsQuery = encodeURIComponent(`${address ? address + ', ' : ''}${name}, Kotli, Azad Kashmir`);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;

  async function share() {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    const data = { title: `${name} · KotliMenu`, text: `See ${name}'s menu on KotliMenu`, url };
    if (navigator.share) { try { await navigator.share(data); return; } catch { /* cancelled */ } }
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ }
  }

  return (
    <div className="flex flex-wrap gap-2.5">
      {phone && <a className="site-btn text-xs" style={{ padding: '0.6rem 1.1rem' }} href={`tel:${String(contact).replace(/\s/g, '')}`}><Phone size={15} /> {contact}</a>}
      {wa && <a className="site-btn text-xs" style={{ padding: '0.6rem 1.1rem' }} href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={15} /> WhatsApp</a>}
      <a className="site-btn text-xs" style={{ padding: '0.6rem 1.1rem' }} href={mapsUrl} target="_blank" rel="noopener noreferrer"><MapPin size={15} /> Directions</a>
      <button type="button" className="site-btn text-xs" style={{ padding: '0.6rem 1.1rem' }} onClick={share}><Share2 size={15} /> {copied ? 'Link copied' : 'Share'}</button>
    </div>
  );
}
