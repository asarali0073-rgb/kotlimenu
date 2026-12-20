'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, Store, UtensilsCrossed, Settings, LogOut } from 'lucide-react';
import Brand from '@/components/Brand';
import { motion, useReducedMotion } from 'framer-motion';

const items = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/admin/restaurants', label: 'Restaurants', icon: Store },
  { href: '/admin/menus', label: 'Menus', icon: UtensilsCrossed },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar() {
  const path = usePathname();
  const router = useRouter();
  const reduced = useReducedMotion();
  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/super-admin/login');
    router.refresh();
  }
  return (
    <aside className="flex shrink-0 flex-col border-b border-ink-600 bg-ink-900/90 p-4 md:min-h-screen md:w-60 md:border-b-0 md:border-r">
      <div className="mb-4 md:mb-8"><Brand /></div>
      <nav className="flex gap-1 overflow-x-auto md:flex-col">
        {items.map(({ href, label, icon: Icon, exact }) => {
          const active = exact ? path === href : path.startsWith(href);
          return (
            <Link key={href} href={href}
              className={`relative flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium transition-colors hover:bg-ink-700/80 hover:text-white ${active ? 'text-white' : 'text-neutral-300'}`}>
              {active && <motion.span layoutId="sidebar-active" className="absolute inset-0 rounded-lg bg-gradient-to-r from-ember-600/90 to-ember-500/80 shadow-[0_0_24px_rgba(249,115,22,0.2)]" transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 32 }} />}
              <span className="relative z-10 flex items-center gap-3"><Icon size={18} /> {label}</span>
            </Link>
          );
        })}
        <button onClick={logout} className="flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-ink-700/80 hover:text-white md:mt-2">
          <LogOut size={18} /> Logout
        </button>
      </nav>
    </aside>
  );
}
