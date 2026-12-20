const store = require('../common/store');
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

setInterval(() => { for (const set of clients.values()) for (const res of set) res.write(': ping\n\n'); }, 15000).unref();

// Recent activity feed (dashboard)
app.get('/api/notifications/activity', requireAdmin, async (_req, res, next) => {
  try {
    const rows = await store.listActivity();
    res.json(rows.map((r) => ({ id: r.id, type: r.type, action: r.action, restaurantId: r.restaurant_id, restaurantName: r.restaurant_name, createdAt: r.created_at })));
  } catch (e) { next(e); }
});

// Every event from every service: store it as activity and push it to the matching displays
async function onEvent(ev) {
  if (ev.action) await store.addActivity(ev).catch((e) => console.error('activity insert failed:', e.message));
  const set = clients.get(ev.restaurantId);
  if (!set) return;
  const data = JSON.stringify({ kind: ev.kind, restaurantId: ev.restaurantId, at: ev.at });
  for (const res of set) res.write(`event: state\ndata: ${data}\n\n`);
}

store.ready().then(() => { subscribe(onEvent); listen(app, NAME, 4004); }).catch((e) => { console.error(e.message); process.exit(1); });
