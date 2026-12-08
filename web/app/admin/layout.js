import { redirect } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import { getSession } from '@/lib/auth';
export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }) {
  const session = await getSession();
  if (!session) redirect('/login');
  return (
    <div className="md:flex">
      <Sidebar />
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
