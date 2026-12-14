// End-to-end API test against a running server on :3000
import fs from 'node:fs';

const BASE = process.env.PFM_BASE || 'http://127.0.0.1:3000';
const results = [];
const check = (name, ok, extra) =>
  results.push((ok ? 'PASS  ' : 'FAIL: ') + name + (extra ? '  [' + extra + ']' : ''));

/** The installer generates a random administrator password; console runs use the default. */
function adminPassword() {
  if (process.env.PFM_ADMIN_PASSWORD) return process.env.PFM_ADMIN_PASSWORD;
  const candidates = [
    'C:/Program Files/PaymentFlowManager/data/initial-admin-password.txt',
    'D:/Claude/PaymentFlowManager/server/data/initial-admin-password.txt',
  ];
  for (const p of candidates) {
    try {
      const value = fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '').trim();
      if (value) return value;
    } catch {}
  }
  return 'admin123';
}

async function main() {
  const PASSWORD = adminPassword();

  let r = await fetch(BASE + '/api/health');
  check('health', r.ok, (await r.json()).service);

  r = await fetch(BASE + '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'definitely-wrong' }),
  });
  check('bad login rejected', r.status === 401, 'status=' + r.status);

  r = await fetch(BASE + '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: PASSWORD }),
  });
  const login = await r.json();
  check('good login', r.ok && login.user && login.user.username === 'admin', login.user && login.user.role);

  let boot = await (await fetch(BASE + '/api/bootstrap')).json();
  check('bootstrap has the admin account', boot.users.some((u) => u.username === 'admin'));
  check('bootstrap reports a users revision', typeof boot.usersRevision === 'number', 'rev=' + boot.usersRevision);
  check('bootstrap requests array', Array.isArray(boot.requests));
  check('settings has no users leak', !('users' in (boot.settings || {})));

  const newReqs = [{
    id: 'req-1', trackingCode: 'REQ-1', title: 'test', category: 'x', department: 'تولید',
    requestedQty: 1, unit: 'عدد', urgency: 'HIGH', warehouseNotes: 'n', requestedDate: '۱۴۰۳/۰۱/۰۱',
    registeredBy: 'admin', estimatedPriceTomans: 1000, status: 'SUBMITTED_BY_WAREHOUSE',
    createdAt: new Date().toISOString(), managerApproval: { approved: false }, financeDetails: { completed: false },
  }];
  r = await fetch(BASE + '/api/data/requests', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ value: newReqs }),
  });
  const putRes = await r.json();
  check('PUT requests', r.ok && putRes.revision >= 2, 'rev=' + putRes.revision);

  const got = await (await fetch(BASE + '/api/data/requests')).json();
  check('GET requests persisted', got.value.length === 1 && got.value[0].id === 'req-1');

  boot = await (await fetch(BASE + '/api/bootstrap')).json();
  check('revision propagated', boot.requestsRevision === putRes.revision, boot.requestsRevision + ' vs ' + putRes.revision);

  // Remove any leftover test account from a previous run.
  const existing = await (await fetch(BASE + '/api/users')).json();
  const stale = existing.users.find((u) => u.username === 'torabi');
  if (stale) await fetch(BASE + '/api/users/' + stale.id, { method: 'DELETE' });

  r = await fetch(BASE + '/api/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'ترابی', username: 'torabi', password: '123', role: 'WAREHOUSE', title: 'سرپرست انبار', department: 'انبار', permissions: { canRegisterPurchase: true } }),
  });
  const cu = await r.json();
  check('create user', r.status === 201 && cu.user.username === 'torabi', 'id=' + (cu.user && cu.user.id));
  check('created user hides secrets', cu.user && !('password' in cu.user) && !('password_hash' in cu.user));

  r = await fetch(BASE + '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'torabi', password: '123' }),
  });
  check('new user login', r.ok);

  r = await fetch(BASE + '/api/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'dup', username: 'torabi', password: '123', role: 'WAREHOUSE' }),
  });
  check('duplicate username rejected', r.status === 409, 'status=' + r.status);

  r = await fetch(BASE + '/api/users/' + cu.user.id, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: '456' }),
  });
  check('update user', r.ok);

  r = await fetch(BASE + '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'torabi', password: '456' }),
  });
  check('password change works', r.ok);

  r = await fetch(BASE + '/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'torabi', password: '123' }),
  });
  check('old password rejected', r.status === 401);

  r = await fetch(BASE + '/api/data/hacked', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ value: 1 }),
  });
  check('unknown collection rejected', r.status === 404);

  r = await fetch(BASE + '/..%2f..%2fpackage.json');
  const txt = await r.text();
  check('path traversal blocked', !txt.includes('"dependencies"'), 'len=' + txt.length);

  console.log(results.join('\n'));
  console.log('\nFAILED: ' + results.filter((x) => x.startsWith('FAIL')).length);
}

main().catch((e) => {
  console.error('TEST CRASH', e);
  process.exit(1);
});
