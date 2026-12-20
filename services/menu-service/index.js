const crypto = require('crypto');
const multer = require('multer');
const store = require('../common/store');
const { publish, subscribe } = require('../common/events');
const { createApp, listen } = require('../common/server');
const { requireAdmin, internalHeaders } = require('../common/auth');
const s3 = require('./storage');

const NAME = 'menu-service';
const app = createApp(NAME);
const RESTAURANT_URL = process.env.RESTAURANT_SERVICE_URL || 'http://localhost:4002';
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1 } });

const mapMenu = (m) => ({ id: m.id, restaurantId: m.restaurant_id, originalName: m.original_name, contentType: m.content_type, isActive: m.is_active, uploadedAt: m.uploaded_at });
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Service-to-service call to restaurant-service. Returns null when the restaurant does not exist.
async function getRestaurant(id) {
  const r = await fetch(`${RESTAURANT_URL}/internal/restaurants/${encodeURIComponent(id)}`, { headers: internalHeaders() });
  if (r.status === 404) return null;
  if (!r.ok) throw Object.assign(new Error('restaurant-service unavailable'), { status: 503 });
  return r.json();
}

// Dashboard numbers
app.get('/api/menus/summary', requireAdmin, wrap(async (_req, res) => {
  res.json(await store.menuSummary());
}));

// Public, read-only: which restaurants have an active menu and when it was last updated.
app.get('/api/public/menus/active', wrap(async (_req, res) => {
  const rows = await store.listActiveMenus();
  res.set('Cache-Control', 'public, max-age=30');
  res.json(rows.map((m) => ({ restaurantId: m.restaurant_id, menuId: m.id, uploadedAt: m.uploaded_at })));
}));

// Menu history
app.get('/api/restaurants/:id/menu', requireAdmin, wrap(async (req, res) => {
  res.json((await store.listMenus(req.params.id)).map(mapMenu));
}));

// Upload / replace menu: image -> local disk, record -> database, event -> displays
app.post('/api/restaurants/:id/menu', requireAdmin, upload.single('file'), wrap(async (req, res) => {
  const restaurant = await getRestaurant(req.params.id);
  if (!restaurant) return res.status(404).json({ error: 'Restaurant not found.' });
  const file = req.file;
  if (!file) return res.status(400).json({ error: 'Choose an image to upload.' });
  const ext = TYPES[file.mimetype];
  if (!ext) return res.status(400).json({ error: 'Only JPG, PNG or WEBP images are allowed.' });

  const key = `menus/${restaurant.id}/${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  try {
    await s3.putObject(key, file.buffer, file.mimetype);
  } catch (e) {
    console.error('Saving image failed:', e.message);
    return res.status(500).json({ error: 'Could not save the image on disk.' });
  }
  const menu = await store.addMenu(restaurant.id, key, file.originalname || '', file.mimetype);
  await publish({ kind: 'menu.updated', type: 'success', action: 'Menu updated', restaurantId: restaurant.id, restaurantName: restaurant.name, menuId: menu.id });
  res.status(201).json(mapMenu(menu));
}));

// Restore an older menu
app.patch('/api/restaurants/:id/menu/:menuId', requireAdmin, wrap(async (req, res) => {
  const restaurant = await getRestaurant(req.params.id);
  if (!restaurant) return res.status(404).json({ error: 'Restaurant not found.' });
  const menuId = Number(req.params.menuId);
  if (!(await store.restoreMenu(restaurant.id, menuId))) return res.status(404).json({ error: 'Menu not found.' });
  await publish({ kind: 'menu.restored', type: 'success', action: 'Menu restored', restaurantId: restaurant.id, restaurantName: restaurant.name, menuId });
  res.json({ ok: true });
}));

// Public: latest menu for one restaurant (display screen)
app.get('/api/display/:id', wrap(async (req, res) => {
  const restaurant = await getRestaurant(req.params.id);
  if (!restaurant) return res.status(404).json({ error: 'Restaurant not found.' });
  const active = await store.activeMenu(restaurant.id);
  res.set('Cache-Control', 'no-store');
  res.json({
    restaurant: { id: restaurant.id, name: restaurant.name, subscriptionActive: restaurant.subscriptionActive },
    menu: active ? { id: active.id, url: `/api/media/${active.id}`, uploadedAt: active.uploaded_at } : null,
  });
}));

// Public: streams the image from the local disk
app.get('/api/media/:menuId', wrap(async (req, res) => {
  const row = await store.getMenu(Number(req.params.menuId) || 0);
  if (!row) return res.status(404).send('Not found');
  try {
    const obj = await s3.getObject(row.s3_key);
    res.set({ 'Content-Type': row.content_type, 'Cache-Control': 'public, max-age=31536000, immutable' });
    obj.Body.pipe(res);
  } catch (e) {
    console.error('Image read failed:', e.message);
    res.status(502).send('Image unavailable');
  }
}));

// Event-driven cleanup: when a restaurant is deleted, remove its menus and S3 images
async function onEvent(ev) {
  if (ev.kind !== 'restaurant.deleted') return;
  const rows = await store.deleteMenusOf(ev.restaurantId);
  await Promise.all(rows.map((r) => s3.deleteObject(r.s3_key)));
  console.log(`Removed ${rows.length} menu(s) of deleted restaurant ${ev.restaurantId}`);
}

store.ready().then(() => { subscribe(onEvent); listen(app, NAME, 4003); }).catch((e) => { console.error(e.message); process.exit(1); });
