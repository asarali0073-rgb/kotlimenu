import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, MapPin, Clock } from 'lucide-react';
import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';
import RestaurantActions from '@/components/site/RestaurantActions';
import ShopCart from '@/components/site/ShopCart';
import Order from '@/components/site/Order';
import MenuViewer from '@/components/site/MenuViewer';
import { getPublicRestaurant } from '@/lib/public';

export const dynamic = 'force-dynamic';

const CATEGORY_LABELS = { restaurant: 'Restaurant', cafe: 'Cafe', fast_food: 'Fast food', bakery: 'Bakery', other: 'Other' };
const SCHEMA_TYPE = { cafe: 'CafeOrCoffeeShop', bakery: 'Bakery' };

export async function generateMetadata({ params }) {
  const r = await getPublicRestaurant(params.id);
  if (!r) return { title: 'Not found · KotliMenu' };
  const title = `${r.name} · KotliMenu`;
  const description = r.description || `See the latest menu for ${r.name}${r.area ? ` in ${r.area}, Kotli` : ' in Kotli'}.`;
  return {
    title, description,
    alternates: { canonical: `/restaurants/${r.id}` },
    openGraph: {
      title, description, type: 'website',
      images: r.menu ? [{ url: `/api/media/${r.menu.menuId}` }] : undefined,
    },
  };
}

export default async function RestaurantPage({ params }) {
  const r = await getPublicRestaurant(params.id);
  if (!r) notFound();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': SCHEMA_TYPE[r.category] || 'Restaurant',
    name: r.name,
    address: { '@type': 'PostalAddress', addressLocality: 'Kotli', addressRegion: 'Azad Kashmir', addressCountry: 'PK', streetAddress: r.address || undefined },
    telephone: r.contact || undefined,
    description: r.description || undefined,
    openingHours: r.hours || undefined,
    hasMenu: r.menu ? `/restaurants/${r.id}` : undefined,
  };

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
        <Link href="/explore" className="site-nav-link inline-flex items-center gap-2"><ArrowLeft size={15} /> Back to all</Link>

        <header className="mt-5">
          <span className="site-badge">{CATEGORY_LABELS[r.category] || 'Restaurant'}</span>
          <h1 className="site-h mt-3 text-4xl sm:text-5xl">{r.name}</h1>
          <div className="mt-3 flex flex-col gap-1.5 text-sm" style={{ fontFamily: 'var(--font-jost)', color: 'var(--ink-soft)' }}>
            {(r.area || r.address) && <p className="flex items-center gap-2"><MapPin size={15} style={{ color: 'var(--mus)' }} /> {[r.area, r.address].filter(Boolean).join(' · ')}</p>}
            {r.hours && <p className="flex items-center gap-2"><Clock size={15} style={{ color: 'var(--mus)' }} /> {r.hours}</p>}
          </div>
          {r.description && <p className="site-p mt-4 max-w-2xl">{r.description}</p>}
          <div className="mt-5"><RestaurantActions name={r.name} contact={r.contact} address={r.address} /></div>
        </header>

        <hr className="site-divider my-8" />

        {!!r.items?.length && <ShopCart shop={r}/>}
        <section>
          {(r.menu || !r.items?.length) && <h2 className="site-eyebrow mb-4">The menu</h2>}
          {r.menu ? (
            <MenuViewer menuId={r.menu.menuId} uploadedAt={r.menu.uploadedAt} name={r.name} />
          ) : r.items?.length ? null : (
            <div className="rcard items-start">
              <p className="site-p">{r.name} hasn’t published a menu yet. Please check back soon.</p>
            </div>
          )}
          {(!r.items?.length || r.offer || r.menu) && <Order name={r.name} contact={r.contact} offer={r.offer} separate={!!r.items?.length}/>}
        </section>
      </main>
      <SiteFooter />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
    </>
  );
}
