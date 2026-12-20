import Link from 'next/link';
import { Plus } from 'lucide-react';
import { svc } from '@/lib/api';
import PageHeader from '@/components/PageHeader';
import RestaurantsTable from '@/components/RestaurantsTable';
import ServiceDown from '@/components/ServiceDown';
export const dynamic = 'force-dynamic';

export default async function RestaurantsPage() {
  const [rest, summary] = await Promise.all([svc('restaurants', '/api/restaurants'), svc('menus', '/api/menus/summary')]);
  const withMenu = new Set(summary.data?.activeRestaurantIds || []);
  const rows = (rest.data || []).map((r) => ({ id: r.id, name: r.name, contact: r.contact, category: r.category, listed: r.listed, subscriptionActive: r.subscriptionActive, expired: r.expired, expiresAt: r.expiresAt, hasMenu: withMenu.has(r.id) }));
  return (
    <>
      <PageHeader title="Restaurants" subtitle="Manage all registered restaurants.">
        <Link href="/admin/restaurants/new" className="btn-primary"><Plus size={16} /> Add restaurant</Link>
      </PageHeader>
      {rest.ok ? <RestaurantsTable restaurants={rows} /> : <ServiceDown name="restaurant service" />}
    </>
  );
}
