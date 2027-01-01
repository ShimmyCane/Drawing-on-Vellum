// The outbox and the rules of saving, on a device in memory and a made-up database. Run: node tests/test_sync.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/data/device.js'); require('../js/data/sync.js');
const T = (n) => new Date(1.8e12 + n * 1000).toISOString();
const rec = (id, n, more) => Object.assign({ id, project: 'p', sheet: 's', kind: 'ink', updated: T(n) }, more);
const fail = (why, status) => Object.assign(new Error(why), { why, status });
async function bench(o) {
  const b = { clock: 1.8e12, timers: [], sent: [], calls: 0, rows: new Map(), refuse: () => null };
  const device = b.device = V.createDevice({ idb: null });
  await device.open();
  const cloud = {
    signedIn: () => b.signed !== false,
    async upsert(table, rows) { b.calls++; const err = b.refuse(table, rows); if (err) throw err; for (const r of rows) { b.rows.set(`${table}/${r.id}`, Object.assign({}, r, { synced_at: new Date(b.clock).toISOString() })); b.sent.push(r.id); } },
    async changes(table, since, take) { if (b.offline) throw fail('offline'); b.calls++; const rows = [...b.rows].filter(([k, r]) => k.startsWith(`${table}/`) && r.synced_at > since).map(([, r]) => r); await take(rows, rows.length ? rows[rows.length - 1].synced_at : ''); },
  };
  b.sync = V.createSync(Object.assign({ device, cloud, take: (t, records) => device.receive(records.map((record) => ({ table: t, record }))), told() {}, now: () => b.clock,
    wait: (fn, ms) => { const t = { fn, at: b.clock + ms }; b.timers.push(t); return t; }, stop: (t) => { b.timers = b.timers.filter((q) => q !== t); } }, o));
  b.pass = async (ms) => { b.clock += ms; for (const t of b.timers.filter((q) => q.at <= b.clock)) { b.timers = b.timers.filter((q) => q !== t); t.fn(); await b.sync.run(false); } };
  return b;
}
const put = (b, ...records) => b.device.save(records.map((record) => ({ table: 'items', record })));

test('the later copy stays, whichever came first; what was changed here waits', async () => {
  const b = await bench();
  await put(b, rec('a', 5)); await b.device.receive([{ table: 'items', record: rec('a', 3) }]);
  assert.strictEqual((await b.device.get('items', 'a')).updated, T(5));
  assert.strictEqual(await b.device.count(), 1);
  await b.device.receive([{ table: 'items', record: rec('a', 9) }]);
  assert.strictEqual(await b.device.count(), 0, 'a later one from elsewhere takes its place, and there is nothing to send');
});
test('sent three seconds after the last change, and no later than a minute after the first', async () => {
  const b = await bench();
  await b.sync.run(false);
  await put(b, rec('a', 1)); b.sync.changed();
  await b.pass(2000); assert.deepStrictEqual(b.sent, []);
  await b.pass(1500); assert.deepStrictEqual(b.sent, ['a']);
  for (let i = 0; i < 40 && b.sent.length < 2; i++) { await put(b, rec('b', 10 + i)); b.sync.changed(); await b.pass(2000); }
  assert.ok(b.sent.length === 2 && b.clock < 1.8e12 + 70000, 'someone who never stops drawing is saved too');
});
test('nothing is asked of the database when signed out', async () => {
  const b = await bench(); b.signed = false;
  await put(b, rec('a', 1)); b.sync.changed(); await b.sync.run(true); await b.sync.tick();
  assert.strictEqual(b.calls + b.timers.length, 0);
});
test('one bad row is set aside with the reason, and the rest go', async () => {
  const b = await bench(); b.refuse = (t, rows) => (rows.some((r) => r.id === 'bad') ? fail('refused', 400) : null);
  await put(b, ...Array.from({ length: 30 }, (_, i) => rec(i === 17 ? 'bad' : `i${i}`, i)));
  assert.strictEqual(await b.sync.run(true), true);
  assert.strictEqual(b.sent.length, 29);
  assert.deepStrictEqual(b.sync.state.refused.map((r) => r.count), [1]);
  assert.strictEqual(await b.device.count(), 1, 'it is still here, waiting');
  b.refuse = () => null; await b.sync.run(true);
  assert.strictEqual(await b.device.count(), 0);
});
test('a table that is closed does not hold up the others', async () => {
  const b = await bench(); b.refuse = (t) => (t === 'vl2_sheets' ? fail('refused', 403) : null);
  await b.device.save([{ table: 'sheets', record: rec('s', 1) }]); await put(b, rec('a', 1));
  await b.sync.run(true);
  assert.deepStrictEqual(b.sent, ['a']);
});
test('offline: it waits and tries again, less and less often', async () => {
  const b = await bench(); b.offline = true;
  await put(b, rec('a', 1)); b.sync.changed();
  await b.pass(3000);
  assert.ok(b.sync.state.error); assert.strictEqual(b.timers[0].at - b.clock, 5000);
  await b.pass(5000); assert.strictEqual(b.timers[0].at - b.clock, 10000);
  b.offline = false; await b.pass(10000);
  assert.deepStrictEqual([b.sent, b.sync.state.error], [['a'], '']);
});
test('changed again while it was being sent: it still waits', async () => {
  const b = await bench(); await put(b, rec('a', 1));
  const [was] = await b.device.waiting(); await put(b, rec('a', 2)); await b.device.sent([was]);
  assert.strictEqual(await b.device.count(), 1);
});
test('lots are small enough to arrive', () => {
  const big = Array.from({ length: 1200 }, (_, i) => ({ record: rec(`i${i}`, 1) })), fat = [1, 2, 3].map(() => ({ record: { text: 'x'.repeat(1e6) } }));
  assert.deepStrictEqual(V.syncRules.lots(big).map((l) => l.length), [500, 500, 200]);
  assert.strictEqual(V.syncRules.lots(fat).length, 3);
});

