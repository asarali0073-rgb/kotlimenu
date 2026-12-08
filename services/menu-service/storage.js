// Menu images are saved on local disk in data/uploads (instead of Amazon S3).
const fs = require('fs');
const path = require('path');
const { DIR } = require('../common/db');

const ROOT = path.join(DIR, 'uploads');
const full = (key) => {
  const p = path.join(ROOT, key);
  if (!p.startsWith(ROOT)) throw new Error('Invalid key');
  return p;
};

module.exports = {
  async putObject(key, buffer) {
    const p = full(key);
    await fs.promises.mkdir(path.dirname(p), { recursive: true });
    await fs.promises.writeFile(p, buffer);
  },
  async getObject(key) {
    const p = full(key);
    await fs.promises.access(p);
    return { Body: fs.createReadStream(p) };
  },
  async deleteObject(key) {
    try { await fs.promises.unlink(full(key)); } catch (e) { console.error('Delete failed', key, e.message); }
  },
};
