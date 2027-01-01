// Syncing, the hard cases: no connection, a bad row, a closed table, big lots, deletions, the pull's overlap, a change
// made while a push is on its way, signed out, signing in, the pause, and a clock that is wrong.
// The real sync.js and cloud.js, a device in memory, and a made-up database behind a made-up fetch. Run: node tests/test_sync_more.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/data/device.js');
require('../js/state/events.js'); require('../js/data/sync.js'); require('../js/data/cloud.js');
const START = Date.parse('2027-01-01T00:00:00Z'), MIN = 60000;
const T = (n) => new Date(START - 1e8 + n * 1000).toISOString();
const rec = (id, n, more) => Object.assign({ id, project: 'p', sheet: 's', kind: 'ink', updated: T(n) }, more);
const drain = () => new Promise((yes) => setImmediate(yes));
const reply = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => (body === undefined ? {} : body), blob: async () => null });

// A database that answers as PostgREST would: upserts stamp synced_at with the database's own clock; reads filter by
// synced_at=gte., order by synced_at then id, and give a page of at most 1000 rows.
function database(clock) {
  const s = { rows: new Map(), asked: [], stored: [], offline: false, refuse: () => 0, during: null };
  const table = (name) => s.rows.get(name) || s.rows.set(name, new Map()).get(name);
  s.stamp = () => new Date(clock()).toISOString();
  s.add = (name, row, at) => table(name).set(row.id, Object.assign({}, row, { synced_at: at || s.stamp() }));
  s.posts = (name) => s.asked.filter((q) => q.method === 'POST' && (!name || q.table === name));
  s.fetch = async (url, init) => {
    const u = new URL(url), method = (init && init.method) || 'GET', name = u.pathname.split('/').pop();
    const q = { method, table: name, at: clock(), query: u.searchParams, rows: method === 'POST' ? JSON.parse(init.body) : null, size: init && init.body ? init.body.length : 0 };
    s.asked.push(q);
    if (s.offline) throw new TypeError('Failed to fetch');
    if (u.pathname.startsWith('/auth/')) return reply(200, { access_token: 'a2', refresh_token: 'r2' });
    if (method === 'POST') {
      if (s.during) await s.during(q);
      if (s.offline) throw new TypeError('Failed to fetch');
      const status = s.refuse(name, q.rows);
      if (status) return reply(status, { message: `refused ${status}` });
      for (const r of q.rows) { const was = table(name).get(r.id); if (!was || Date.parse(r.updated_at) >= Date.parse(was.updated_at)) { s.add(name, r); s.stored.push(`${name}:${r.id}`); } }
      return reply(201);
    }
    let rows = [...table(name).values()];
    const gte = u.searchParams.get('synced_at');
    if (gte) rows = rows.filter((r) => r.synced_at >= gte.slice(4));
    rows.sort((a, b) => (a.synced_at < b.synced_at ? -1 : a.synced_at > b.synced_at ? 1 : a.id < b.id ? -1 : 1));
    const from = +u.searchParams.get('offset') || 0;
    return reply(200, rows.slice(from, from + Math.min(+u.searchParams.get('limit') || 1000, 1000)));
  };
  return s;
}
async function bench(o) {
  const opt = Object.assign({ signedIn: true, skew: 0 }, o);
  const b = { clock: START, skew: opt.skew, timers: [] };
  const db = b.db = database(() => b.clock), kept = new Map(opt.signedIn ? [['vl.session', JSON.stringify({ access: 'a', refresh: 'r' })]] : []);
  const storage = { getItem: (k) => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
  const cloud = b.cloud = V.createCloud({ fetch: db.fetch, storage });
  const device = b.device = V.createDevice({ idb: null });
  await device.open();
  b.sync = V.createSync({ device, cloud, told() {}, now: () => b.clock + b.skew,
    take: (t, records) => device.receive(records.map((record) => ({ table: t, record }))),
    wait: (fn, ms) => { const t = { fn, at: b.clock + ms }; b.timers.push(t); return t; }, stop: (t) => { b.timers = b.timers.filter((q) => q !== t); } });
  // Time goes by: each timer fires at its own moment, and what it started finishes before the clock moves on.
  b.pass = async (ms) => {
    const end = b.clock + ms;
    for (;;) {
      const t = b.timers.filter((q) => q.at <= end).sort((x, y) => x.at - y.at)[0];
      if (!t) break;
      b.timers = b.timers.filter((q) => q !== t);
      b.clock = Math.max(b.clock, t.at);
      t.fn();
      await b.settle();
    }
    b.clock = Math.max(b.clock, end);
  };
  b.settle = async () => { for (let i = 0; i < 50; i++) { await drain(); if (!b.sync.state.busy) { await drain(); return; } } };
  b.put = (...records) => device.save(records.map((record) => ({ table: 'items', record })));
  b.draw = async (...records) => { await b.put(...records); b.sync.changed(); };
  return b;
}

// ---------- no connection ----------
test('offline: tried again at 5 s, then less often, never more than a minute apart, however much is drawn', async () => {
  const b = await bench();
  await b.sync.run(false);
  b.db.offline = true;
  const began = b.db.asked.length;
  for (let i = 0; i < 1200; i++) { await b.draw(rec(`i${i}`, i)); await b.pass(500); }   // ten minutes of drawing
  const at = b.db.asked.slice(began).map((q) => q.at), gaps = at.slice(1).map((t, i) => t - at[i]);
  assert.strictEqual(at[0] - START, MIN, 'drawing all the time: the first try is a minute after the first change');
  assert.deepStrictEqual(gaps.slice(0, 6), [5000, 10000, 20000, 40000, 60000, 60000]);
  assert.ok(gaps.every((g) => g <= MIN), `never longer than a minute: ${gaps}`);
  assert.ok(at.length <= 15, `${at.length} tries in ten minutes`);
  assert.ok(b.sync.state.error, 'it says so');
  assert.strictEqual(b.timers.length, 1, 'one try waits, not one for each change');
});
test('back online: the connection coming back sends at once, and the next change waits only the usual pause', async () => {
  const b = await bench();
  await b.sync.run(false);
  b.db.offline = true;
  await b.draw(rec('a', 1)); await b.pass(3000 + 5000 + 10000);
  assert.strictEqual(b.db.posts('vl2_items').length, 3, 'three tries, none through');
  b.db.offline = false;
  b.sync.soon(); await b.pass(0);
  assert.ok(b.db.rows.get('vl2_items').has('a'));
  assert.strictEqual(b.sync.state.error, '');
  await b.draw(rec('b', 2)); await b.pass(2999);
  assert.ok(!b.db.rows.get('vl2_items').has('b'));
  await b.pass(1);
  assert.ok(b.db.rows.get('vl2_items').has('b'), 'the wait for a failing connection is over');
});
test('back online with nothing said: the next try, within a minute, sends it', async () => {
  const b = await bench();
  await b.sync.run(false);
  b.db.offline = true;
  await b.draw(rec('a', 1)); await b.pass(5 * MIN);
  b.db.offline = false;
  await b.pass(MIN);
  assert.ok(b.db.rows.get('vl2_items').has('a'));
  assert.strictEqual(await b.device.count(), 0);
});

// ---------- refused rows and tables ----------
test('one bad row among 1,200: halves are tried down to the one, and the rest are sent', async () => {
  const b = await bench();
  b.db.refuse = (t, rows) => (rows.some((r) => r.id === 'bad') ? 400 : 0);
  await b.put(...Array.from({ length: 1200 }, (_, i) => rec(i === 777 ? 'bad' : `i${i}`, i)));
  assert.strictEqual(await b.sync.run(true), true, 'a bad row is no failure of the round');
  assert.strictEqual(b.db.rows.get('vl2_items').size, 1199);
  assert.ok(b.db.posts('vl2_items').length <= 25, `${b.db.posts('vl2_items').length} requests`);
  assert.deepStrictEqual(b.sync.state.refused.map((r) => [r.table, r.count]), [['items', 1]]);
  const [left] = await b.device.waiting();
  assert.deepStrictEqual([left.record.id, left.refused.why], ['bad', 'refused 400']);
  const before = b.db.posts('vl2_items').length;
  await b.pass(MIN); await b.sync.run(false);
  assert.strictEqual(b.db.posts('vl2_items').length, before, 'not asked again for ten minutes');
  assert.strictEqual(b.sync.state.refused.length, 1, 'and still said');
  await b.pass(10 * MIN); await b.sync.run(false);
  assert.strictEqual(b.db.posts('vl2_items').length, before + 1, 'then tried again, once');
});
for (const status of [403, 404]) {
  test(`a closed table (${status}) is asked once a round and does not hold up the others`, async () => {
    const b = await bench();
    b.db.refuse = (t) => (t === 'vl2_items' ? status : 0);
    await b.put(...Array.from({ length: 1200 }, (_, i) => rec(`i${i}`, i)));
    await b.device.save([{ table: 'sheets', record: rec('s', 1) }, { table: 'words', record: rec('w', 1) }, { table: 'notes', record: rec('n', 1, { body: 'x', status: 'new' }) }]);
    assert.strictEqual(await b.sync.run(true), true);
    assert.strictEqual(b.db.posts('vl2_items').length, 1, 'no halving of a closed table');
    for (const t of ['vl2_sheets', 'vl2_words', 'vl2_notes']) assert.strictEqual(b.db.rows.get(t).size, 1, t);
    assert.strictEqual(b.sync.state.refused[0].table, 'items');
    await b.sync.run(true);
    assert.strictEqual(b.db.posts('vl2_items').length, 2);
    assert.strictEqual(await b.device.count(), 1200, 'all of it still waits here');
  });
}

// ---------- lots ----------
test('lots: 500 at most, about 1.5 MB at most, and one record bigger than that goes alone', async () => {
  const { lots, MOST } = V.syncRules, e = (n, size) => ({ record: rec(`r${n}`, 1, size ? { text: 'x'.repeat(size) } : null) });
  assert.deepStrictEqual(lots([]), []);
  assert.deepStrictEqual(lots(Array.from({ length: MOST }, (_, i) => e(i))).map((l) => l.length), [MOST]);
  assert.deepStrictEqual(lots(Array.from({ length: MOST + 1 }, (_, i) => e(i))).map((l) => l.length), [MOST, 1]);
  assert.deepStrictEqual(lots(Array.from({ length: 10 }, (_, i) => e(i, 400000))).map((l) => l.length), [3, 3, 3, 1]);
  assert.deepStrictEqual(lots([e(1), e(2, 2e6), e(3)]).map((l) => l.map((q) => q.record.id)), [['r1'], ['r2'], ['r3']]);
  const b = await bench();
  await b.put(...Array.from({ length: 1200 }, (_, i) => rec(`i${i}`, i)));
  await b.sync.run(true);
  assert.deepStrictEqual(b.db.posts('vl2_items').map((q) => q.rows.length), [500, 500, 200]);
  const c = await bench();
  await c.put(...Array.from({ length: 7 }, (_, i) => rec(`f${i}`, i, { pts: 'x'.repeat(i === 3 ? 2e6 : 600000) })));
  await c.sync.run(true);
  const sizes = c.db.posts('vl2_items').map((q) => [q.rows.length, q.size]);
  assert.strictEqual(c.db.rows.get('vl2_items').size, 7);
  assert.ok(sizes.every(([n, size]) => n === 1 || size < 1.6e6), JSON.stringify(sizes));
  assert.ok(sizes.some(([n, size]) => n === 1 && size > 2e6), 'the big one went alone');
});

// ---------- deletions ----------
const gone = (id, more) => rec(id, 50, Object.assign({ deleted: true }, more));
test('a deleted sheet or project is sent after what was in it', async () => {
  const b = await bench();
  await b.device.save([
    { table: 'projects', record: gone('p-old', { project: undefined }) }, { table: 'projects', record: rec('p', 1, { name: 'Kite' }) },
    { table: 'sheets', record: gone('s-old') }, { table: 'sheets', record: rec('s', 1) },
    { table: 'items', record: gone('i-old', { sheet: 's-old' }) }, { table: 'items', record: rec('i', 1) }, { table: 'words', record: gone('w-old', { sheet: 's-old' }) },
  ]);
  await b.sync.run(true);
  const order = b.db.posts().map((q) => `${q.table}:${q.rows.map((r) => r.id).sort()}`);
  assert.deepStrictEqual(order, ['vl2_projects:p', 'vl2_sheets:s', 'vl2_items:i,i-old', 'vl2_words:w-old', 'vl2_sheets:s-old', 'vl2_projects:p-old']);
});
test('the connection lost in the middle: a sheet\'s deletion is not sent before all that was in it', async () => {
  const b = await bench();
  await b.device.save([{ table: 'sheets', record: gone('s') }].concat(Array.from({ length: 1200 }, (_, i) => ({ table: 'items', record: gone(`i${i}`) }))));
  let lots = 0;
  b.db.during = (q) => { if (q.table === 'vl2_items' && ++lots === 2) b.db.offline = true; };
  assert.strictEqual(await b.sync.run(true), false);
  assert.strictEqual(b.db.stored.length, 500, 'one lot went');
  assert.ok(!b.db.stored.includes('vl2_sheets:s'), 'the sheet still stands in the database');
  b.db.offline = false; b.db.during = null;
  assert.strictEqual(await b.sync.run(true), true);
  assert.strictEqual(b.db.rows.get('vl2_items').size, 1200);
  assert.strictEqual(b.db.stored[b.db.stored.length - 1], 'vl2_sheets:s', 'the sheet went last');
});

// ---------- down: the pull ----------
test('the pull reads a minute back from the last row seen: a row at the same moment, or one that landed late, is not lost', async () => {
  const b = await bench();
  b.db.add('vl2_items', Object.assign({ id: 'first', updated_at: T(1), deleted: false, data: {} }));
  await b.sync.run(true);
  const cursor = await b.device.pref('cursor:items');
  assert.strictEqual(cursor, b.db.rows.get('vl2_items').get('first').synced_at, 'the cursor is the database\'s time');
  b.db.add('vl2_items', { id: 'same-moment', updated_at: T(2), deleted: false, data: {} }, cursor);
  b.db.add('vl2_items', { id: 'landed-late', updated_at: T(3), deleted: false, data: {} }, new Date(Date.parse(cursor) - 30000).toISOString());
  await b.pass(MIN); await b.sync.tick();
  const got = await b.device.table('items');
  assert.deepStrictEqual(got.map((r) => r.id).sort(), ['first', 'landed-late', 'same-moment']);
  assert.strictEqual(await b.device.pref('cursor:items'), cursor, 'and the cursor does not go back');
  const asked = b.db.asked.filter((q) => q.method === 'GET' && q.table === 'vl2_items').pop().query.get('synced_at');
  assert.strictEqual(asked, `gte.${new Date(Date.parse(cursor) - MIN).toISOString()}`);
});
test('1,500 rows with one synced_at: the pages of the pull take every one', async () => {
  const b = await bench(), at = b.db.stamp();
  for (let i = 0; i < 700; i++) b.db.add('vl2_items', { id: `a${String(i).padStart(4, '0')}`, updated_at: T(1), deleted: false, data: {} }, new Date(START - 1e6 + i).toISOString());
  for (let i = 0; i < 1500; i++) b.db.add('vl2_items', { id: `b${String(i).padStart(4, '0')}`, updated_at: T(1), deleted: false, data: {} }, at);
  await b.sync.run(true);
  assert.strictEqual((await b.device.table('items')).length, 2200);
  assert.ok(b.db.asked.filter((q) => q.table === 'vl2_items').length < 8, 'and it ends');
});

// ---------- a change while a push is on its way ----------
test('changed here while its push is on the way: the newer copy still waits, and goes by itself', async () => {
  const b = await bench();
  await b.sync.run(false);
  await b.draw(rec('a', 1));
  b.db.during = async (q) => { if (q.table === 'vl2_items' && q.rows[0].updated_at === T(1)) { b.clock += 100; await b.draw(rec('a', 2, { pts: [[1, 1]] })); } };
  await b.pass(3000);
  assert.strictEqual(b.db.rows.get('vl2_items').get('a').updated_at, T(1));
  const [left] = await b.device.waiting();
  assert.strictEqual(left.record.updated, T(2), 'the newer one is not marked as sent');
  await b.pass(3000);
  assert.strictEqual(b.db.rows.get('vl2_items').get('a').updated_at, T(2));
  assert.strictEqual(await b.device.count(), 0);
});

// ---------- signed out, and signing in ----------
test('signed out: nothing at all is asked of the database, whatever is asked of syncing', async () => {
  const b = await bench({ signedIn: false });
  await b.draw(rec('a', 1));
  await b.sync.run(true); await b.sync.run(false); await b.sync.tick(); b.sync.soon(); b.sync.changed();
  await b.pass(10 * MIN);
  assert.deepStrictEqual(b.db.asked, []);
});
test('signing out with a send waiting: the waiting send asks nothing', async () => {
  const b = await bench();
  await b.sync.run(false);
  const before = b.db.asked.length;
  await b.draw(rec('a', 1));
  b.cloud.signOut();
  await b.pass(5 * MIN); await b.sync.tick();
  assert.strictEqual(b.db.asked.length, before);
  assert.strictEqual(await b.device.count(), 1, 'it waits here');
});
test('signing in: fresh() reads every table from the start, and what is only here goes up', async () => {
  const b = await bench();
  b.db.add('vl2_items', { id: 'there', updated_at: T(1), deleted: false, data: {} });
  await b.sync.run(true);
  b.db.add('vl2_items', { id: 'long-ago', updated_at: T(0), deleted: false, data: {} }, new Date(START - 1e7).toISOString());
  await b.put(rec('here', 2));
  await b.pass(10000);
  await b.sync.fresh();
  assert.strictEqual(b.sync.state.pulled, false);
  const began = b.db.asked.length;
  await b.sync.run(false);
  const gets = b.db.asked.slice(began).filter((q) => q.method === 'GET');
  assert.strictEqual(gets.length, Object.keys(V.records.TABLES).length, 'every table, though a minute has not passed');
  assert.ok(gets.every((q) => !q.query.get('synced_at')), 'from the start');
  assert.ok(await b.device.get('items', 'long-ago'), 'a row older than the cursor comes down');
  assert.ok(b.db.rows.get('vl2_items').has('here'));
  assert.strictEqual(b.sync.state.pulled, true);
});

// ---------- the pause ----------
test('the pause, at its limits', () => {
  const { pause, MOST, QUIET, QUIETEST } = V.syncRules;
  const cases = [[-5, QUIET], [undefined, QUIET], ['600', 4000], [MOST, QUIET], [MOST + 1, 4000], [2 * MOST, 4000], [2 * MOST + 1, 5000],
    [8 * MOST, 10000], [8 * MOST + 1, QUIETEST], [Infinity, QUIETEST], ['lots', QUIET]];
  assert.deepStrictEqual(cases.map(([n]) => pause(n)), cases.map(([, ms]) => ms));
});
test('the longest pause never puts the send past a minute after the first change', async () => {
  const b = await bench();
  await b.sync.run(false);
  const first = b.clock;
  for (let i = 0; i < 7; i++) { await b.put(rec('a', 10 + i)); b.sync.sized(100 * V.syncRules.MOST); b.sync.changed(); await b.pass(9000); }
  const [sent] = b.db.posts('vl2_items');
  assert.strictEqual(sent.at - first, MIN, 'a change every 9 s with a 10 s pause: sent at the minute, to the moment');
});

// ---------- a clock that is wrong ----------
test('a device an hour ahead: the cursor is the database\'s time, and pulls still come each minute', async () => {
  const b = await bench({ skew: 3600000 });
  await b.draw(rec('a', 1));
  await b.sync.run(true);
  assert.ok(b.db.rows.get('vl2_items').has('a'));
  b.db.add('vl2_items', { id: 'theirs', updated_at: T(5), deleted: false, data: {} });
  await b.pass(MIN); await b.sync.tick();
  assert.ok(await b.device.get('items', 'theirs'));
  assert.strictEqual(await b.device.pref('cursor:items'), b.db.rows.get('vl2_items').get('theirs').synced_at);
  b.db.add('vl2_items', { id: 'later', updated_at: T(6), deleted: false, data: {} });
  await b.pass(MIN); await b.sync.tick();
  assert.ok(await b.device.get('items', 'later'));
});
test('a clock put back an hour: sends, pulls and retries of a bad row do not stop for that hour', async () => {
  const b = await bench();
  b.db.refuse = (t, rows) => (rows.some((r) => r.id === 'bad') ? 400 : 0);
  await b.put(rec('bad', 1));
  await b.sync.run(true);
  await b.draw(rec('c', 2));
  b.skew = -3600000;
  const first = b.clock;
  for (let i = 0; i < 40 && !b.db.rows.get('vl2_items').has('c'); i++) { await b.draw(rec('c', 10 + i)); await b.pass(2000); }
  assert.ok(b.db.rows.get('vl2_items').has('c') && b.clock - first <= MIN + 2000, `someone drawing all the time is still saved within a minute (${b.clock - first} ms)`);
  b.db.add('vl2_items', { id: 'theirs', updated_at: T(5), deleted: false, data: {} });
  await b.pass(MIN); await b.sync.tick();
  assert.ok(await b.device.get('items', 'theirs'), 'pulled after a minute');
  const tries = b.db.posts('vl2_items').filter((q) => q.rows.some((r) => r.id === 'bad')).length;
  await b.pass(11 * MIN); await b.sync.run(false);
  assert.strictEqual(b.db.posts('vl2_items').filter((q) => q.rows.some((r) => r.id === 'bad')).length, tries + 1, 'the bad row is tried again after ten minutes');
});