// A very small IndexedDB, enough for device.js. It counts the records it reads back, as the browser copies each one out.
function fakeIdb() {
  const stores = new Map(), read = { records: 0 };
  const later = (fn) => { const r = {}; queueMicrotask(() => { r.result = fn(); if (r.onsuccess) r.onsuccess(); }); return r; };
  const out = (name, list) => { if (name === 'records') read.records += list.length; return list.map((v) => structuredClone(v)); };
  function store(name) {
    const { rows, keyPath, indexes } = stores.get(name), where = (i, v) => [...rows].filter(([, r]) => indexes.has(i) && r[i] === v);
    return {
      keyPath,
      get: (k) => later(() => (rows.has(k) ? out(name, [rows.get(k)])[0] : undefined)),
      getAll: () => later(() => out(name, [...rows.values()])), getAllKeys: () => later(() => [...rows.keys()]),
      put: (v, k) => { rows.set(keyPath ? v[keyPath] : k, structuredClone(v)); }, delete: (k) => { rows.delete(k); },
      index: (i) => ({ getAll: (v) => later(() => out(name, where(i, v).map(([, r]) => r))), count: (v) => later(() => where(i, v).length),
        getAllKeys: (v) => later(() => where(i, v).map(([k]) => k)) }),
    };
  }
  const db = {
    createObjectStore: (name, o) => {
      const indexes = new Set();
      stores.set(name, { rows: new Map(), keyPath: o && o.keyPath, indexes });
      return { createIndex: (i) => indexes.add(i) };
    },
    transaction: (name) => { const t = { objectStore: store }; setTimeout(() => t.oncomplete(), 0); return t; },
    close() {},
  };
  return { read, open: () => { const r = { result: db }; queueMicrotask(() => { r.onupgradeneeded(); r.onsuccess(); }); return r; } };
}
test('the changes waiting are counted from their keys alone, usage rows left out, as the full list would count them', async () => {
  for (const idb of [fakeIdb(), null]) {
    const device = V.createDevice({ idb, name: 'test' });
    await device.open();
    const many = Array.from({ length: 50 }, (_, i) => ({ table: 'items', record: rec(`i${i}`, i) }));
    await device.save(many.concat([{ table: 'usage', record: rec('u1', 1) }, { table: 'sheets', record: rec('s1', 1) }]));
    await device.receive([{ table: 'items', record: rec('from-there', 1) }]);
    await device.sent([{ key: 'items/i0', record: rec('i0', 0) }]);
    const before = idb && idb.read.records, n = await device.waitingCount();
    if (idb) assert.strictEqual(idb.read.records, before, 'no record is read to count them');
    assert.strictEqual(n, (await device.waiting()).filter((e) => e.table !== 'usage').length);
    assert.strictEqual(n, 50);
  }
});
test('a big project waits for a longer pause, and still sends within a minute', async () => {
  const { pause, MOST } = V.syncRules;
  assert.deepStrictEqual([0, 1, MOST, MOST + 1, 3 * MOST, 100 * MOST, NaN].map(pause), [3000, 3000, 3000, 4000, 5000, 10000, 3000]);
  const b = await bench();
  await b.sync.run(false);
  b.sync.sized(3 * MOST);
  await put(b, rec('a', 1)); b.sync.changed();
  await b.pass(4000); assert.deepStrictEqual(b.sent, [], 'three lots waiting: 5 s of quiet first');
  await b.pass(1500); assert.deepStrictEqual(b.sent, ['a']);
  for (let i = 0; i < 40 && b.sent.length < 2; i++) { await put(b, rec('b', 10 + i)); b.sync.sized(100 * MOST); b.sync.changed(); await b.pass(5000); }
  assert.ok(b.sent.length === 2 && b.clock < 1.8e12 + 80000, 'someone who never stops drawing on a big project is saved too');
});
