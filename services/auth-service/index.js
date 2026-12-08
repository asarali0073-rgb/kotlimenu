const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db, save, nextId } = require('../common/db');
const { createApp, listen } = require('../common/server');
const { COOKIE, secret, requireAdmin } = require('../common/auth');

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

  const admin = db.admins.find((a) => a.email === String(email).toLowerCase().trim());
  const ok = admin && (await bcrypt.compare(String(password), admin.password_hash));
  if (!ok) return res.status(401).json({ error: 'Email or password is incorrect.' });

  const token = jwt.sign({ email: admin.email, name: admin.name }, secret(), { algorithm: 'HS256', subject: String(admin.id), expiresIn: '8h' });
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.COOKIE_SECURE === 'true', path: '/', maxAge: 8 * 60 * 60 * 1000 });
  res.json({ ok: true });
});

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie(COOKIE, { path: '/' });
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAdmin, (req, res) => {
  res.json({ id: req.admin.sub, email: req.admin.email, name: req.admin.name });
});

app.post('/api/auth/password', requireAdmin, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  const admin = db.admins.find((a) => a.id === Number(req.admin.sub));
  if (!admin || !(await bcrypt.compare(String(currentPassword || ''), admin.password_hash))) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  admin.password_hash = await bcrypt.hash(String(newPassword), 12);
  save();
  res.json({ ok: true });
});

(async () => {
  // First admin comes from ADMIN_EMAIL / ADMIN_PASSWORD (only created if missing)
  const email = (process.env.ADMIN_EMAIL || 'admin@kotlimenu.com').toLowerCase();
  if (!db.admins.find((a) => a.email === email)) {
    db.admins.push({ id: nextId('admins'), email, name: 'Admin User', password_hash: await bcrypt.hash(process.env.ADMIN_PASSWORD || 'ChangeThisPassword123', 12), created_at: new Date().toISOString() });
    save();
    console.log('Admin created:', email);
  }
  listen(app, NAME, 4001);
})();
