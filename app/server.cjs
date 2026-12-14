'use strict';

/**
 * PaymentFlowManager - Local network application server.
 * No external npm dependencies: node:http + node:sqlite only.
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const PORT = parseInt(process.env.PFM_PORT || '3000', 10);
const HOST = process.env.PFM_HOST || '0.0.0.0';
const ROOT = __dirname;
const DATA_DIR = process.env.PFM_DATA_DIR || path.join(ROOT, 'data');
const PUBLIC_DIR = path.join(ROOT, 'public');
const DB_FILE = path.join(DATA_DIR, 'paymentflow.db');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS collections (
    name       TEXT PRIMARY KEY,
    payload    TEXT NOT NULL,
    revision   INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    username      TEXT NOT NULL UNIQUE,
    name          TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    salt          TEXT NOT NULL,
    role          TEXT NOT NULL,
    title         TEXT NOT NULL DEFAULT '',
    department    TEXT NOT NULL DEFAULT '',
    payload       TEXT NOT NULL,
    created_at    TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS meta (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

const COLLECTIONS = ['requests', 'meetings', 'cashRequisitions', 'settings', 'auditLogs'];

/* --------------------------- priority calculation ------------------------- */

/**
 * Calculate priority score based on:
 * - impactOnProduction: low=1, medium=3, high=5
 * - lineStoppage: yes=10, no=0
 * - technicalPriority: low=1, medium=2, high=3
 * - estimatedPrice: each 10,000,000 Toman = -1 point
 */
function calculatePriorityScore(request) {
  let score = 0;

  // Impact on production
  const impactMap = { low: 1, medium: 3, high: 5 };
  if (request.impactOnProduction && impactMap[request.impactOnProduction]) {
    score += impactMap[request.impactOnProduction];
  }

  // Line stoppage
  if (request.lineStoppage === true || request.lineStoppage === 'yes') {
    score += 10;
  }

  // Technical priority
  const techMap = { low: 1, medium: 2, high: 3 };
  if (request.technicalPriority && techMap[request.technicalPriority]) {
    score += techMap[request.technicalPriority];
  }

  // Price penalty (every 10 million Toman reduces score by 1)
  if (request.estimatedPrice && typeof request.estimatedPrice === 'number') {
    const pricePenalty = Math.floor(request.estimatedPrice / 10000000);
    score -= pricePenalty;
  }

  // Ensure non-negative
  return Math.max(0, score);
}

/* ------------------------------- passwords ------------------------------- */

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString('hex');
}

function verifyPassword(password, salt, expected) {
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const want = Buffer.from(expected, 'hex');
  if (actual.length !== want.length) return false;
  return crypto.timingSafeEqual(actual, want);
}

/* --------------------------------- seed ---------------------------------- */

/**
 * Password for the default administrator account. This is the documented first-run value
 * the finance/administrative manager signs in with; they are expected to change it from
 * Settings › Users right after. PFM_ADMIN_PASSWORD overrides it for automated installs.
 */
function resolveInitialAdminPassword() {
  return process.env.PFM_ADMIN_PASSWORD || 'admin123';
}

