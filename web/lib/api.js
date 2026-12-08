import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

// Server-side calls from the web app to the microservices (localhost).
const URLS = {
  restaurants: process.env.RESTAURANT_SERVICE_URL || 'http://localhost:4002',
  menus: process.env.MENU_SERVICE_URL || 'http://localhost:4003',
  notifications: process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:4004',
};

export async function svc(service, path) {
  const token = cookies().get('kotlimenu_session')?.value;
  try {
    const res = await fetch(URLS[service] + path, { cache: 'no-store', headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (res.status === 401) redirect('/login');
    if (!res.ok) return { ok: false, status: res.status, data: null };
    return { ok: true, status: res.status, data: await res.json() };
  } catch (e) {
    if (e?.digest?.startsWith?.('NEXT_REDIRECT')) throw e;
    return { ok: false, status: 503, data: null };   // service unreachable
  }
}
