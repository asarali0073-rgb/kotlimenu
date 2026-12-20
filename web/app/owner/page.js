import ShopManager from '@/components/ShopManager';
import Link from 'next/link';
import {redirect} from 'next/navigation';
import {getSession} from '@/lib/auth';
import {svc} from '@/lib/api';
import Billing,{SignOut} from '@/components/Billing';
import CopyLink from '@/components/CopyLink';
import MenuPanel from '@/components/MenuPanel';
import RestaurantForm from '@/components/RestaurantForm';
import PasswordForm from '@/components/PasswordForm';
import ServiceDown from '@/components/ServiceDown';

export default async function Owner(){
  const session=await getSession();
  if(!session) redirect('/login');
  if(!session.restaurantId) redirect('/admin');
  const result=await svc('restaurants','/api/restaurants/'+session.restaurantId);
  if(!result.ok) return <main className="p-8"><ServiceDown name="restaurant"/><SignOut/></main>;
  const r=result.data;
  return <main className="mx-auto max-w-6xl px-4 py-8">
    <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div><p className="text-sm font-semibold uppercase tracking-widest text-amber-400">Owner dashboard · {r.id}</p>
      <h1 className="mt-2 text-3xl font-bold">{r.name}</h1><p className="text-neutral-400">{session.email}</p></div>
      <div className="flex gap-3">{r.listed && r.subscriptionActive && <Link href={'/restaurants/'+r.id} className="btn-primary">View public menu</Link>}<SignOut/></div>
    </header>
    <Billing restaurant={r}/>
    <div className="card mb-6 p-5"><h2 className="mb-2 font-semibold">TV display link</h2><CopyLink path={'/display/'+r.id}/></div>
    <ShopManager shop={r}/>
      <MenuPanel restaurantId={r.id}/>
    <div className="mt-8 grid items-start gap-6 md:grid-cols-2">
      <section><h2 className="mb-3 text-xl font-semibold">Business details & offers</h2><RestaurantForm mode="edit" restaurant={r}/></section>
      <section className="card p-5"><h2 className="mb-4 text-xl font-semibold">Change password</h2><PasswordForm/></section>
    </div>
  </main>;
}