function seed() {
  for (const name of COLLECTIONS) {
    const row = db.prepare('SELECT name FROM collections WHERE name = ?').get(name);
    if (!row) {
      const initial = name === 'settings' ? JSON.stringify({}) : JSON.stringify([]);
      db.prepare(
        'INSERT INTO collections (name, payload, revision, updated_at) VALUES (?, ?, 1, ?)'
      ).run(name, initial, new Date().toISOString());
    }
  }

  const count = db.prepare('SELECT COUNT(*) AS n FROM users').get();
  if (count.n === 0) {
    const salt = crypto.randomBytes(16).toString('hex');
    const password = resolveInitialAdminPassword();
    const payload = JSON.stringify({
      id: 'user-admin',
      name: 'مدیر سیستم',
      username: 'admin',
      role: 'FINANCE',
      title: 'مدیر سیستم',
      department: 'اداری و خدمات',
      avatarBg: 'bg-emerald-600',
      permissions: {
        canRegisterPurchase: true,
        canFinanceComplete: true,
        canManagerApprove: true,
        canCashRequisition: true,
        canMeetingMinutes: true,
        canAccessAnalytics: true,
        canAccessSettings: true,
      },
      notes: 'کاربر مدیر پیش‌فرض سامانه',
      mustChangePassword: true,
    });
    db.prepare(
      `INSERT INTO users (id, username, name, password_hash, salt, role, title, department, payload, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      'user-admin',
      'admin',
      'مدیر سیستم',
      hashPassword(password, salt),
      salt,
      'FINANCE',
      'مدیر سیستم',
      'اداری و خدمات',
      payload,
      new Date().toISOString()
    );
    console.log('[pfm] Seeded default administrator account: admin / ' + password);
  }
}

seed();

/* --------------------------------- helpers ------------------------------- */

function sendJson(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(data),
    'Cache-Control': 'no-store',
  });
  res.end(data);
}

function readBody(req, limitBytes = 64 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limitBytes) {
        reject(new Error('payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function getCollection(name) {
  const row = db
    .prepare('SELECT payload, revision, updated_at FROM collections WHERE name = ?')
    .get(name);
  if (!row) return { value: null, revision: 0, updatedAt: null };
  let value;
  try {
    value = JSON.parse(row.payload);
  } catch {
    value = null;
  }
  return { value, revision: row.revision, updatedAt: row.updated_at };
}

function setCollection(name, value) {
  const now = new Date().toISOString();

  // Calculate priority scores for requests
  if (name === 'requests' && Array.isArray(value)) {
    value = value.map(req => {
      // Ensure required fields exist
      req.priorityScore = calculatePriorityScore(req);
      return req;
    });
  }

  db.prepare(
    `INSERT INTO collections (name, payload, revision, updated_at)
     VALUES (?, ?, 1, ?)
     ON CONFLICT(name) DO UPDATE SET
       payload = excluded.payload,
       revision = collections.revision + 1,
       updated_at = excluded.updated_at`
  ).run(name, JSON.stringify(value), now);
  return getCollection(name);
}

function publicUser(row) {
  let extra = {};
  try {
    extra = JSON.parse(row.payload);
  } catch {
    extra = {};
  }
  return { ...extra, id: row.id, username: row.username, name: row.name, role: row.role };
}

/**
 * Monotonic counter for the accounts table. Workstations poll the bootstrap endpoint and
 * compare revisions, so a user added by one administrator shows up for the others.
 */
function bumpUsersRevision() {
  const current = Number(getMeta('users_revision', '0'));
  const next = current + 1;
  db.prepare(
    'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run('users_revision', String(next));
  return next;
}

function getUsersRevision() {
  return Number(getMeta('users_revision', '0'));
}

function getMeta(key, fallback) {
  const row = db.prepare('SELECT value FROM meta WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

/* ------------------------------- API routes ------------------------------ */

async function handleApi(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]

  // GET /api/health
  if (parts[1] === 'health') {
    return sendJson(res, 200, { ok: true, service: 'PaymentFlowManager', port: PORT });
  }

  // GET /api/bootstrap -> everything the SPA needs in one round trip
  if (parts[1] === 'bootstrap' && req.method === 'GET') {
    const out = { users: listPublicUsers(), usersRevision: getUsersRevision() };
    for (const name of COLLECTIONS) {
      const c = getCollection(name);
      out[name] = c.value;
      out[name + 'Revision'] = c.revision;
    }
    return sendJson(res, 200, out);
  }

  // GET /api/requests/priority – get requests sorted by priority score
  if (parts[1] === 'requests' && parts[2] === 'priority' && req.method === 'GET') {
    const c = getCollection('requests');
    if (!c.value || !Array.isArray(c.value)) {
      return sendJson(res, 200, { requests: [], sortedBy: 'priorityScore' });
    }
    // Calculate scores (should already be present) and sort descending
    const withScores = c.value.map(req => ({
      ...req,
      priorityScore: req.priorityScore || calculatePriorityScore(req)
    }));
    withScores.sort((a, b) => (b.priorityScore || 0) - (a.priorityScore || 0));
    return sendJson(res, 200, { requests: withScores, sortedBy: 'priorityScore' });
  }

  // /api/data/<collection>  (GET | PUT)
  if (parts[1] === 'data' && parts[2]) {
    const name = parts[2];
    if (!COLLECTIONS.includes(name)) {
      return sendJson(res, 404, { error: 'unknown collection' });
    }
    if (req.method === 'GET') {
      const c = getCollection(name);
      return sendJson(res, 200, { value: c.value, revision: c.revision, updatedAt: c.updatedAt });
    }
    if (req.method === 'PUT') {
      let body;
      try {
        body = JSON.parse(await readBody(req));
      } catch {
        return sendJson(res, 400, { error: 'invalid json' });
      }
      const value = body && Object.prototype.hasOwnProperty.call(body, 'value') ? body.value : body;
      const c = setCollection(name, value);
      return sendJson(res, 200, { value: c.value, revision: c.revision, updatedAt: c.updatedAt });
    }
    return sendJson(res, 405, { error: 'method not allowed' });
  }

  // POST /api/login
  if (parts[1] === 'login' && req.method === 'POST') {
    let body;
    try {
      body = JSON.parse(await readBody(req));
    } catch {
      return sendJson(res, 400, { error: 'invalid json' });
    }
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    const row = db.prepare('SELECT * FROM users WHERE lower(username) = ?').get(username);
    if (!row || !verifyPassword(password, row.salt, row.password_hash)) {
      return sendJson(res, 401, { error: 'نام کاربری یا رمز عبور نادرست است.' });
    }
    return sendJson(res, 200, { user: publicUser(row) });
  }

  // /api/users
  if (parts[1] === 'users') {
    if (req.method === 'GET' && !parts[2]) {
      return sendJson(res, 200, { users: listPublicUsers() });
    }
    if (req.method === 'POST' && !parts[2]) {
      let body;
      try {
        body = JSON.parse(await readBody(req));
      } catch {
        return sendJson(res, 400, { error: 'invalid json' });
      }
      const username = String(body.username || '').trim();
      if (!username || !body.password) {
        return sendJson(res, 400, { error: 'نام کاربری و رمز عبور الزامی است.' });
      }
      const exists = db
        .prepare('SELECT id FROM users WHERE lower(username) = ?')
        .get(username.toLowerCase());
      if (exists) return sendJson(res, 409, { error: 'این نام کاربری قبلاً ثبت شده است.' });

      const id = body.id || 'user-' + crypto.randomBytes(6).toString('hex');
      const salt = crypto.randomBytes(16).toString('hex');
      const plain = { ...body };
      delete plain.password;
      db.prepare(
        `INSERT INTO users (id, username, name, password_hash, salt, role, title, department, payload, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        username,
        body.name || username,
        hashPassword(body.password, salt),
        salt,
        body.role || 'WAREHOUSE',
        body.title || '',
        body.department || '',
        JSON.stringify({ ...plain, id, username }),
        new Date().toISOString()
      );
      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
      bumpUsersRevision();
      return sendJson(res, 201, { user: publicUser(row) });
    }

    // PUT /api/users/:id
    if (req.method === 'PUT' && parts[2]) {
      let body;
      try {
        body = JSON.parse(await readBody(req));
      } catch {
        return sendJson(res, 400, { error: 'invalid json' });
      }
      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(parts[2]);
      if (!row) return sendJson(res, 404, { error: 'کاربر یافت نشد.' });

      // The caller sends only the fields it is changing, so merge onto what is stored
      // rather than replacing the whole document (which would drop permissions, etc).
      let existingPayload = {};
      try {
        existingPayload = JSON.parse(row.payload || '{}');
      } catch {
        existingPayload = {};
      }

      const patch = { ...body };
      delete patch.password;
      const plain = { ...existingPayload, ...patch };

      const nextUsername = body.username ? String(body.username).trim() : row.username;
      const nextName = body.name || row.name;

      let passwordHash = row.password_hash;
      let salt = row.salt;
      if (body.password && String(body.password).length > 0) {
        salt = crypto.randomBytes(16).toString('hex');
        passwordHash = hashPassword(body.password, salt);
      }

      db.prepare(
        `UPDATE users SET username = ?, name = ?, password_hash = ?, salt = ?,
         role = ?, title = ?, department = ?, payload = ? WHERE id = ?`
      ).run(
        nextUsername,
        nextName,
        passwordHash,
        salt,
        body.role || row.role,
        body.title !== undefined ? body.title : row.title,
        body.department !== undefined ? body.department : row.department,
        JSON.stringify({ ...plain, id: parts[2], username: nextUsername, name: nextName }),
        parts[2]
      );
      const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(parts[2]);
      bumpUsersRevision();
      return sendJson(res, 200, { user: publicUser(updated) });
    }

    // DELETE /api/users/:id
    if (req.method === 'DELETE' && parts[2]) {
      const total = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
      if (total <= 1) {
        return sendJson(res, 400, { error: 'حداقل یک کاربر مدیر باید باقی بماند.' });
      }
      db.prepare('DELETE FROM users WHERE id = ?').run(parts[2]);
      bumpUsersRevision();
      return sendJson(res, 200, { ok: true });
    }
  }

  return sendJson(res, 404, { error: 'not found' });
}

