const crypto = require('crypto');
const multer = require('multer');
const store = require('../common/store');
const { publish, subscribe } = require('../common/events');
const { createApp, listen } = require('../common/server');
const { requireAdmin, requireManager, canPreview, internalHeaders } = require('../common/auth');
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
  const visible = new Set((await store.listPublicRestaurants()).map(r=>r.id));
  const rows = (await store.listActiveMenus()).filter(m=>visible.has(m.restaurant_id));
  res.set('Cache-Control', 'no-store');
  res.json(rows.map((m) => ({ restaurantId: m.restaurant_id, menuId: m.id, uploadedAt: m.uploaded_at })));
}));

// Menu history
app.get('/api/restaurants/:id/menu', requireManager, wrap(async (req, res) => {
  res.json((await store.listMenus(req.params.id)).map(mapMenu));
}));

async function saveImage(restaurant,file) {

  if (!file) throw Object.assign(new Error('Choose an image to upload.'),{status:400});
  const ext = TYPES[file.mimetype];
  if (!ext) throw Object.assign(new Error('Only JPG, PNG or WEBP images are allowed.'),{status:400});

  const bytes=file.buffer;
  const valid = ext==='png' ? bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a'
    : ext==='jpg' ? bytes.subarray(0,3).toString('hex')==='ffd8ff'
    : bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP';
  if(!valid) throw Object.assign(new Error('Invalid image format.'),{status:400});
  const key = `menus/${restaurant.id}/${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  await s3.putObject(key, file.buffer, file.mimetype);
  return key;
}

const photoRoute='/api/restaurants/:id/menu/photos/:itemId';
async function changePhoto(req,res) {
  const shop=await store.getRestaurant(req.params.id);
  const item=shop?.items?.find(i=>i.id===req.params.itemId);
  if(!item) return res.sendStatus(404);
  const remove=req.method==='DELETE';
  if(!remove && !require('../common/billing').active(shop)) return res.sendStatus(403);
  const photo=remove?null:await saveImage(shop,req.file);
  const next=shop.items.map(i=>i===item?{...i,photo}:i);
  let saved;
  try { saved=await store.saveItems(shop.id,next,shop.items); }
  finally { if(!saved && photo) await s3.deleteObject(photo); }
  if(!saved) return res.status(409).json({error:'Shop changed. Reload the page.'});
  if(item.photo) await s3.deleteObject(item.photo);
  res.json({photo});
}
app.post(photoRoute,requireManager,upload.single('file'),wrap(changePhoto));
app.delete(photoRoute,requireManager,wrap(changePhoto));
app.get('/api/media/items/:id/:itemId',wrap(async(req,res)=>{
  const shop=await store.getRestaurant(req.params.id);
  const item=shop?.items?.find(i=>i.id===req.params.itemId);
  if(!item?.photo || ((!item.available || !shop.listed || !require('../common/billing').active(shop)) &&
      !canPreview(req,shop.id))) return res.sendStatus(404);
  const obj=await s3.getObject(item.photo);
  res.set({'Content-Type':item.photo.endsWith('.jpg')?'image/jpeg':item.photo.endsWith('.png')?'image/png':'image/webp',
    'Cache-Control':'private, no-cache','X-Content-Type-Options':'nosniff'});
  obj.Body.on('error',()=>res.destroy()).pipe(res);
}));

// Upload / replace menu: image -> local disk, record -> database, event -> displays
app.post('/api/restaurants/:id/menu', requireManager, upload.single('file'), wrap(async (req, res) => {
  const restaurant = await getRestaurant(req.params.id);
  if (!restaurant) return res.status(404).json({ error: 'Restaurant not found.' });
  if(!restaurant.subscriptionActive) return res.status(403).json({error:'Renew or reactivate your subscription first.'});
  const file=req.file;
  const key=await saveImage(restaurant,file);
  const menu = await store.addMenu(restaurant.id, key, file.originalname || '', file.mimetype);
  await publish({ kind: 'menu.updated', type: 'success', action: 'Menu updated', restaurantId: restaurant.id, restaurantName: restaurant.name, menuId: menu.id });
  res.status(201).json(mapMenu(menu));
}));

// Restore an older menu
app.patch('/api/restaurants/:id/menu/:menuId', requireManager, wrap(async (req, res) => {
  const restaurant = await getRestaurant(req.params.id);
  if (!restaurant) return res.status(404).json({ error: 'Restaurant not found.' });
  if(!restaurant.subscriptionActive) return res.status(403).json({error:'Renew or reactivate your subscription first.'});
  const menuId = Number(req.params.menuId);
  if (!(await store.restoreMenu(restaurant.id, menuId))) return res.status(404).json({ error: 'Menu not found.' });
  await publish({ kind: 'menu.restored', type: 'success', action: 'Menu restored', restaurantId: restaurant.id, restaurantName: restaurant.name, menuId });
  res.json({ ok: true });
}));

app.delete('/api/restaurants/:id/menu/:menuId',requireManager,wrap(async(req,res)=>{
  const restaurant=await getRestaurant(req.params.id);
  if(!restaurant) return res.sendStatus(404);
  const menu=await store.deleteMenu(restaurant.id,Number(req.params.menuId));
  if(!menu) return res.status(404).json({error:'Menu not found.'});
  await s3.deleteObject(menu.s3_key);
  await publish({kind:'menu.deleted',action:'Menu deleted',restaurantId:restaurant.id,restaurantName:restaurant.name});
  res.json({ok:true});
}));

// Public: latest menu for one restaurant (display screen)
app.get('/api/display/:id', wrap(async (req, res) => {
  const restaurant = await getRestaurant(req.params.id);
  if (!restaurant) return res.status(404).json({ error: 'Restaurant not found.' });
  const active = restaurant.subscriptionActive && await store.activeMenu(restaurant.id);
  res.set('Cache-Control', 'no-store');
  res.json({
    restaurant: { id: restaurant.id, name: restaurant.name, expiresAt: restaurant.expiresAt, expired:restaurant.expired, offer:restaurant.subscriptionActive ? restaurant.offer : '', contact: restaurant.subscriptionActive ? restaurant.contact : '', subscriptionActive: restaurant.subscriptionActive },
    menu: active ? { id: active.id, url: `/api/media/${active.id}`, uploadedAt: active.uploaded_at } : null,
  });
}));

// Public: streams the image from the local disk
app.get('/api/media/:menuId', wrap(async (req, res) => {
  const row = await store.getMenu(Number(req.params.menuId) || 0);
  if (!row) return res.status(404).send('Not found');
  const restaurant = await getRestaurant(row.restaurant_id);
  if(!restaurant || ((!row.is_active || !restaurant.subscriptionActive) && !canPreview(req,row.restaurant_id)))
    return res.status(404).send('Not found');
  try {
    const obj = await s3.getObject(row.s3_key);
    res.set({ 'Content-Type': row.content_type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options':'nosniff' });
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
