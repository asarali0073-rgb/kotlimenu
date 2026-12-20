import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';
import Directory from '@/components/site/Directory';
import { getDirectory } from '@/lib/public';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Restaurants in Kotli · KotliMenu',
  description: 'Browse restaurants, fast food and bakeries in Kotli and read their latest menus online, updated live by the owners.',
  alternates: { canonical: '/restaurants' },
  openGraph: {
    title: 'Restaurants in Kotli · KotliMenu',
    description: 'Browse restaurants, fast food and bakeries in Kotli and read their latest menus.',
    type: 'website',
  },
};

// Everything that serves food but isn't a cafe. Cafes have their own page at /cafes.
const CATEGORIES = ['restaurant', 'fast_food', 'bakery', 'other'];

export default async function RestaurantsPage() {
  const { ok, restaurants } = await getDirectory();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        <p className="site-eyebrow">Restaurants</p>
        <h1 className="site-h mt-2 text-4xl sm:text-5xl">Where Kotli eats.</h1>
        <p className="site-p mt-3 max-w-xl">Every restaurant, fast-food spot and bakery in Kotli, with their latest menus. Search, filter and open any one.</p>
        <div className="mt-8">
          <Directory initial={restaurants} initialError={!ok} categories={CATEGORIES} noun="restaurants" />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
