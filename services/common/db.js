// Tiny file-based database (no PostgreSQL needed). All data lives in data/db.json.
// All four services run in ONE Node process (see services/start-all.js) so they share this store.
const fs = require('fs');
const path = require('path');

const DIR = process.env.DATA_DIR || path.join(__dirname, '..', '..', 'data');
const FILE = path.join(DIR, 'db.json');

const empty = () => ({ admins: [], restaurants: [], menus: [], activity: [], seq: { admins: 0, restaurants: 0, menus: 0, activity: 0 } });

let data = empty();
try {
  fs.mkdirSync(DIR, { recursive: true });
  if (fs.existsSync(FILE)) data = { ...empty(), ...JSON.parse(fs.readFileSync(FILE, 'utf8')) };
} catch (e) {
  console.error('Could not read data/db.json, starting empty:', e.message);
}

function save() {
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, FILE); // atomic write
}

const nextId = (table) => { data.seq[table] = (data.seq[table] || 0) + 1; return data.seq[table]; };

module.exports = { db: data, save, nextId, DIR };
