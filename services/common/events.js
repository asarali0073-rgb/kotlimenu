// Event bus (in-process EventEmitter). Services publish events; notification-service and menu-service subscribe.
const crypto = require('crypto');
const { EventEmitter } = require('events');

const bus = new EventEmitter();

async function publish(event) {
  const payload = { id: crypto.randomUUID(), at: new Date().toISOString(), ...event };
  setImmediate(() => bus.emit('event', payload));
}

function subscribe(handler) {
  bus.on('event', async (ev) => {
    try { await handler(ev); } catch (e) { console.error('event handler error:', e.message); }
  });
}

module.exports = { publish, subscribe };
