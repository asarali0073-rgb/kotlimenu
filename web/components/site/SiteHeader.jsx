'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import Wordmark from './Wordmark';

// Shared public nav. The landing page (/) uses the scroll-story's own fixed nav instead;
// every other public page (/explore, /restaurants, /cafes, /how-it-works, detail pages) uses this.
export const NAV_LINKS = [
  { href: '/restaurants', label: 'Restaurants' },
  { href: '/cafes', label: 'Cafes' },
  { href: '/how-it-works', label: 'How it works' },
];

export default function SiteHeader() {
  const pathname = usePathname() || '/';
  const [open, setOpen] = useState(false);
  const isActive = (href) => pathname === href || pathname.startsWith(`${href}/`);
  const close = () => setOpen(false);

  return (
    <header className="site-header">
      <Link href="/" aria-label="KotliMenu home" onClick={close}><Wordmark /></Link>

      <nav className="ml-auto hidden items-center gap-7 md:flex">
        {NAV_LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={`site-nav-link ${isActive(l.href) ? 'is-active' : ''}`}>
            {l.label}
          </Link>
        ))}
      </nav>
      <Link className="site-btn ml-6 hidden md:inline-flex" href="/explore">Browse menus</Link>

      <button
        type="button" className="site-burger ml-auto md:hidden"
        aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <X size={22} /> : <Menu size={22} />}
      </button>

      {open && (
        <div className="site-mobile-menu md:hidden">
          {NAV_LINKS.map((l) => (
            <Link key={l.href} href={l.href} onClick={close}
              className={`site-nav-link ${isActive(l.href) ? 'is-active' : ''}`}>
              {l.label}
            </Link>
          ))}
          <Link className="site-btn mt-1 self-start" href="/explore" onClick={close}>Browse menus</Link>
        </div>
      )}
    </header>
  );
}
