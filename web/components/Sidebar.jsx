'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, Store, UtensilsCrossed, Settings, LogOut } from 'lucide-react';
import Brand from '@/components/Brand';

const items = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/admin/restaurants', label: 'Restaurants', icon: Store },
  { href: '/admin/menus', label: 'Menus', icon: UtensilsCrossed },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar() {
  const path = usePathname();
  const router = useRouter();
  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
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
              className={`flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${active ? 'bg-gradient-to-r from-ember-600 to-ember-500 text-white' : 'text-neutral-300 hover:bg-ink-700'}`}>
              <Icon size={18} /> {label}
            </Link>
          );
        })}
        <button onClick={logout} className="flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium text-neutral-300 hover:bg-ink-700 md:mt-2">
          <LogOut size={18} /> Logout
        </button>
      </nav>
    </aside>
  );
}
