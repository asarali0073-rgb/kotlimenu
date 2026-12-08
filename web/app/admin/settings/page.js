import PageHeader from '@/components/PageHeader';
import PasswordForm from '@/components/PasswordForm';
import { getSession } from '@/lib/auth';
export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const s = await getSession();
  return (
    <>
      <PageHeader title="Settings" subtitle="Manage your account." />
      <div className="grid max-w-4xl gap-6 md:grid-cols-2">
        <section className="card p-6">
          <h2 className="mb-4 text-lg font-semibold">Admin profile</h2>
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-ember-600 text-xl font-bold">{(s?.name || 'A')[0]}</div>
            <div><div className="font-medium">{s?.name || 'Admin User'}</div><div className="text-sm text-neutral-400">{s?.email}</div></div>
          </div>
        </section>
        <section className="card p-6">
          <h2 className="mb-4 text-lg font-semibold">Change password</h2>
          <PasswordForm />
        </section>
      </div>
    </>
  );
}
