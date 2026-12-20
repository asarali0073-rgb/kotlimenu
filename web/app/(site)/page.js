import Link from 'next/link';
import ScrollStory from '@/components/site/ScrollStory';
import SiteFooter from '@/components/site/SiteFooter';

export const metadata = {
  title: 'KotliMenu · Every restaurant and cafe in Kotli, online',
  description: 'Discover every restaurant and cafe in Kotli and read their menus online — updated live by the owners the moment anything changes.',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'KotliMenu · Every restaurant and cafe in Kotli, online',
    description: 'Discover every restaurant and cafe in Kotli and read their menus online, updated live.',
    type: 'website',
  },
};

export default function LandingPage() {
  const whatsapp = process.env.NEXT_PUBLIC_WHATSAPP;

  return (
    <>
      {/* Hero: the pre-rendered burger film, scrubbed by scroll (with a static fallback). */}
      <ScrollStory whatsapp={whatsapp || ''} />

      {/* ---- How it works ---- */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16 sm:py-24">
        <p className="site-eyebrow">How it works</p>
        <h2 className="site-h mt-2 text-4xl sm:text-5xl">Three simple steps.</h2>
        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-3">
          {[
            ['01', 'Owners upload their menu', 'Restaurants and cafes add their menu image from a simple admin panel.'],
            ['02', 'KotliMenu shows it live', 'The moment they change it, the menu updates here and on their display screens.'],
            ['03', 'You browse and decide', 'Open any place, read the current menu on your phone, and go or call.'],
          ].map(([n, t, d]) => (
            <div key={n} className="rcard">
              <span className="site-kicker text-sm" style={{ color: 'var(--mus)' }}>{n}</span>
              <h3 className="site-h text-2xl">{t}</h3>
              <p className="site-p text-sm">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---- Owner CTA ---- */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:py-24">
        <div className="rcard items-start gap-4 p-8 sm:p-12" style={{ background: 'rgba(227,178,60,0.06)', borderColor: 'rgba(227,178,60,0.3)' }}>
          <p className="site-eyebrow">For owners · First two months free</p>
          <h2 className="site-h text-3xl sm:text-4xl">Own a restaurant or cafe in Kotli?</h2>
          <p className="site-p max-w-2xl">Put your menu online and keep it current in seconds. Reach everyone browsing Kotli’s food places.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link className="site-btn site-btn-filled" href="/register">Register your business</Link>
            <Link className="site-btn" href="/login">Owner sign in</Link>
          </div>
          {whatsapp ? (
            <a className="site-btn-filled site-btn mt-1" href={`https://wa.me/${whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent('Hello KotliMenu')}`} target="_blank" rel="noopener noreferrer">
              Get listed on WhatsApp
            </a>
          ) : (
            <p className="site-p mt-1 text-sm">No card required. Add a menu and offers from your own dashboard.</p>
          )}
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
