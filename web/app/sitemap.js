import { getPublicRestaurantIds } from '@/lib/public';

export const revalidate = 300;

// Static pages + every public restaurant. Set SITE_URL in production for absolute URLs.
export default async function sitemap() {
  const base = process.env.SITE_URL || 'http://localhost:3000';
  const now = new Date();
  const ids = await getPublicRestaurantIds();
  return [
    { url: `${base}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/explore`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/restaurants`, lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: `${base}/cafes`, lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: `${base}/how-it-works`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    ...ids.map((id) => ({ url: `${base}/restaurants/${id}`, lastModified: now, changeFrequency: 'daily', priority: 0.7 })),
  ];
}
