import Link from 'next/link';
import Wordmark from './Wordmark';

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link href="/" aria-label="KotliMenu home"><Wordmark /></Link>
          <p className="site-p mt-2 text-sm">Every table in Kotli, one tap away.</p>
        </div>
        <nav className="flex flex-wrap gap-x-7 gap-y-2">
          <Link className="site-nav-link" href="/explore">Explore</Link>
          <Link className="site-nav-link" href="/restaurants">Restaurants</Link>
          <Link className="site-nav-link" href="/cafes">Cafes</Link>
          <Link className="site-nav-link" href="/how-it-works">How it works</Link>
          <Link className="site-nav-link" href="/register">Register business</Link>
          <Link className="site-nav-link" href="/login">Owner sign in</Link>
        </nav>
      </div>
      <p className="mx-auto mt-8 max-w-6xl text-xs" style={{ color: 'var(--ink-faint)' }}>
        Made in Kotli · © {new Date().getFullYear()} KotliMenu
      </p>
    </footer>
  );
}
