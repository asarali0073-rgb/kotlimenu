const { db, save, nextId } = require('../common/db');
const { subscribe } = require('../common/events');
const { createApp, listen } = require('../common/server');
const { requireAdmin } = require('../common/auth');

const NAME = 'notification-service';
const app = createApp(NAME);
const clients = new Map(); // restaurantId -> Set(res)  (open SSE connections)

// SSE stream for one display screen
app.get('/api/display/:id/events', (req, res) => {
  const id = req.params.id;
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  res.write('retry: 3000\n\nevent: ready\ndata: {}\n\n');
  if (!clients.has(id)) clients.set(id, new Set());
  clients.get(id).add(res);
  req.on('close', () => { clients.get(id)?.delete(res); if (!clients.get(id)?.size) clients.delete(id); });
});

setInterval(() => { for (const set of clients.values()) for (const res of set) res.write(': ping\n\n'); }, 15000);

// Recent activity feed (dashboard)
app.get('/api/notifications/activity', requireAdmin, (_req, res, next) => {
  try {
    const rows = [...db.activity].sort((a, b) => b.id - a.id).slice(0, 10);
    res.json(rows.map((r) => ({ id: r.id, type: r.type, action: r.action, restaurantId: r.restaurant_id, restaurantName: r.restaurant_name, createdAt: r.created_at })));
  } catch (e) { next(e); }
});

// Every event from every service: store it as activity and push it to the matching displays
async function onEvent(ev) {
  if (ev.action && !db.activity.some((a) => a.event_id === ev.id)) {
    db.activity.push({ id: nextId('activity'), event_id: ev.id, type: ev.type || 'info', action: ev.action, restaurant_id: ev.restaurantId || null, restaurant_name: ev.restaurantName || null, created_at: new Date().toISOString() });
    if (db.activity.length > 200) db.activity.splice(0, db.activity.length - 200);
    save();
  }
  const set = clients.get(ev.restaurantId);
  if (!set) return;
  const data = JSON.stringify({ kind: ev.kind, restaurantId: ev.restaurantId, at: ev.at });
  for (const res of set) res.write(`event: state\ndata: ${data}\n\n`);
}

subscribe(onEvent);
listen(app, NAME, 4004);
