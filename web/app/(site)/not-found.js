import Link from 'next/link';
import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-3xl flex-col items-start gap-4 px-4 py-20">
        <p className="site-eyebrow">404</p>
        <h1 className="site-h text-4xl sm:text-5xl">We couldn’t find that page.</h1>
        <p className="site-p">The restaurant may be unlisted, its subscription inactive, or the link may be wrong.</p>
        <Link href="/explore" className="site-btn mt-2">Browse all menus</Link>
      </main>
      <SiteFooter />
    </>
  );
}
