import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';
import Directory from '@/components/site/Directory';
import { getDirectory } from '@/lib/public';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Explore restaurants & cafes in Kotli · KotliMenu',
  description: 'Browse every restaurant and cafe in Kotli and read their latest menus online, updated live by the owners.',
  alternates: { canonical: '/explore' },
  openGraph: { title: 'Explore restaurants & cafes in Kotli · KotliMenu', description: 'Browse every restaurant and cafe in Kotli and read their latest menus.', type: 'website' },
};

export default async function ExplorePage({ searchParams }) {
  const { ok, restaurants } = await getDirectory();
  const initialType = searchParams?.type || 'all';
  return (
    <>
      <SiteHeader />
      <main id="explore" className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        <p className="site-eyebrow">The directory</p>
        <h1 className="site-h mt-2 text-4xl sm:text-5xl">Kotli’s menus, all in one place.</h1>
        <p className="site-p mt-3 max-w-xl">Browse every restaurant and cafe in Kotli and read their latest menus.</p>
        <div className="mt-8">
          <Directory initial={restaurants} initialError={!ok} initialType={initialType} />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
