const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const dotenv = require('dotenv');

const root = path.resolve(__dirname, '..');
dotenv.config({ path: path.join(root, '.env'), quiet: true });

function tcpOpen(host, port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    const finish = (result) => { socket.destroy(); resolve(result); };
    socket.setTimeout(500, () => finish(false));
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
  });
}

function getLocalResponse(port, pathname) {
  return new Promise((resolve) => {
    const request = http.get({ host: '127.0.0.1', port, path: pathname, timeout: 1000 }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { body += chunk; });
      response.on('end', () => resolve({ status: response.statusCode, body }));
    });
    request.once('timeout', () => request.destroy());
    request.once('error', () => resolve(null));
  });
}

async function existingNeutrilinSite(startPort) {
  for (let port = startPort; port < startPort + 30; port += 1) {
    if (!(await tcpOpen('127.0.0.1', port))) continue;
    const page = await getLocalResponse(port, '/');
    if (page?.status === 200 && page.body.includes('<div id="root">') && page.body.includes('/src/main.jsx')) return port;
  }
  return null;
}

async function waitForPort(host, port, child, label) {
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`${label} stopped before becoming ready.`);
    if (await tcpOpen(host, port)) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`${label} did not open port ${port} in time.`);
}

async function ensureDatabase() {
  let connection;
  try { connection = new URL(process.env.DATABASE_URL); } catch {
    throw new Error('Set a valid DATABASE_URL in the project .env file first.');
  }
  const host = connection.hostname || 'localhost';
  const port = Number(connection.port || 5432);
  if (await tcpOpen(host, port)) return { host, port };

  const isLocal = ['localhost', '127.0.0.1', '::1'].includes(host);
  const pgBin = '/Applications/Postgres.app/Contents/Versions/latest/bin';
  const pgCtl = path.join(pgBin, 'pg_ctl');
  const dataRoot = path.join(os.homedir(), 'Library', 'Application Support', 'Postgres');
  const dataDirs = fs.existsSync(dataRoot)
    ? fs.readdirSync(dataRoot).filter((name) => /^var-\d+$/.test(name)).sort((a, b) => Number(b.slice(4)) - Number(a.slice(4)))
    : [];

  if (!isLocal || !fs.existsSync(pgCtl) || dataDirs.length === 0) {
    throw new Error(`Cannot reach PostgreSQL at ${host}:${port}. Start PostgreSQL, then run npm run dev again.`);
  }

  const dataDir = path.join(dataRoot, dataDirs[0]);
  console.log('Starting the local PostgreSQL server…');
  const start = spawnSync(pgCtl, ['-D', dataDir, '-l', path.join(dataDir, 'server.log'), '-o', `-h localhost -p ${port}`, '-w', 'start'], {
    cwd: root,
    stdio: 'inherit',
    env: process.env,
  });
  if (start.status !== 0 && !(await tcpOpen(host, port))) {
    throw new Error('Could not start PostgreSQL. Check that Postgres.app is installed and the configured database exists.');
  }

  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (await tcpOpen(host, port)) return { host, port };
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`PostgreSQL did not become ready at ${host}:${port}.`);
}

function runMigrations() {
  console.log('Checking database migrations…');
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const result = spawnSync(npm, ['run', 'prisma:migrate:deploy'], { cwd: root, stdio: 'inherit', env: process.env });
  if (result.status !== 0) throw new Error('Database migrations failed; fix the migration error and run npm run dev again.');
}

function seedDemoUser() {
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const result = spawnSync(npm, ['run', 'seed'], { cwd: root, stdio: 'inherit', env: process.env });
  if (result.status !== 0) {
    console.warn('Warning: could not seed the demo user automatically.');
  }
}

async function findFreePort(start) {
  for (let port = start; port < start + 30; port += 1) {
    if (!(await tcpOpen('127.0.0.1', port))) return port;
  }
  throw new Error(`No free website port found between ${start} and ${start + 29}.`);
}

async function main() {
  if (!fs.existsSync(path.join(root, '.env'))) throw new Error('Create the project .env file before starting Neutrilin.');
  const apiPort = Number(process.env.PORT || 4000);
  if (await tcpOpen('127.0.0.1', apiPort)) {
    const health = await getLocalResponse(apiPort, '/health');
    if (health?.status === 200 && health.body.includes('"status":"ok"')) {
      const currentWebPort = await existingNeutrilinSite(5173);
      if (currentWebPort) {
        console.log(`Neutrilin is already running: http://localhost:${currentWebPort}`);
        return;
      }
      throw new Error(`Neutrilin API is already running on port ${apiPort}. Stop its existing npm run dev with Ctrl+C, then run npm run dev again.`);
    }
    throw new Error(`Port ${apiPort} is already in use by another process.`);
  }
  const db = await ensureDatabase();
  console.log(`PostgreSQL is ready at ${db.host}:${db.port}.`);
  runMigrations();
  seedDemoUser();
  if (!process.env.GEMINI_API_KEY) console.warn('Gemini meal analysis and AI insights need GEMINI_API_KEY in .env.');
  if (!process.env.USDA_API_KEY) console.log('Food lookup needs USDA_API_KEY in .env. AI wellness suggestions need GEMINI_API_KEY.');

  const webPort = await findFreePort(5173);
  const origins = new Set((process.env.CORS_ORIGIN || '').split(',').map((origin) => origin.trim()).filter(Boolean));
  origins.add(`http://localhost:${webPort}`);
  origins.add(`http://127.0.0.1:${webPort}`);
  const apiEnv = { ...process.env, CORS_ORIGIN: [...origins].join(',') };

  const children = [];
  const startChild = (label, command, args, env, cwd = root) => {
    const child = spawn(command, args, { cwd, env, stdio: 'inherit' });
    child.once('error', (error) => { console.error(`${label} could not start: ${error.message}`); shutdown(1); });
    child.once('exit', (code) => {
      if (!shuttingDown) {
        console.error(`${label} stopped${code === null ? '' : ` with exit code ${code}`}.`);
        shutdown(code || 1);
      }
    });
    children.push(child);
    return child;
  };

  let shuttingDown = false;
  function shutdown(code = 0) {
    if (shuttingDown) return;
    shuttingDown = true;
    for (const child of children) if (child.exitCode === null) child.kill('SIGTERM');
    setTimeout(() => process.exit(code), 300).unref();
  }

  process.once('SIGINT', () => shutdown(0));
  process.once('SIGTERM', () => shutdown(0));

  const apiWatchArgs = process.platform === 'darwin' || process.platform === 'win32'
    ? ['--watch-path=src', 'src/server.js']
    : ['--watch', 'src/server.js'];
  const api = startChild('API', process.execPath, apiWatchArgs, apiEnv);
  await waitForPort('127.0.0.1', apiPort, api, 'Neutrilin API');
  startChild('Website', process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(webPort), '--strictPort'], process.env, path.join(root, 'NutriGuide'));
  console.log(`\nNeutrilin is ready: http://localhost:${webPort}`);
  console.log(`API: http://localhost:${apiPort}  ·  Stop both with Ctrl+C`);
}

main().catch((error) => {
  console.error(`\nNeutrilin could not start: ${error.message}`);
  process.exitCode = 1;
});
