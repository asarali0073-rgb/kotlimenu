// One command to run everything:  npm start   (development)   |   npm run prod   (production build)
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// tiny .env loader (no extra packages)
const envFile = path.join(__dirname, '.env');
const env = { ...process.env };
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !line.trim().startsWith('#')) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const prod = process.argv[2] === 'prod';
const isWin = process.platform === 'win32';
const npm = isWin ? 'npm.cmd' : 'npm';
const opts = (cwd) => ({ cwd: path.join(__dirname, cwd), env, stdio: 'inherit', shell: isWin });

for (const dir of ['services', 'web']) {
  if (!fs.existsSync(path.join(__dirname, dir, 'node_modules'))) {
    console.log(`\nInstalling packages for ${dir} (first time only)...\n`);
    if (spawnSync(npm, ['install'], opts(dir)).status !== 0) process.exit(1);
  }
}
if (prod && !fs.existsSync(path.join(__dirname, 'web', '.next', 'BUILD_ID'))) {
  // builds only once; to rebuild after code changes delete the web/.next folder
  console.log('\nBuilding the web app...\n');
  if (spawnSync(npm, ['run', 'build'], opts('web')).status !== 0) process.exit(1);
}

// no shell here: node's path can contain spaces (C:\Program Files\nodejs\node.exe)
const backend = spawn(process.execPath, ['start-all.js'], { ...opts('services'), shell: false });
const web = spawn(npm, ['run', prod ? 'start' : 'dev'], opts('web'));

// Kill the whole child process TREE. On Windows, child.kill() only kills the direct child
// (e.g. npm), leaving its grandchildren (next, the microservices) alive and holding the
// ports — so Ctrl+C would otherwise leave zombies behind. taskkill /T kills the tree.
function killTree(child) {
  if (!child || child.pid == null || child.killed) return;
  if (isWin) {
    try { spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' }); } catch {}
  } else {
    try { child.kill('SIGTERM'); } catch {}
  }
}
let stopping = false;
const stop = () => {
  if (stopping) return; // one child exiting kills the other, which re-fires 'exit'
  stopping = true;
  killTree(backend);
  killTree(web);
  process.exit();
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
backend.on('exit', stop);
web.on('exit', stop);
setTimeout(() => console.log('\n>>> Open http://localhost:3000/login\n'), 1500);
