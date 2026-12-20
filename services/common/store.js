// Data layer. Uses PostgreSQL when DATABASE_URL is set, otherwise a simple JSON file (data/db.json).
// Every function is async and returns the same row shapes in both modes.
const { addMonths, active, payment } = require('./billing');
const fs = require('fs');
const path = require('path');

const DIR = process.env.DATA_DIR || path.join(__dirname, '..', '..', 'data');
const iso = (v) => (v instanceof Date ? v.toISOString() : v);
const PKT = 5 * 3600 * 1000; // Pakistan time = UTC+5
const dayStart = () => Math.floor((Date.now() + PKT) / 86400000) * 86400000 - PKT;

// ============================== PostgreSQL ==============================
function postgres() {
  const { Pool } = require('pg');
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
    max: 5,
  });
  pool.on('error', (e) => console.error('pg pool error:', e.message));
  const q = (sql, p) => pool.query(sql, p).then((r) => r.rows);
  const fix = (r) => r && { ...r, created_at: iso(r.created_at), uploaded_at: iso(r.uploaded_at) };

  async function tx(fn) {
    const c = await pool.connect();
    try { await c.query('BEGIN'); const out = await fn(c); await c.query('COMMIT'); return out; }
    catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; }
    finally { c.release(); }
  }

  return {
    mode: 'postgresql',
    async init() {
      for (let i = 0; i < 20; i++) {
        try {
          await pool.query(`CREATE TABLE IF NOT EXISTS admins (id SERIAL PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL DEFAULT 'Admin User', password_hash TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
          await pool.query(`CREATE TABLE IF NOT EXISTS restaurants (id TEXT PRIMARY KEY, name TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '', subscription_active BOOLEAN NOT NULL DEFAULT true, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
          // Public-directory columns. Idempotent: existing restaurants get the defaults automatically.
          await pool.query(`ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'restaurant'`);
          await pool.query(`ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS area TEXT NOT NULL DEFAULT ''`);
          await pool.query(`ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS address TEXT NOT NULL DEFAULT ''`);
          await pool.query(`ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT ''`);
          await pool.query(`ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS hours TEXT NOT NULL DEFAULT ''`);
          await pool.query(`ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS listed BOOLEAN NOT NULL DEFAULT true`);
          await pool.query(`ALTER TABLE admins ADD COLUMN IF NOT EXISTS restaurant_id TEXT`);
          await pool.query(`ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS offer TEXT NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS trial_until TIMESTAMPTZ, ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ`);
          await pool.query("ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS items JSONB NOT NULL DEFAULT '[]'");
          await pool.query(`CREATE TABLE IF NOT EXISTS shop_orders (
            id TEXT PRIMARY KEY, restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
            details JSONB NOT NULL, status TEXT NOT NULL DEFAULT 'New', created_at TIMESTAMPTZ DEFAULT now())`);
          await pool.query('CREATE INDEX IF NOT EXISTS shop_orders_recent ON shop_orders(restaurant_id,created_at DESC)');
          await pool.query(`CREATE TABLE IF NOT EXISTS payments (restaurant_id TEXT NOT NULL, reference TEXT PRIMARY KEY, details JSONB NOT NULL)`);
          await pool.query('CREATE SEQUENCE IF NOT EXISTS restaurant_seq START 1');
          await pool.query(`CREATE TABLE IF NOT EXISTS menus (id SERIAL PRIMARY KEY, restaurant_id TEXT NOT NULL, s3_key TEXT NOT NULL, original_name TEXT NOT NULL DEFAULT '', content_type TEXT NOT NULL DEFAULT 'image/jpeg', is_active BOOLEAN NOT NULL DEFAULT true, uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
          await pool.query('CREATE INDEX IF NOT EXISTS menus_restaurant_idx ON menus (restaurant_id, is_active)');
          await pool.query(`CREATE TABLE IF NOT EXISTS activity (id SERIAL PRIMARY KEY, event_id TEXT UNIQUE, type TEXT NOT NULL DEFAULT 'info', action TEXT NOT NULL, restaurant_id TEXT, restaurant_name TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
          console.log('PostgreSQL connected, tables ready.');
          return;
        } catch (e) {
          console.log('Waiting for PostgreSQL...', e.message);
          await new Promise((r) => setTimeout(r, 3000));
        }
      }
      throw new Error('PostgreSQL not reachable. Check DATABASE_URL.');
    },
    // admins
    findAdminByEmail: async (email) => (await q('SELECT * FROM admins WHERE email = $1', [email]))[0],
    findAdminById: async (id) => (await q('SELECT * FROM admins WHERE id = $1', [id]))[0],
    setAdminPassword: (id, hash) => q('UPDATE admins SET password_hash = $1 WHERE id = $2', [hash, id]),
    async ensureAdmin(email, hash) {
      if (!(await q('SELECT 1 FROM admins WHERE email = $1', [email])).length) {
        await q('INSERT INTO admins (email, password_hash) VALUES ($1, $2)', [email, hash]);
        return true;
      }
      return false;
    },
    register: d => tx(async c => {
      const end = addMonths(new Date().toISOString(), 2);
      const { rows: [r] } = await c.query(`INSERT INTO restaurants(id,name,category,contact,trial_until,expires_at)
        VALUES ('REST'||to_char(nextval('restaurant_seq'),'FM999999999999999000'),$1,$2,$3,$4,$4) RETURNING *`,
        [d.name,d.category,d.contact,end]);
      const { rows: [account] } = await c.query('INSERT INTO admins(email,name,password_hash,restaurant_id) VALUES ($1,$2,$3,$4) RETURNING *',
        [d.email,d.name,d.hash,r.id]);
      return account;
    }),
    recordPayment: (id, details) => tx(async c => {
      const {rows:[r]} = await c.query('SELECT * FROM restaurants WHERE id=$1 FOR UPDATE',[id]);
      if (!r) return null;
      const entry = payment(r,details);
      await c.query('INSERT INTO payments VALUES ($1,$2,$3)',[id,entry.reference,entry]);
      await c.query('UPDATE restaurants SET expires_at=$2,subscription_active=true WHERE id=$1',[id,entry.endsAt]);
      return entry;
    }),
    saveItems: async (id,items,previous) => (await q(
      'UPDATE restaurants SET items=$2 WHERE id=$1 AND items=$3 RETURNING id',
      [id,JSON.stringify(items),JSON.stringify(previous)]))[0],
    placeOrder: (id,build) => tx(async c=>{
      const {rows:[shop]}=await c.query('SELECT * FROM restaurants WHERE id=$1 FOR UPDATE',[id]);
      const order=build(shop);
      await c.query('INSERT INTO shop_orders(id,restaurant_id,details) VALUES ($1,$2,$3)',[order.id,id,order]);
      return order;
    }),
    orders: async id => (await q('SELECT details,status FROM shop_orders WHERE restaurant_id=$1 ORDER BY created_at DESC LIMIT 100',[id]))
      .map(o=>({...o.details,status:o.status})),
    setOrder: async (id,oid,status,previous) => (await q(
      'UPDATE shop_orders SET status=$3 WHERE restaurant_id=$1 AND id=$2 AND status=$4 RETURNING id',[id,oid,status,previous]))[0],
    payments: async id => (await q("SELECT details FROM payments WHERE restaurant_id=$1 ORDER BY details->>'paidAt' DESC",[id])).map(x=>x.details),
    deleteMenu: async (id,mid) => (await q('DELETE FROM menus WHERE restaurant_id=$1 AND id=$2 RETURNING *',[id,mid]))[0],
    // restaurants
    listRestaurants: async () => (await q('SELECT r.*, EXISTS(SELECT 1 FROM admins a WHERE a.restaurant_id=r.id) AS has_owner FROM restaurants r ORDER BY r.id')).map(fix),
    createRestaurant: async (d) => fix((await q(
      `INSERT INTO restaurants (id, name, contact, subscription_active, category, area, address, description, hours, listed, offer, trial_until, expires_at)
       VALUES ('REST' || to_char(nextval('restaurant_seq'),'FM999999999999999000'), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $11) RETURNING *`,
      [d.name, d.contact, d.subscriptionActive, d.category, d.area, d.address, d.description, d.hours, d.listed, d.offer, addMonths(new Date().toISOString(),2)]))[0]),
    getRestaurant: async (id) => fix((await q('SELECT * FROM restaurants WHERE id = $1', [id]))[0]),
    updateRestaurant: async (d) => fix((await q(
      `UPDATE restaurants SET name = $1, contact = $2, category = $3, area = $4, address = $5, description = $6, hours = $7, listed = $8, offer = $10 WHERE id = $9 RETURNING *`,
      [d.name, d.contact, d.category, d.area, d.address, d.description, d.hours, d.listed, d.id, d.offer]))[0]),
    setSubscription: async (id, active) => fix((await q('UPDATE restaurants SET subscription_active = $1 WHERE id = $2 RETURNING *', [active, id]))[0]),
    deleteRestaurant: async (id) => fix((await q('DELETE FROM restaurants WHERE id = $1 RETURNING *', [id]))[0]),
    // public directory (subscription active AND listed only)
    listPublicRestaurants: async () => (await q('SELECT * FROM restaurants WHERE subscription_active AND listed AND (expires_at IS NULL OR expires_at > now()) ORDER BY id')).map(fix),
    getPublicRestaurant: async (id) => fix((await q('SELECT * FROM restaurants WHERE id = $1 AND subscription_active AND listed AND (expires_at IS NULL OR expires_at > now())', [id]))[0]),
    // menus
    async menuSummary() {
      const active = await q('SELECT DISTINCT restaurant_id FROM menus WHERE is_active');
      const today = await q('SELECT count(*)::int AS n FROM menus WHERE uploaded_at >= $1', [new Date(dayStart())]);
      return { activeRestaurantIds: active.map((r) => r.restaurant_id), updatesToday: today[0].n };
    },
    listMenus: async (rid) => (await q('SELECT * FROM menus WHERE restaurant_id = $1 ORDER BY uploaded_at DESC, id DESC', [rid])).map(fix),
    listActiveMenus: async () => (await q('SELECT id, restaurant_id, uploaded_at FROM menus WHERE is_active')).map(fix),
    addMenu: (rid, key, name, type) => tx(async (c) => {
      await c.query('SELECT id FROM restaurants WHERE id=$1 FOR UPDATE',[rid]);
      await c.query('UPDATE menus SET is_active = false WHERE restaurant_id = $1 AND is_active', [rid]);
      return fix((await c.query('INSERT INTO menus (restaurant_id, s3_key, original_name, content_type, is_active) VALUES ($1,$2,$3,$4,true) RETURNING *', [rid, key, name, type])).rows[0]);
    }),
    restoreMenu: (rid, menuId) => tx(async (c) => {
      const f = await c.query('SELECT id FROM menus WHERE id = $1 AND restaurant_id = $2', [menuId, rid]);
      if (!f.rows[0]) return false;
      await c.query('SELECT id FROM restaurants WHERE id=$1 FOR UPDATE',[rid]);
      await c.query('UPDATE menus SET is_active = false WHERE restaurant_id = $1 AND is_active', [rid]);
      await c.query('SELECT id FROM restaurants WHERE id=$1 FOR UPDATE',[rid]);
      await c.query('UPDATE menus SET is_active = true, uploaded_at = now() WHERE id = $1', [menuId]);
      return true;
    }),
    activeMenu: async (rid) => fix((await q('SELECT * FROM menus WHERE restaurant_id = $1 AND is_active ORDER BY uploaded_at DESC, id DESC LIMIT 1', [rid]))[0]),
    getMenu: async (id) => fix((await q('SELECT * FROM menus WHERE id = $1', [id]))[0]),
    deleteMenusOf: async (rid) => (await q('DELETE FROM menus WHERE restaurant_id = $1 RETURNING *', [rid])).map(fix),
    // activity
    addActivity: (ev) => q('INSERT INTO activity (event_id, type, action, restaurant_id, restaurant_name) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (event_id) DO NOTHING',
      [ev.id, ev.type || 'info', ev.action, ev.restaurantId || null, ev.restaurantName || null]),
    listActivity: async () => (await q('SELECT * FROM activity ORDER BY created_at DESC, id DESC LIMIT 10')).map(fix),
  };
}

// ============================== JSON file ==============================
function jsonFile() {
  const FILE = path.join(DIR, 'db.json');
  const empty = () => ({ orders: [], payments: [], admins: [], restaurants: [], menus: [], activity: [], seq: { admins: 0, restaurants: 0, menus: 0, activity: 0 } });
  let db = empty();
  try {
    fs.mkdirSync(DIR, { recursive: true });
    if (fs.existsSync(FILE)) db = { ...empty(), ...JSON.parse(fs.readFileSync(FILE, 'utf8')) };
  } catch (e) { console.error('Could not read data/db.json, starting empty:', e.message); }
  const save = () => { const t = FILE + '.tmp'; fs.writeFileSync(t, JSON.stringify(db, null, 2)); fs.renameSync(t, FILE); };
  const next = (t) => (db.seq[t] = (db.seq[t] || 0) + 1);
  const byNewest = (a, b) => b.uploaded_at.localeCompare(a.uploaded_at) || b.id - a.id;

  return {
    mode: 'json file',
    async saveItems(id,items,previous) {
      const shop=db.restaurants.find(r=>r.id===id);
      if(!shop || JSON.stringify(shop.items||[])!==JSON.stringify(previous)) return;
      shop.items=items;
      save();
      return shop;
    },
    async placeOrder(id,build) {
      const order=build(db.restaurants.find(r=>r.id===id));
      db.orders.unshift({restaurantId:id,...order});
      save();
      return order;
    },
    orders: async id=>db.orders.filter(o=>o.restaurantId===id).slice(0,100),
    async setOrder(id,oid,status,previous) {
      const order=db.orders.find(o=>o.restaurantId===id && o.id===oid && o.status===previous);
      if(!order) return;
      order.status=status;
      save();
      return order;
    },
    async init() { console.log('Using JSON file database:', FILE); },
    findAdminByEmail: async (email) => db.admins.find((a) => a.email === email),
    findAdminById: async (id) => db.admins.find((a) => a.id === id),
    async setAdminPassword(id, hash) { db.admins.find((a) => a.id === id).password_hash = hash; save(); },
    async ensureAdmin(email, hash) {
      if (db.admins.find((a) => a.email === email)) return false;
      db.admins.push({ id: next('admins'), email, name: 'Admin User', password_hash: hash, created_at: new Date().toISOString() });
      save(); return true;
    },
    listRestaurants: async () => {
      const owners=new Set(db.admins.map(a=>a.restaurant_id));
      return db.restaurants.map(r=>({...r,has_owner:owners.has(r.id)})).sort((a,b)=>a.id.localeCompare(b.id));
    },
    async register(d) {
      if (db.admins.some(a=>a.email===d.email)) throw Object.assign(new Error('Duplicate email'),{code:'23505'});
      const end = addMonths(new Date().toISOString(),2);
      const id = 'REST' + String(next('restaurants')).padStart(3,'0');
      const account = { id:next('admins'),email:d.email,name:d.name,password_hash:d.hash,restaurant_id:id,created_at:new Date().toISOString() };
      db.admins.push(account);
      db.restaurants.push({id,name:d.name,contact:d.contact,category:d.category,listed:true,subscription_active:true,trial_until:end,expires_at:end,created_at:account.created_at});
      save(); return account;
    },
    async recordPayment(id, details) {
      const r = db.restaurants.find(x=>x.id===id);
      if (!r) return null;
      if (db.payments.some(x=>x.reference===details.reference)) throw Object.assign(new Error('Duplicate reference'),{code:'23505'});
      const entry = payment(r,details);
      db.payments.push({restaurantId:id,...entry});
      r.expires_at = entry.endsAt;
      r.subscription_active = true;
      save(); return entry;
    },
    payments: async id => db.payments.filter(x=>x.restaurantId===id).reverse(),
    async deleteMenu(id,mid) {
      const i=db.menus.findIndex(m=>m.restaurant_id===id && m.id===mid);
      if (i<0) return null;
      const [row]=db.menus.splice(i,1);
      save(); return row;
    },
    async createRestaurant(d) {
      const end=addMonths(new Date().toISOString(),2);
      const r = { id: 'REST' + String(next('restaurants')).padStart(3, '0'), name: d.name, contact: d.contact, subscription_active: d.subscriptionActive, trial_until:end, expires_at:end, category: d.category, area: d.area, address: d.address, description: d.description, hours: d.hours, offer:d.offer, listed: d.listed, created_at: new Date().toISOString() };
      db.restaurants.push(r); save(); return r;
    },
    getRestaurant: async (id) => db.restaurants.find((x) => x.id === id),
    async updateRestaurant(d) {
      const r = db.restaurants.find((x) => x.id === d.id);
      if (!r) return undefined;
      Object.assign(r, { name: d.name, contact: d.contact, category: d.category, area: d.area, address: d.address, description: d.description, hours: d.hours, offer:d.offer, listed: d.listed });
      save(); return r;
    },
    async setSubscription(id, active) { const r = db.restaurants.find((x) => x.id === id); if (!r) return undefined; r.subscription_active = active; save(); return r; },
    async deleteRestaurant(id) { const i = db.restaurants.findIndex((x) => x.id === id); if (i < 0) return undefined; const [r] = db.restaurants.splice(i, 1); db.orders=db.orders.filter(o=>o.restaurantId!==id); save(); return r; },
    // public directory (subscription active AND listed only; existing records with no `listed` count as listed)
    listPublicRestaurants: async () => db.restaurants.filter((r) => active(r) && r.listed !== false).sort((a, b) => a.id.localeCompare(b.id)),
    getPublicRestaurant: async (id) => db.restaurants.find((r) => r.id === id && active(r) && r.listed !== false),
    async menuSummary() {
      return {
        activeRestaurantIds: [...new Set(db.menus.filter((m) => m.is_active).map((m) => m.restaurant_id))],
        updatesToday: db.menus.filter((m) => new Date(m.uploaded_at).getTime() >= dayStart()).length,
      };
    },
    listMenus: async (rid) => db.menus.filter((m) => m.restaurant_id === rid).sort(byNewest),
    listActiveMenus: async () => db.menus.filter((m) => m.is_active).map((m) => ({ id: m.id, restaurant_id: m.restaurant_id, uploaded_at: m.uploaded_at })),
    async addMenu(rid, key, name, type) {
      db.menus.forEach((m) => { if (m.restaurant_id === rid) m.is_active = false; });
      const m = { id: next('menus'), restaurant_id: rid, s3_key: key, original_name: name, content_type: type, is_active: true, uploaded_at: new Date().toISOString() };
      db.menus.push(m); save(); return m;
    },
    async restoreMenu(rid, menuId) {
      const t = db.menus.find((m) => m.id === menuId && m.restaurant_id === rid);
      if (!t) return false;
      db.menus.forEach((m) => { if (m.restaurant_id === rid) m.is_active = false; });
      t.is_active = true; t.uploaded_at = new Date().toISOString(); save(); return true;
    },
    activeMenu: async (rid) => db.menus.filter((m) => m.restaurant_id === rid && m.is_active).sort(byNewest)[0],
    getMenu: async (id) => db.menus.find((m) => m.id === id),
    async deleteMenusOf(rid) { const gone = db.menus.filter((m) => m.restaurant_id === rid); db.menus = db.menus.filter((m) => m.restaurant_id !== rid); save(); return gone; },
    async addActivity(ev) {
      if (db.activity.some((a) => a.event_id === ev.id)) return;
      db.activity.push({ id: next('activity'), event_id: ev.id, type: ev.type || 'info', action: ev.action, restaurant_id: ev.restaurantId || null, restaurant_name: ev.restaurantName || null, created_at: new Date().toISOString() });
      if (db.activity.length > 200) db.activity.splice(0, db.activity.length - 200);
      save();
    },
    listActivity: async () => [...db.activity].sort((a, b) => b.id - a.id).slice(0, 10),
  };
}

const store = process.env.DATABASE_URL ? postgres() : jsonFile();
store.DIR = DIR;
let ready;
store.ready = () => (ready = ready || store.init());
module.exports = store;
