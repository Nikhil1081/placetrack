// Integration tests: real HTTP requests against a real PostgreSQL test database.
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import { createApp } from '../src/app.js';
import { closeDatabase, connectDatabase, pool } from '../src/config/db.js';

const uri = process.env.TEST_DATABASE_URL ?? 'postgresql://postgres@127.0.0.1:5432/placetrack_test';
const config = { jwtSecret: 'test-secret-that-is-at-least-32-characters', clientOrigin: '*' };
let server;
let base;

async function api(path, { method = 'GET', token, body, raw } = {}) {
  const response = await fetch(`${base}/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: raw ?? (body && JSON.stringify(body)),
  });
  const data = response.status === 204 ? null : await response.json();
  return { status: response.status, data };
}

async function signUp(email) {
  const { data } = await api('/auth/register', {
    method: 'POST',
    body: { name: 'Test User', email, password: 'password123' },
  });
  return data.token;
}

const add = (token, body) =>
  api('/applications', { method: 'POST', token, body: { company: 'Acme', role: 'Intern', ...body } });

before(async () => {
  // Tables are emptied, so refuse anything that is not clearly a test database.
  assert.match(uri, /_test($|\?)/, 'TEST_DATABASE_URL must name a database ending in _test');
  await connectDatabase(uri);
  server = createApp(config).listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
  await pool.query('TRUNCATE users CASCADE');
});

after(async () => {
  await pool.query('TRUNCATE users CASCADE');
  server.close();
  await closeDatabase();
});

describe('authentication', () => {
  test('registers, hashes the password and signs in', async () => {
    await signUp('a@example.com');
    const { rows } = await pool.query("SELECT password_hash FROM users WHERE email = 'a@example.com'");
    assert.notEqual(rows[0].password_hash, 'password123');
    assert.match(rows[0].password_hash, /^\$2[aby]\$12\$/);

    const login = await api('/auth/login', {
      method: 'POST',
      body: { email: 'A@Example.com ', password: 'password123' },
    });
    assert.equal(login.status, 200);
    const me = await api('/auth/me', { token: login.data.token });
    assert.equal(me.data.user.email, 'a@example.com');
    assert.equal(me.data.user.password_hash, undefined);
  });

  test('rejects duplicate email, wrong password and weak input', async () => {
    await signUp('a@example.com');
    const duplicate = await api('/auth/register', {
      method: 'POST',
      body: { name: 'B', email: 'a@example.com', password: 'password123' },
    });
    assert.equal(duplicate.status, 409);

    const wrong = await api('/auth/login', {
      method: 'POST',
      body: { email: 'a@example.com', password: 'nope' },
    });
    assert.equal(wrong.status, 401);

    const weak = await api('/auth/register', {
      method: 'POST',
      body: { name: '', email: 'bad', password: '1' },
    });
    assert.equal(weak.status, 400);
    assert.deepEqual(weak.data.details.map((d) => d.field).sort(), ['email', 'name', 'password']);
  });

  test('blocks requests without a valid token', async () => {
    assert.equal((await api('/applications')).status, 401);
    assert.equal((await api('/applications', { token: 'forged' })).status, 401);
  });
});

describe('applications', () => {
  test('creates, updates, records status history and deletes', async () => {
    const token = await signUp('a@example.com');
    const created = await add(token, { notes: 'keep me', nextDate: '2026-12-20' });
    assert.equal(created.status, 201);
    assert.equal(created.data.status, 'Saved');

    const id = created.data.id;
    const updated = await api(`/applications/${id}`, {
      method: 'PATCH',
      token,
      body: { status: 'Applied' },
    });
    assert.equal(updated.data.notes, 'keep me');
    assert.equal(updated.data.nextDate, '2026-12-20');
    assert.deepEqual(updated.data.history.map((h) => h.status), ['Saved', 'Applied']);

    assert.equal((await api(`/applications/${id}`, { method: 'DELETE', token })).status, 204);
    assert.equal((await api('/applications', { token })).data.total, 0);
  });

  test('keeps each user away from other users\' records', async () => {
    const owner = await signUp('a@example.com');
    const other = await signUp('b@example.com');
    const { data } = await add(owner);

    assert.equal((await api('/applications', { token: other })).data.total, 0);
    const patch = await api(`/applications/${data.id}`, {
      method: 'PATCH',
      token: other,
      body: { company: 'Hijack' },
    });
    assert.equal(patch.status, 404);
    const removal = await api(`/applications/${data.id}`, { method: 'DELETE', token: other });
    assert.equal(removal.status, 404);
  });

  test('rejects invalid data with clear errors', async () => {
    const token = await signUp('a@example.com');
    const bad = [
      { company: '   ' },
      { status: 'Hired' },
      { nextDate: '2026-02-30' },
      { link: 'javascript:alert(1)' },
      { company: { $ne: null } },
      { notes: 5 },
    ];
    for (const body of bad) {
      assert.equal((await add(token, body)).status, 400, JSON.stringify(body));
    }
    const notJson = await api('/applications', { method: 'POST', token, raw: '{oops' });
    assert.equal(notJson.status, 400);
    const badId = await api('/applications/123', { method: 'DELETE', token });
    assert.equal(badId.status, 404);
  });

  test('rejects unknown fields in updates without changing the record', async () => {
    const token = await signUp('a@example.com');
    const { data } = await add(token);

    const patch = await api(`/applications/${data.id}`, {
      method: 'PATCH',
      token,
      body: { company: 'Changed', compnay: 'Typo' },
    });
    assert.equal(patch.status, 400);

    const list = await api('/applications', { token });
    assert.equal(list.data.items[0].company, 'Acme');
  });

  test('searches, filters, sorts and paginates', async () => {
    const token = await signUp('a@example.com');
    await add(token, { company: 'zeta', nextDate: '2026-12-25' });
    await add(token, { company: 'Alpha (India)', status: 'Applied' });
    await add(token, { company: 'beta', nextDate: '2026-12-18' });

    const names = async (query) =>
      (await api(`/applications?${query}`, { token })).data.items.map((i) => i.company);

    assert.deepEqual(await names('sort=company'), ['Alpha (India)', 'beta', 'zeta']);
    assert.deepEqual(await names('sort=date'), ['beta', 'zeta', 'Alpha (India)']);
    assert.deepEqual(await names('status=Applied'), ['Alpha (India)']);
    assert.deepEqual(await names('search=(india'), ['Alpha (India)']);
    assert.deepEqual(await names('sort=company&limit=2&page=2'), ['zeta']);
    assert.equal((await api('/applications?limit=1000', { token })).status, 400);
  });

  test('summarises counts, upcoming and overdue dates', async () => {
    const token = await signUp('a@example.com');
    await add(token, { company: 'Today', nextDate: '2026-12-17' });
    await add(token, { company: 'Week', nextDate: '2026-12-24' });
    await add(token, { company: 'Later', nextDate: '2026-12-25' });
    await add(token, { company: 'Late', nextDate: '2026-12-16' });
    await add(token, { company: 'Closed', nextDate: '2026-12-16', status: 'Rejected' });
    await add(token, { company: 'NoDate' });

    const { data } = await api('/applications/stats?today=2026-12-17', { token });
    assert.equal(data.total, 6);
    assert.equal(data.byStatus.Saved, 5);
    assert.equal(data.byStatus.Rejected, 1);
    assert.deepEqual(data.upcoming.map((u) => u.company), ['Today', 'Week']);
    assert.equal(data.overdue, 1);
  });
});

describe('database behaviour', () => {
  test('clears a date, and treats LIKE characters in search literally', async () => {
    const token = await signUp('a@example.com');
    const { data } = await add(token, { company: '100%_Match', nextDate: '2026-12-20' });
    await add(token, { company: 'Other' });

    const cleared = await api(`/applications/${data.id}`, { method: 'PATCH', token, body: { nextDate: '' } });
    assert.equal(cleared.data.nextDate, '');
    const found = await api('/applications?search=%25_', { token });
    assert.deepEqual(found.data.items.map((i) => i.company), ['100%_Match']);
  });

  test('deleting an account\'s data cascades to status history', async () => {
    const token = await signUp('a@example.com');
    const { data } = await add(token);
    await api(`/applications/${data.id}`, { method: 'PATCH', token, body: { status: 'Offer' } });
    await api(`/applications/${data.id}`, { method: 'DELETE', token });
    const { rows } = await pool.query('SELECT count(*)::int AS n FROM application_history');
    assert.equal(rows[0].n, 0);
  });
});
