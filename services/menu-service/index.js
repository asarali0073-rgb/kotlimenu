const crypto = require('crypto');
const multer = require('multer');
const { db, save, nextId } = require('../common/db');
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
const byNewest = (a, b) => (b.uploaded_at.localeCompare(a.uploaded_at)) || (b.id - a.id);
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
  const active = [...new Set(db.menus.filter((m) => m.is_active).map((m) => m.restaurant_id))];
  const PKT = 5 * 3600 * 1000; // Pakistan time = UTC+5
  const dayStart = Math.floor((Date.now() + PKT) / 86400000) * 86400000 - PKT;
  const updatesToday = db.menus.filter((m) => new Date(m.uploaded_at).getTime() >= dayStart).length;
  res.json({ activeRestaurantIds: active, updatesToday });
}));

// Menu history
app.get('/api/restaurants/:id/menu', requireAdmin, wrap(async (req, res) => {
  const rows = db.menus.filter((m) => m.restaurant_id === req.params.id).sort(byNewest);
  res.json(rows.map(mapMenu));
}));

// Upload / replace menu: image -> local disk, record -> data/db.json, event -> displays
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
  db.menus.forEach((m) => { if (m.restaurant_id === restaurant.id) m.is_active = false; });
  const menu = { id: nextId('menus'), restaurant_id: restaurant.id, s3_key: key, original_name: file.originalname || '', content_type: file.mimetype, is_active: true, uploaded_at: new Date().toISOString() };
  db.menus.push(menu);
  save();
  await publish({ kind: 'menu.updated', type: 'success', action: 'Menu updated', restaurantId: restaurant.id, restaurantName: restaurant.name, menuId: menu.id });
  res.status(201).json(mapMenu(menu));
}));

// Restore an older menu
app.patch('/api/restaurants/:id/menu/:menuId', requireAdmin, wrap(async (req, res) => {
  const restaurant = await getRestaurant(req.params.id);
  if (!restaurant) return res.status(404).json({ error: 'Restaurant not found.' });
  const menuId = Number(req.params.menuId);
  const target = db.menus.find((m) => m.id === menuId && m.restaurant_id === restaurant.id);
  if (!target) return res.status(404).json({ error: 'Menu not found.' });
  db.menus.forEach((m) => { if (m.restaurant_id === restaurant.id) m.is_active = false; });
  target.is_active = true;
  target.uploaded_at = new Date().toISOString();
  save();
  await publish({ kind: 'menu.restored', type: 'success', action: 'Menu restored', restaurantId: restaurant.id, restaurantName: restaurant.name, menuId });
  res.json({ ok: true });
}));

// Public: latest menu for one restaurant (display screen)
app.get('/api/display/:id', wrap(async (req, res) => {
  const restaurant = await getRestaurant(req.params.id);
  if (!restaurant) return res.status(404).json({ error: 'Restaurant not found.' });
  const rows = db.menus.filter((m) => m.restaurant_id === restaurant.id && m.is_active).sort(byNewest).slice(0, 1);
  res.set('Cache-Control', 'no-store');
  res.json({
    restaurant: { id: restaurant.id, name: restaurant.name, subscriptionActive: restaurant.subscriptionActive },
    menu: rows[0] ? { id: rows[0].id, url: `/api/media/${rows[0].id}`, uploadedAt: rows[0].uploaded_at } : null,
  });
}));

// Public: streams the image from the local disk
app.get('/api/media/:menuId', wrap(async (req, res) => {
  const row = db.menus.find((m) => m.id === (Number(req.params.menuId) || 0));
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
  const rows = db.menus.filter((m) => m.restaurant_id === ev.restaurantId);
  db.menus = db.menus.filter((m) => m.restaurant_id !== ev.restaurantId);
  save();
  await Promise.all(rows.map((r) => s3.deleteObject(r.s3_key)));
  console.log(`Removed ${rows.length} menu(s) of deleted restaurant ${ev.restaurantId}`);
}

subscribe(onEvent);
listen(app, NAME, 4003);
