const jwt = require('jsonwebtoken');

const COOKIE = 'kotlimenu_session';
const secret = () => process.env.JWT_SECRET || 'dev-secret-change-me';

function tokenFrom(req) {
  const h = req.headers.authorization;
  if (h && h.startsWith('Bearer ')) return h.slice(7);
  const c = (req.headers.cookie || '').split(';').map((s) => s.trim()).find((s) => s.startsWith(COOKIE + '='));
  return c ? decodeURIComponent(c.slice(COOKIE.length + 1)) : null;
}

function verify(token) {
  try { return jwt.verify(token, secret(), { algorithms: ['HS256'] }); } catch { return null; }
}

// Every protected route in every service uses this (JWT is issued by auth-service).
function requireAdmin(req, res, next) {
  const t = tokenFrom(req);
  const payload = t && verify(t);
  if (!payload) return res.status(401).json({ error: 'Unauthorized' });
  req.admin = payload;
  next();
}

// Service-to-service calls (never exposed through the gateway).
function requireInternal(req, res, next) {
  if (req.headers['x-internal-token'] !== (process.env.INTERNAL_TOKEN || 'dev-internal-token')) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  next();
}

const internalHeaders = () => ({ 'x-internal-token': process.env.INTERNAL_TOKEN || 'dev-internal-token' });

module.exports = { COOKIE, secret, requireAdmin, requireInternal, internalHeaders };
