import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';
import Directory from '@/components/site/Directory';
import { getDirectory } from '@/lib/public';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Cafes in Kotli · KotliMenu',
  description: 'Browse every cafe in Kotli and read their latest menus online, updated live by the owners.',
  alternates: { canonical: '/cafes' },
  openGraph: {
    title: 'Cafes in Kotli · KotliMenu',
    description: 'Browse every cafe in Kotli and read their latest menus.',
    type: 'website',
  },
};

const CATEGORIES = ['cafe'];

export default async function CafesPage() {
  const { ok, restaurants } = await getDirectory();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        <p className="site-eyebrow">Cafes</p>
        <h1 className="site-h mt-2 text-4xl sm:text-5xl">Kotli’s cafes.</h1>
        <p className="site-p mt-3 max-w-xl">Coffee, tea and a quiet corner — every cafe in Kotli, with their current menus.</p>
        <div className="mt-8">
          <Directory initial={restaurants} initialError={!ok} categories={CATEGORIES} showChips={false} noun="cafes" />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
