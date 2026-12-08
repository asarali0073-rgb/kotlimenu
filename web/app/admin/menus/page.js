import Link from 'next/link';
import { svc } from '@/lib/api';
import PageHeader from '@/components/PageHeader';
import RestaurantSelect from '@/components/RestaurantSelect';
import MenuPanel from '@/components/MenuPanel';
import ServiceDown from '@/components/ServiceDown';
export const dynamic = 'force-dynamic';

export default async function MenusPage({ searchParams }) {
  const res = await svc('restaurants', '/api/restaurants');
  if (!res.ok) return <ServiceDown name="restaurant service" />;
  const restaurants = res.data;
  if (restaurants.length === 0) {
    return (
      <>
        <PageHeader title="Menu management" subtitle="Upload or replace menu images." />
        <div className="card p-6 text-sm text-neutral-300">Add a restaurant first, then come back to upload its menu. <Link href="/admin/restaurants/new" className="text-ember-400 underline">Add restaurant</Link></div>
      </>
    );
  }
  const selected = restaurants.find((r) => r.id === searchParams?.r)?.id || restaurants[0].id;
  return (
    <>
      <PageHeader title="Menu management" subtitle="Upload or replace menu images." />
      <RestaurantSelect restaurants={restaurants} selected={selected} />
      <MenuPanel key={selected} restaurantId={selected} />
    </>
  );
}
