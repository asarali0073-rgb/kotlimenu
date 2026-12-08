const express = require('express');

function createApp(name) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);
  app.use(express.json());
  app.use((req, _res, next) => { if (req.path !== '/health') console.log(`[${name}] ${req.method} ${req.originalUrl}`); next(); });
  // Health endpoint
  app.get('/health', (_req, res) => {
    res.json({ service: name, status: 'ok', time: new Date().toISOString() });
  });
  return app;
}

function listen(app, name, port) {
  app.use((err, _req, res, _next) => {
    console.error(`[${name}] error:`, err.message);
    res.status(err.status || 500).json({ error: err.status ? err.message : 'Internal server error' });
  });
  app.listen(port, () => console.log(`${name} listening on port ${port}`));
}

module.exports = { createApp, listen };
