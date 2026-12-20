// Server-side data for the public site. Merges the two decoupled public endpoints
// (restaurant-service + menu-service) so the services stay independent.
const RESTAURANT = process.env.RESTAURANT_SERVICE_URL || 'http://localhost:4002';
const MENU = process.env.MENU_SERVICE_URL || 'http://localhost:4003';

async function getJSON(url) {
  // During `next build` the microservices aren't running, so skip the fetch entirely:
  // this avoids the noisy ECONNREFUSED logs while static pages prerender. The data still
  // loads at request time (client auto-load) and via ISR (revalidate) once services are up.
  if (process.env.NEXT_PHASE === 'phase-production-build') return null;
  try {
    const res = await fetch(url, { next: { revalidate: 30 } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null; // service unreachable
  }
}

// Returns { ok, restaurants } where each restaurant has a `menu` ({ menuId, uploadedAt } | null).
// ok=false means the restaurant service was unreachable (so the UI can show an error+retry).
export async function getDirectory() {
  const [restaurants, menus] = await Promise.all([
    getJSON(`${RESTAURANT}/api/public/restaurants`),
    getJSON(`${MENU}/api/public/menus/active`),
  ]);
  if (!restaurants) return { ok: false, restaurants: [] };
  const byRestaurant = new Map((menus || []).map((m) => [m.restaurantId, m]));
  return {
    ok: true,
    restaurants: restaurants.map((r) => ({ ...r, menu: byRestaurant.get(r.id) || null })),
  };
}

// One restaurant + its active menu. null when unknown, inactive or unlisted.
export async function getPublicRestaurant(id) {
  const [restaurant, menus] = await Promise.all([
    getJSON(`${RESTAURANT}/api/public/restaurants/${encodeURIComponent(id)}`),
    getJSON(`${MENU}/api/public/menus/active`),
  ]);
  if (!restaurant) return null;
  const menu = (menus || []).find((m) => m.restaurantId === id) || null;
  return { ...restaurant, menu };
}

// For sitemap generation.
export async function getPublicRestaurantIds() {
  const list = await getJSON(`${RESTAURANT}/api/public/restaurants`);
  return (list || []).map((r) => r.id);
}
