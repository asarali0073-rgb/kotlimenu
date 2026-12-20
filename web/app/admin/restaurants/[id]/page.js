import ShopManager from '@/components/ShopManager';
import Billing from '@/components/Billing';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { svc } from '@/lib/api';
import PageHeader from '@/components/PageHeader';
import RestaurantForm from '@/components/RestaurantForm';
import SubscriptionToggle from '@/components/SubscriptionToggle';
import CopyLink from '@/components/CopyLink';
import MenuPanel from '@/components/MenuPanel';
import ServiceDown from '@/components/ServiceDown';
export const dynamic = 'force-dynamic';

export default async function RestaurantDetails({ params }) {
  const res = await svc('restaurants', `/api/restaurants/${encodeURIComponent(params.id)}`);
  if (res.status === 404) notFound();
  if (!res.ok) return <ServiceDown name="restaurant service" />;
  const r = res.data;
  return (
    <>
      <Link href="/admin/restaurants" className="mb-4 inline-flex items-center gap-2 text-sm text-neutral-400 hover:text-white"><ArrowLeft size={16} /> All restaurants</Link>
      <PageHeader title={r.name} subtitle={`ID ${r.id}  •  ${r.contact || 'No contact number'}`}>
        <span className={r.subscriptionActive ? 'badge-green' : 'badge-red'}>{r.subscriptionActive ? 'Active subscription' : 'Inactive subscription'}</span>
        {!r.expired && <SubscriptionToggle id={r.id} active={r.subscriptionActive} />}
      </PageHeader>
      <Billing restaurant={r} admin/>
      <div className="card mb-6 p-5">
        <h2 className="mb-3 text-lg font-semibold">Display link</h2>
        <CopyLink path={`/display/${r.id}`} />
        <p className="mt-2 text-xs text-neutral-400">Open this link on the restaurant’s TV, tablet or computer.</p>
      </div>
      <ShopManager shop={r}/>
      <MenuPanel restaurantId={r.id} />
      <h2 className="mb-3 mt-8 text-lg font-semibold">Edit details</h2>
      <RestaurantForm mode="edit" restaurant={{ id: r.id, name: r.name, contact: r.contact, category: r.category, area: r.area, address: r.address, description: r.description, hours: r.hours, offer:r.offer, listed: r.listed, subscriptionActive: r.subscriptionActive }} />
    </>
  );
}
