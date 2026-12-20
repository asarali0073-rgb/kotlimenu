import { redirect } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import { getSession } from '@/lib/auth';
import { PageTransition } from '@/components/motion';
export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }) {
  const session = await getSession();
  if (!session) redirect('/super-admin/login');
  if (session.restaurantId) redirect('/owner');
  return (
    <div className="md:flex">
      <Sidebar />
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <PageTransition>{children}</PageTransition>
      </main>
    </div>
  );
}
