// Event bus.
//  - DATABASE_URL set  -> PostgreSQL LISTEN/NOTIFY (works across many containers / EC2 instances)
//  - otherwise         -> in-process EventEmitter (all services must run in ONE process: npm start)
const crypto = require('crypto');
const { EventEmitter } = require('events');

const CHANNEL = 'kotlimenu_events';
const pgConfig = () => ({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
});
const stamp = (event) => ({ id: crypto.randomUUID(), at: new Date().toISOString(), ...event });

function postgresBus() {
  const { Pool, Client } = require('pg');
  const pool = new Pool({ ...pgConfig(), max: 2 });
  pool.on('error', (e) => console.error('event pool error:', e.message));

  async function publish(event) {
    try { await pool.query('SELECT pg_notify($1, $2)', [CHANNEL, JSON.stringify(stamp(event))]); }
    catch (e) { console.error('publish failed:', e.message); }
  }

  // One dedicated connection that LISTENs; reconnects automatically.
  function subscribe(handler) {
    let client;
    let retrying = false;
    const connect = async () => {
      retrying = false;
      try {
        client = new Client(pgConfig());
        client.on('error', retry);
        client.on('end', retry);
        client.on('notification', (msg) => {
          Promise.resolve()
            .then(() => handler(JSON.parse(msg.payload)))
            .catch((e) => console.error('event handler error:', e.message));
        });
        await client.connect();
        await client.query(`LISTEN ${CHANNEL}`);
        console.log('Subscribed to event channel (PostgreSQL)');
      } catch { retry(); }
    };
    function retry() {
      if (retrying) return;
      retrying = true;
      try { client?.removeAllListeners(); client?.end().catch(() => {}); } catch { /* ignore */ }
      setTimeout(connect, 3000);
    }
    connect();
  }
  return { publish, subscribe };
}

function memoryBus() {
  const bus = new EventEmitter();
  return {
    async publish(event) { const p = stamp(event); setImmediate(() => bus.emit('event', p)); },
    subscribe(handler) {
      bus.on('event', async (ev) => { try { await handler(ev); } catch (e) { console.error('event handler error:', e.message); } });
    },
  };
}

module.exports = process.env.DATABASE_URL ? postgresBus() : memoryBus();
