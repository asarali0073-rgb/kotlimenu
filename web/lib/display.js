import { svc } from '@/lib/api';

// Public data for the display screen, served by menu-service
export async function getDisplayData(id) {
  const r = await svc('menus', `/api/display/${encodeURIComponent(id)}`);
  return r.ok ? r.data : null;
}
