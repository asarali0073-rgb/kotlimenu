const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const store = require('../common/store');
const { createApp, listen } = require('../common/server');
const { COOKIE, secret, requireSession } = require('../common/auth');

const NAME = 'auth-service';
const app = createApp(NAME);

// Rate limit: 6 login attempts per minute per IP
const attempts = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter((t) => now - t < 60000);
  list.push(now);
  attempts.set(ip, list);
  return list.length > 6;
}

app.post('/api/auth/login', async (req, res) => {
  if (limited(req.ip)) return res.status(429).json({ error: 'Too many attempts. Wait a minute and try again.' });
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Enter your email and password.' });

  const admin = await store.findAdminByEmail(String(email).toLowerCase().trim());
  const ok = admin && (await bcrypt.compare(String(password), admin.password_hash));
  if (!ok) return res.status(401).json({ error: 'Email or password is incorrect.' });

  // The stored account determines its permissions. A portal can only restrict login.
  const portal = req.body.portal ?? 'owner';
  if (portal !== (admin.restaurant_id ? 'owner' : 'admin'))
    return res.status(403).json({error:'This account cannot sign in here. Use the correct login page.'});

  if (admin.restaurant_id && !await store.getRestaurant(admin.restaurant_id))
    return res.status(403).json({error:'Restaurant no longer available.'});
  signIn(res,admin);
});

function signIn(res,admin) {
  const token = jwt.sign({ email: admin.email, name: admin.name, restaurantId: admin.restaurant_id || null }, secret(), { algorithm: 'HS256', subject: String(admin.id), expiresIn: '8h' });
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.COOKIE_SECURE === 'true', path: '/', maxAge: 8 * 60 * 60 * 1000 });
  res.json({ ok: true, owner: !!admin.restaurant_id });
}

app.post('/api/auth/register', async (req,res,next)=>{
  if (limited('register:'+req.ip)) return res.status(429).json({error:'Please wait a minute before trying again.'});
  const {mobile}=require('../common/billing');
  const body=req.body || {};
  const email=String(body.email||'').trim().toLowerCase();
  const name=String(body.name||'').trim();
  const contact=mobile(body.contact);
  if (!name || name.length>120 || !['restaurant','cafe'].includes(body.category) || !contact)
    return res.status(400).json({error:'Enter your business name, type and Pakistani WhatsApp mobile number.'});
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length>254 || typeof body.password!=='string' || body.password.length<8 || Buffer.byteLength(body.password)>72)
    return res.status(400).json({error:'Enter a valid email and password (8–72 characters, up to 72 bytes).'});
  try {
    const hash=await bcrypt.hash(body.password,12);
    const account=await store.register({email,name,contact,category:body.category,hash});
    signIn(res.status(201),account);
  } catch(e) {
    if(e.code==='23505') return res.status(409).json({error:'This email is already registered. Sign in instead.'});
    next(e);
  }
});

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie(COOKIE, { path: '/' });
  res.json({ ok: true });
});

app.get('/api/auth/me', requireSession, (req, res) => {
  res.json({ id: req.admin.sub, email: req.admin.email, name: req.admin.name });
});

app.post('/api/auth/password', requireSession, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  const admin = await store.findAdminById(Number(req.admin.sub));
  if (!admin || !(await bcrypt.compare(String(currentPassword || ''), admin.password_hash))) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  await store.setAdminPassword(admin.id, await bcrypt.hash(String(newPassword), 12));
  res.json({ ok: true });
});

(async () => {
  await store.ready();
  // First admin comes from ADMIN_EMAIL / ADMIN_PASSWORD (only created if missing)
  const email = (process.env.ADMIN_EMAIL || 'admin@kotlimenu.com').toLowerCase();
  if (await store.ensureAdmin(email, await bcrypt.hash(process.env.ADMIN_PASSWORD || 'ChangeThisPassword123', 12))) console.log('Admin created:', email);
  listen(app, NAME, 4001);
})().catch((e) => { console.error(e.message); process.exit(1); });
