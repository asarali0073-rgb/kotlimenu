import { DeleteMenu } from '@/components/Billing';
import { svc } from '@/lib/api';
import { fmtDate } from '@/lib/format';
import MenuUploader from '@/components/MenuUploader';
import RestoreButton from '@/components/RestoreButton';
import ServiceDown from '@/components/ServiceDown';

// Current menu + uploader + update history for one restaurant (data comes from menu-service)
export default async function MenuPanel({ restaurantId }) {
  const res = await svc('menus', `/api/restaurants/${encodeURIComponent(restaurantId)}/menu`);
  if (!res.ok) return <ServiceDown name="menu service" />;
  const menus = res.data;
  const current = menus.find((m) => m.isActive);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="card p-5">
        <h2 className="mb-3 text-lg font-semibold">Current menu</h2>
        {current ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/media/${current.id}`} alt="Current menu" className="max-h-80 w-full rounded-lg bg-black object-contain" />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-neutral-400">Last updated: {fmtDate(current.uploadedAt)}</span>
              <span className="badge-green">Active</span>
            </div>
          </>
        ) : (
          <p className="rounded-lg border border-dashed border-ink-600 p-6 text-sm text-neutral-400">No menu uploaded yet. Upload an image on the right and it will appear on the display screen.</p>
        )}
      </section>
      <section className="card p-5">
        <h2 className="mb-3 text-lg font-semibold">{current ? 'Replace menu' : 'Upload menu'}</h2>
        <MenuUploader restaurantId={restaurantId} hasMenu={!!current} />
      </section>
      <section className="card p-5 lg:col-span-2">
        <h2 className="mb-3 text-lg font-semibold">Update history</h2>
        {menus.length === 0 ? <p className="text-sm text-neutral-400">Nothing yet.</p> : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {menus.map((m) => (
              <li key={m.id} className="history-card card flex items-center gap-4 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/media/${m.id}`} alt="" className="h-14 w-20 rounded-md bg-black object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm text-neutral-200">{m.originalName || `Menu #${m.id}`}</div>
                  <div className="text-xs text-neutral-400">{fmtDate(m.uploadedAt)}</div>
                </div>
                {m.isActive ? <span className="badge-green">Live</span> : <RestoreButton restaurantId={restaurantId} menuId={m.id} />}
                <DeleteMenu rid={restaurantId} mid={m.id}/>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
