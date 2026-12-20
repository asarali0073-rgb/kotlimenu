'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';

const CATEGORY_LABELS = { restaurant: 'Restaurants', cafe: 'Cafes', fast_food: 'Fast food', bakery: 'Bakeries', other: 'Other' };
const CATEGORY_SINGULAR = { restaurant: 'Restaurant', cafe: 'Cafe', fast_food: 'Fast food', bakery: 'Bakery', other: 'Other' };
const DEFAULT_CHIP_CATS = ['restaurant', 'cafe', 'fast_food', 'bakery'];

function relativeTime(iso) {
  if (!iso) return null;
  const diff = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diff)) return null;
  const mins = Math.round(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months} month${months === 1 ? '' : 's'} ago`;
  return `${Math.round(months / 12)} year(s) ago`;
}

async function fetchDirectory() {
  const [rRes, mRes] = await Promise.all([
    fetch('/api/public/restaurants', { cache: 'no-store' }),
    fetch('/api/public/menus/active', { cache: 'no-store' }),
  ]);
  if (!rRes.ok) throw new Error('unavailable');
  const restaurants = await rRes.json();
  const menus = mRes.ok ? await mRes.json() : [];
  const byR = new Map(menus.map((m) => [m.restaurantId, m]));
  return restaurants.map((r) => ({ ...r, menu: byR.get(r.id) || null }));
}

function Card({ r }) {
  const updated = relativeTime(r.menu?.uploadedAt);
  return (
    <div className="rcard">
      <span className="site-badge">{CATEGORY_SINGULAR[r.category] || 'Restaurant'}</span>
      <h3 className="site-h text-xl">{r.name}</h3>
      {!!r.items?.length && <ul className="divide-y divide-white/10 text-sm">{r.items.slice(0,3).map(i=><li className="flex justify-between gap-3 py-2" key={i.id}><span className="truncate">{i.name}</span><span className="shrink-0 text-amber-300">Rs {i.price}</span></li>)}</ul>}
      {r.offer && <p className="whitespace-pre-line break-words rounded-xl border border-amber-400/20 bg-amber-400/10 p-3 text-sm text-amber-200">{r.offer}</p>}
      {r.area && <p className="text-sm" style={{ color: 'var(--ink-faint)', fontFamily: 'var(--font-jost)' }}>{r.area}</p>}
      {r.description && <p className="site-p text-sm line-clamp-2">{r.description}</p>}
      <p className="mt-1 text-xs" style={{ color: updated ? 'var(--mus)' : 'var(--ink-faint)', fontFamily: 'var(--font-jost)', letterSpacing: '0.04em' }}>
        {r.items?.length ? r.items.length+' available' : updated ? `Menu updated ${updated}` : 'Menu coming soon'}
      </p>
      <Link href={`/restaurants/${r.id}`} className="site-btn mt-2 self-start text-xs" style={{ padding: '0.6rem 1.1rem' }}>{r.items?.length ? 'Shop now' : r.offer ? 'Menu & offers' : 'View menu'}</Link>
    </div>
  );
}

function Skeletons() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="rcard" style={{ pointerEvents: 'none' }}>
          <div className="skeleton h-5 w-20" />
          <div className="skeleton h-6 w-3/4" />
          <div className="skeleton h-4 w-1/3" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-8 w-28" />
        </div>
      ))}
    </div>
  );
}

export default function Directory({ initial = [], initialError = false, initialType = 'all', categories = null, showChips = true, noun = 'restaurants or cafes' }) {
  const [list, setList] = useState(initial);
  const [error, setError] = useState(initialError);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [sort, setSort] = useState('az');
  const searchRef = useRef(null);

  // Scope the directory to a fixed set of categories (e.g. the /cafes page shows only cafes).
  // `base` is the scoped list; chips, counts and results all derive from it.
  const base = useMemo(
    () => (categories ? list.filter((r) => categories.includes(r.category)) : list),
    [list, categories],
  );
  const chipCats = (categories || DEFAULT_CHIP_CATS).filter((c) => c !== 'other');
  const chips = useMemo(
    () => [{ value: 'all', label: 'All' }, ...chipCats.map((c) => ({ value: c, label: CATEGORY_LABELS[c] }))],
    [chipCats.join(',')],
  );
  const chipsVisible = showChips && chips.length > 2;
  const [type, setType] = useState(chips.some((c) => c.value === initialType) ? initialType : 'all');

  useEffect(() => { const t = setTimeout(() => setDebounced(query), 200); return () => clearTimeout(t); }, [query]);

  // If the server-side pass failed (e.g. services were down at build time for a static page),
  // load the directory on the client so the page self-heals without a manual retry.
  useEffect(() => { if (initialError) load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  async function load() {
    setLoading(true); setError(false);
    try { setList(await fetchDirectory()); }
    catch { setError(true); }
    finally { setLoading(false); }
  }

  const counts = useMemo(() => {
    const c = { all: base.length };
    for (const r of base) c[r.category] = (c[r.category] || 0) + 1;
    return c;
  }, [base]);

  const shown = useMemo(() => {
    const term = debounced.toLowerCase().trim();
    let out = base.filter((r) => (!chipsVisible || type === 'all' || r.category === type));
    if (term) out = out.filter((r) => `${r.name} ${r.area || ''} ${r.description || ''} ${r.offer || ''} ${(r.items||[]).map(i=>i.name).join(' ')}`.toLowerCase().includes(term));
    out = [...out];
    if (sort === 'recent') {
      out.sort((a, b) => (b.menu?.uploadedAt || '').localeCompare(a.menu?.uploadedAt || '') || a.name.localeCompare(b.name));
    } else {
      out.sort((a, b) => a.name.localeCompare(b.name));
    }
    return out;
  }, [base, type, debounced, sort, chipsVisible]);

  return (
    <div>
      <div className="flex flex-col gap-4">
        <div className="relative">
          <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--ink-faint)' }} />
          <input
            id="directory-search" ref={searchRef} className="site-input"
            placeholder="Search by name, area or dish…" value={query}
            onChange={(e) => setQuery(e.target.value)} aria-label="Search restaurants and cafes"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {chipsVisible && chips.map((c) => (
            <button key={c.value} type="button" onClick={() => setType(c.value)}
              className={`chip ${type === c.value ? 'chip-active' : ''}`}
              aria-pressed={type === c.value}>
              {c.label}{counts[c.value] ? ` (${counts[c.value]})` : c.value === 'all' ? ` (${counts.all || 0})` : ''}
            </button>
          ))}
          <label className="ml-auto flex items-center gap-2 text-xs" style={{ color: 'var(--ink-faint)', fontFamily: 'var(--font-jost)' }}>
            Sort
            <select className="site-select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort restaurants">
              <option value="az">A to Z</option>
              <option value="recent">Recently updated</option>
            </select>
          </label>
        </div>
      </div>

      <div className="mt-6">
        {loading ? (
          <Skeletons />
        ) : error ? (
          <div className="rcard items-start" style={{ borderColor: 'rgba(227,178,60,0.4)' }}>
            <p className="site-p">We couldn’t load the directory just now.</p>
            <button type="button" className="site-btn mt-1" onClick={load}>Try again</button>
          </div>
        ) : shown.length === 0 ? (
          <div className="rcard items-start">
            <p className="site-p">
              {base.length === 0 ? `No ${noun} are listed yet. Check back soon.` : 'Nothing matches your search. Try a different name or filter.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((r) => <Card key={r.id} r={r} />)}
          </div>
        )}
      </div>
    </div>
  );
}