function listPublicUsers() {
  return db
    .prepare('SELECT * FROM users ORDER BY created_at ASC')
    .all()
    .map(publicUser);
}

/* ------------------------------ static files ----------------------------- */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
  '.map': 'application/json; charset=utf-8',
};

function serveStatic(req, res, url) {
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/' || rel === '') rel = '/index.html';

  const resolved = path.resolve(PUBLIC_DIR, '.' + rel);
  if (!resolved.startsWith(path.resolve(PUBLIC_DIR))) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.stat(resolved, (err, stat) => {
    if (err || !stat.isFile()) {
      // SPA fallback
      const fallback = path.join(PUBLIC_DIR, 'index.html');
      return fs.readFile(fallback, (e2, buf) => {
        if (e2) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          return res.end('Not found');
        }
        res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' });
        res.end(buf);
      });
    }
    const ext = path.extname(resolved).toLowerCase();
    const isHashed = /-[A-Za-z0-9_]{8,}\./.test(path.basename(resolved));
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': isHashed ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
    fs.createReadStream(resolved).pipe(res);
  });
}

/* --------------------------------- server -------------------------------- */

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  try {
    if (url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
    } else {
      serveStatic(req, res, url);
    }
  } catch (err) {
    console.error('[pfm] request error:', err);
    if (!res.headersSent) sendJson(res, 500, { error: 'internal error', detail: String(err) });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[pfm] PaymentFlowManager listening on http://${HOST}:${PORT}`);
  console.log(`[pfm] Data directory: ${DATA_DIR}`);
});

function shutdown() {
  console.log('[pfm] shutting down...');
  server.close(() => {
    try {
      db.close();
    } catch {}
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
