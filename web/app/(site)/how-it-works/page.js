import Link from 'next/link';
import SiteHeader from '@/components/site/SiteHeader';
import SiteFooter from '@/components/site/SiteFooter';

export const metadata = {
  title: 'How it works · KotliMenu',
  description: 'How KotliMenu works — for diners browsing menus across Kotli, and for restaurant and cafe owners who want their menu online and always current.',
  alternates: { canonical: '/how-it-works' },
  openGraph: {
    title: 'How it works · KotliMenu',
    description: 'How KotliMenu works for diners and for restaurant and cafe owners in Kotli.',
    type: 'website',
  },
};

const DINER_STEPS = [
  ['01', 'Find a place', 'Browse every restaurant and cafe in Kotli, or search by name, area or dish.'],
  ['02', 'Open the menu', 'Each place shows its current menu as a clear, zoomable image — right on your phone.'],
  ['03', 'Go or call', 'Decide what you want, then head over or call ahead. No app to install.'],
];

const OWNER_STEPS = [
  ['01', 'Get listed', 'Reach the KotliMenu team and your restaurant or cafe is added to the directory.'],
  ['02', 'Upload your menu', 'Add a photo of your menu from a simple admin panel — change it whenever you like.'],
  ['03', 'Stay current', 'The moment you update it, the new menu shows here and on your in-store display screens.'],
];

const FAQS = [
  ['Is it free for diners?', 'Yes. Browsing restaurants, cafes and their menus on KotliMenu is completely free, with nothing to download.'],
  ['How often are menus updated?', 'Owners update their own menus, so changes appear as soon as they upload them — often the same day prices or dishes change.'],
  ['I own a restaurant or cafe. How do I join?', 'Get in touch with the KotliMenu team to be listed. You’ll get an admin panel to upload and manage your menu yourself.'],
  ['Do you take orders or payments?', 'Not today. KotliMenu is a live menu directory — it helps people discover your place and see what you serve.'],
];

function Steps({ steps }) {
  return (
    <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-3">
      {steps.map(([n, t, d]) => (
        <div key={n} className="rcard">
          <span className="site-kicker text-sm" style={{ color: 'var(--mus)' }}>{n}</span>
          <h3 className="site-h text-2xl">{t}</h3>
          <p className="site-p text-sm">{d}</p>
        </div>
      ))}
    </div>
  );
}

export default function HowItWorksPage() {
  const whatsapp = process.env.NEXT_PUBLIC_WHATSAPP;
  const waHref = whatsapp
    ? `https://wa.me/${whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent('Hello KotliMenu, I’d like to get listed')}`
    : null;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        {/* Intro */}
        <header className="max-w-2xl">
          <p className="site-eyebrow">How it works</p>
          <h1 className="site-h mt-2 text-4xl sm:text-5xl">Every menu in Kotli, always up to date.</h1>
          <p className="site-p mt-4 text-lg">KotliMenu is a live directory of the town’s restaurants and cafes. Owners keep their own menus current, so what you see here is what’s on the table today.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link className="site-btn site-btn-filled" href="/explore">Browse menus</Link>
            <Link className="site-btn" href="/restaurants">See restaurants</Link>
          </div>
        </header>

        {/* For diners */}
        <section className="mt-16 sm:mt-24">
          <p className="site-eyebrow">For diners</p>
          <h2 className="site-h mt-2 text-3xl sm:text-4xl">Find and read any menu in seconds.</h2>
          <Steps steps={DINER_STEPS} />
        </section>

        {/* For owners */}
        <section className="mt-16 sm:mt-24">
          <p className="site-eyebrow">For owners</p>
          <h2 className="site-h mt-2 text-3xl sm:text-4xl">Put your menu online, keep it current.</h2>
          <Steps steps={OWNER_STEPS} />
        </section>

        {/* FAQ */}
        <section className="mt-16 sm:mt-24">
          <p className="site-eyebrow">Good to know</p>
          <h2 className="site-h mt-2 text-3xl sm:text-4xl">Common questions.</h2>
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {FAQS.map(([q, a]) => (
              <div key={q} className="rcard">
                <h3 className="site-h text-xl">{q}</h3>
                <p className="site-p text-sm">{a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Owner CTA */}
        <section className="mt-16 sm:mt-24">
          <div className="rcard items-start gap-4 p-8 sm:p-12" style={{ background: 'rgba(227,178,60,0.06)', borderColor: 'rgba(227,178,60,0.3)' }}>
            <p className="site-eyebrow">For owners</p>
            <h2 className="site-h text-3xl sm:text-4xl">Own a restaurant or cafe in Kotli?</h2>
            <p className="site-p max-w-2xl">Get listed and keep your menu current in seconds. Reach everyone browsing Kotli’s food places.</p>
            {waHref ? (
              <a className="site-btn site-btn-filled mt-1" href={waHref} target="_blank" rel="noopener noreferrer">Get listed on WhatsApp</a>
            ) : (
              <p className="site-p mt-1 text-sm">Contact the KotliMenu team to get your place listed.</p>
            )}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
