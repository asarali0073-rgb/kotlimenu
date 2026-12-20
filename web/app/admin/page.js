import Link from 'next/link';
import { Store, CheckCircle2, XCircle, RefreshCw } from 'lucide-react';
import { svc } from '@/lib/api';
import { fmtDate } from '@/lib/format';
import {RefreshStatus} from '@/components/Billing';
import PageHeader from '@/components/PageHeader';
import { getSession } from '@/lib/auth';
import CountUp from '@/components/motion/CountUp';
import { FadeUp, StaggerList } from '@/components/motion';
import DashboardOrbLoader from '@/components/three/DashboardOrbLoader';
export const dynamic = 'force-dynamic';

function Stat({ icon: Icon, value, label, tone }) {
  return (
    <div className="card flex flex-col items-center gap-1 p-5 text-center">
      <Icon size={30} className={tone} />
      <div className="text-3xl font-bold"><CountUp value={value} /></div>
      <div className="text-xs text-neutral-400">{label}</div>
    </div>
  );
}

export default async function Dashboard() {
  const session = await getSession();
  const [rest, summary, feed] = await Promise.all([
    svc('restaurants', '/api/restaurants'),
    svc('menus', '/api/menus/summary'),
    svc('notifications', '/api/notifications/activity'),
  ]);
  const list = rest.data || [];
  const total = list.length;
  const registrations = list.filter(r=>r.hasOwner);
  const cafes = registrations.filter(r=>r.category==='cafe').length;
  const restaurants = registrations.filter(r=>r.category==='restaurant').length;
  const other = registrations.length-cafes-restaurants;
  const active = list.filter((r) => r.subscriptionActive).length;
  const activity = feed.data || [];
  const badge = { success: 'badge-green', info: 'badge-blue', warning: 'badge-amber' };
  const label = { success: 'Success', info: 'Info', warning: 'Warning' };

  return (
    <>
      <div className="relative pr-16">
        <PageHeader title="Super admin dashboard" subtitle={`Welcome back, ${session?.name || 'Admin'}. Manage all restaurants and cafes across Kotli.`} />
        <DashboardOrbLoader />
        <RefreshStatus/>
        {list.filter(r=>r.expired).map(r=><a key={r.id} role="alert" href={'/admin/restaurants/'+r.id} className="mb-3 block rounded-xl bg-red-950 p-4 text-red-200">Subscription Ended · {r.name} · Record renewal →</a>)}
      </div>
      {(!rest.ok || !summary.ok || !feed.ok) && (
        <p role="alert" className="mb-4 rounded-lg border border-amber-900 bg-amber-950/40 px-3 py-2 text-sm text-amber-300">
          Some services are not responding: {[!rest.ok && 'restaurant-service', !summary.ok && 'menu-service', !feed.ok && 'notification-service'].filter(Boolean).join(', ')}.
        </p>
      )}
      {rest.ok && <section className="card mb-5 flex flex-wrap items-center gap-x-10 gap-y-4 p-5" aria-label="Owner registrations">
        <div className="mr-auto">
          <h2 className="text-lg font-semibold">Registered businesses</h2>
          <p className="text-sm text-neutral-400">Businesses with an owner account</p>
        </div>
        {[[registrations.length,'Total'],[restaurants,'Restaurants'],[cafes,'Cafes'],...(other?[[other,'Other']]:[])].map(([count,label])=>
          <div key={label}><strong className="block text-2xl text-amber-300">{count}</strong><span className="text-sm text-neutral-300">{label}</span></div>)}
        <Link href="/admin/restaurants" className="btn-ghost">View all businesses →</Link>
      </section>}
      <StaggerList className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <FadeUp staggered><Stat icon={Store} value={total} label="All businesses" tone="text-ember-500" /></FadeUp>
        <FadeUp staggered><Stat icon={CheckCircle2} value={active} label="Active subscriptions" tone="text-green-500" /></FadeUp>
        <FadeUp staggered><Stat icon={XCircle} value={total - active} label="Inactive subscriptions" tone="text-red-500" /></FadeUp>
        <FadeUp staggered><Stat icon={RefreshCw} value={summary.data?.updatesToday ?? 0} label="Menu updates today" tone="text-violet-400" /></FadeUp>
      </StaggerList>
      <section className="card mt-6 overflow-hidden">
        <h2 className="px-4 py-4 text-lg font-semibold">Recent activity</h2>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-y border-ink-600 bg-ink-900/60"><tr><th className="th">Time</th><th className="th">Activity</th><th className="th">Restaurant</th><th className="th">Status</th></tr></thead>
            <tbody className="divide-y divide-ink-600">
              {activity.length === 0 && <tr><td className="td text-neutral-400" colSpan={4}>No activity yet. Add your first restaurant to get started.</td></tr>}
              {activity.map((a) => (
                <tr key={a.id} className="table-row-enter">
                  <td className="td whitespace-nowrap">{fmtDate(a.createdAt)}</td>
                  <td className="td">{a.action}</td>
                  <td className="td">{a.restaurantName || '-'}</td>
                  <td className="td"><span className={badge[a.type] || 'badge-blue'}>{label[a.type] || 'Info'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
