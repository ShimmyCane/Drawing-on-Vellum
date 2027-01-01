// What is kept on this device, the hard cases: equal times, dates that are not dates, a record with no id, two copies
// in one save, and the outbox's count after all kinds of saving. On the store in memory and on a small made-up IndexedDB.
// Run: node tests/test_device_more.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/data/device.js'); require('../js/core/records.js');
const T = (n) => new Date(1.8e12 + n * 1000).toISOString();
const rec = (id, n, more) => Object.assign({ id, project: 'p', sheet: 's', kind: 'ink', updated: T(n) }, more);
const items = (...records) => records.map((record) => ({ table: 'items', record }));

// A very small IndexedDB, as in tests/test_sync.js: records copied in and out, as the browser does.
function fakeIdb() {
  const stores = new Map();
  const later = (fn) => { const r = {}; queueMicrotask(() => { r.result = fn(); if (r.onsuccess) r.onsuccess(); }); return r; };
  const out = (list) => list.map((v) => structuredClone(v));
  function store(name) {
    const { rows, keyPath, indexes } = stores.get(name), where = (i, v) => [...rows].filter(([, r]) => indexes.has(i) && r[i] === v);
    return {
      keyPath,
      get: (k) => later(() => (rows.has(k) ? out([rows.get(k)])[0] : undefined)),
      getAll: () => later(() => out([...rows.values()])), getAllKeys: () => later(() => [...rows.keys()]),
      put: (v, k) => { rows.set(keyPath ? v[keyPath] : k, structuredClone(v)); }, delete: (k) => { rows.delete(k); },
      index: (i) => ({ getAll: (v) => later(() => out(where(i, v).map(([, r]) => r))), count: (v) => later(() => where(i, v).length),
        getAllKeys: (v) => later(() => where(i, v).map(([k]) => k)) }),
    };
  }
  const db = {
    createObjectStore: (name, o) => { const indexes = new Set(); stores.set(name, { rows: new Map(), keyPath: o && o.keyPath, indexes }); return { createIndex: (i) => indexes.add(i) }; },
    transaction: () => { const t = { objectStore: store }; setTimeout(() => t.oncomplete(), 0); return t; },
    close() {},
  };
  return { open: () => { const r = { result: db }; queueMicrotask(() => { r.onupgradeneeded(); r.onsuccess(); }); return r; } };
}
// Each case runs on both stores.
const both = (name, fn) => {
  for (const [kind, idb] of [['memory', () => null], ['IndexedDB', fakeIdb]]) {
    test(`${name} (${kind})`, async () => { const d = V.createDevice({ idb: idb(), name: 'test' }); await d.open(); await fn(d); });
  }
};

test('with no IndexedDB it works from memory, and says so', async () => {
  const d = V.createDevice({ idb: null });
  assert.strictEqual(await d.open(), false);
  assert.strictEqual(d.ok, false);
  await d.save(items(rec('a', 1)));
  assert.strictEqual((await d.get('items', 'a')).updated, T(1));
});
both('equal times: the copy here stays, unless the other is a deletion', async (d) => {
  await d.save(items(rec('a', 5, { text: 'mine' })));
  let got = await d.receive(items(rec('a', 5, { text: 'theirs' })));
  assert.deepStrictEqual(got.taken, []);
  assert.strictEqual((await d.get('items', 'a')).text, 'mine');
  assert.strictEqual(await d.count(), 1, 'still waits to be sent');
  got = await d.save(items(rec('a', 5, { text: 'again' })));
  assert.deepStrictEqual(got.taken, [], 'the same time is the same record: saved once');
  got = await d.receive(items(rec('a', 5, { deleted: true })));
  assert.strictEqual(got.taken.length, 1, 'a tie goes to the deletion');
  assert.ok((await d.get('items', 'a')).deleted);
  assert.strictEqual(await d.count(), 0, 'and the database has it already');
  await d.save(items(rec('b', 5, { deleted: true })));
  got = await d.receive(items(rec('b', 5, { text: 'alive' })));
  assert.deepStrictEqual(got.taken, []);
  assert.ok(got.newer[0].record.deleted, 'the deletion here is given back as the copy that stands');
  assert.ok((await d.get('items', 'b')).deleted, 'a deletion here is not undone by a live copy of the same moment');
  assert.strictEqual(await d.count(), 1);
});
both('dates that are not dates: any real date is later', async (d) => {
  await d.save(items(rec('a', 5)));
  let got = await d.receive(items(rec('a', 0, { updated: 'garbage', text: 'x' })));
  assert.deepStrictEqual(got.taken, []);
  assert.strictEqual(got.newer[0].record.updated, T(5), 'the later one here is given back');
  await d.save(items(rec('b', 0, { updated: 'not a date' })));
  got = await d.receive(items(rec('b', 1)));
  assert.strictEqual(got.taken.length, 1);
  assert.strictEqual(await d.count(), 1, 'a takes no outbox mark from b');
  await d.save(items(rec('c', 0, { updated: undefined })));
  assert.strictEqual((await d.receive(items(rec('c', 1)))).taken.length, 1, 'no date at all');
  assert.strictEqual((await d.get('items', 'c')).updated, T(1));
});
both('a record with no id is not kept, and does not stop the others', async (d) => {
  const got = await d.save([{ table: 'items', record: rec(undefined, 1) }, { table: 'items', record: null }, { table: 'items', record: rec('', 1) },
    { table: 'items', record: rec('a', 1) }]);
  assert.deepStrictEqual(got.taken.map((e) => e.record.id), ['a']);
  assert.strictEqual(await d.get('items', 'undefined'), null);
  assert.deepStrictEqual((await d.waiting()).map((e) => e.key), ['items/a']);
  assert.deepStrictEqual((await d.receive([{ table: 'items', record: { updated: T(2) } }])).taken, []);
});
both('two copies of one record in one save: the later one is kept, in whichever order they came', async (d) => {
  await d.save(items(rec('a', 9, { text: 'late' }), rec('a', 5, { text: 'early' })));
  assert.strictEqual((await d.get('items', 'a')).text, 'late');
  await d.receive(items(rec('b', 5, { text: 'early' }), rec('b', 9, { text: 'late' })));
  assert.strictEqual((await d.get('items', 'b')).text, 'late');
  assert.strictEqual(await d.count(), 1);
});
both('the outbox count is the count of the list, after saves, receipts, sends, refusals and a forgotten project', async (d) => {
  const check = async (what) => {
    const list = await d.waiting();
    assert.strictEqual(await d.count(), list.length, `count: ${what}`);
    assert.strictEqual(await d.waitingCount(), list.filter((e) => e.table !== 'usage').length, `waitingCount: ${what}`);
  };
  await d.save(items(...Array.from({ length: 30 }, (_, i) => rec(`i${i}`, i))));
  await d.save([{ table: 'usage', record: rec('u1', 1) }, { table: 'sheets', record: rec('s1', 1) }, { table: 'items', record: rec('q1', 1, { project: 'q' }) }]);
  await check('saved');
  await d.receive(items(rec('i0', 100), rec('i1', 0), rec('there', 1)));
  await check('received, one newer and one older');
  const list = await d.waiting();
  await d.sent(list.filter((e) => ['i2', 'i3', 'u1'].includes(e.record.id)));
  await d.save(items(rec('i4', 200)));
  await d.sent(list.filter((e) => e.record.id === 'i4'));
  await check('sent, one changed meanwhile');
  await d.refused(list.filter((e) => ['i5', 'i6'].includes(e.record.id)), 'no', 1);
  await check('refused');
  const [five] = (await d.waiting()).filter((e) => e.record.id === 'i5');
  assert.deepStrictEqual(five.refused, { why: 'no', at: 1 });
  await d.sent([five]);
  assert.strictEqual(((await d.waiting()).find((e) => e.record.id === 'i5')), undefined, 'sent at last: no mark left');
  assert.strictEqual((await d.get('items', 'i5')).id, 'i5');
  await d.forget('q');
  await check('a project forgotten');
  assert.strictEqual(await d.waitingCount(), 27, '32 made here, less i0 (newer from there), i2, i3 and i5 (sent) and q1 (forgotten)');
});
both('a refusal of a copy that changed meanwhile is not marked on the newer one', async (d) => {
  await d.save(items(rec('a', 1)));
  const list = await d.waiting();
  await d.save(items(rec('a', 2)));
  await d.refused(list, 'no', 1);
  assert.strictEqual((await d.waiting())[0].refused, undefined);
  await d.sent([{ key: 'items/nothing', record: rec('nothing', 1) }]);
  assert.strictEqual(await d.count(), 1, 'a send of something not here changes nothing');
});
both('forget keeps the project\'s own mark and the other projects', async (d) => {
  await d.save([{ table: 'projects', record: rec('p', 1, { project: undefined }) }, { table: 'media', record: rec('m', 1) }].concat(items(rec('a', 1), rec('b', 1, { project: 'other' }))));
  await d.putFile('m', 'sound'); await d.putFile('keep', 'picture');
  await d.forget('p');
  assert.ok(await d.get('projects', 'p'));
  assert.strictEqual(await d.get('items', 'a'), null);
  assert.ok(await d.get('items', 'b'));
  assert.deepStrictEqual([await d.file('m'), await d.file('keep')], [null, 'picture']);
});
both('a project\'s records come with the deleted ones, and preferences are taken away by undefined', async (d) => {
  await d.save(items(rec('a', 1), rec('b', 1, { deleted: true }), rec('c', 1, { project: 'other' })).concat([{ table: 'usage', record: rec('u', 1) }]));
  const got = await d.project('p');
  assert.deepStrictEqual(Object.keys(got).sort(), V.records.IN_PROJECT.slice().sort());
  assert.deepStrictEqual(got.items.map((r) => r.id).sort(), ['a', 'b']);
  await d.setPref('x', 1); await d.setPref('y', { deep: [1] });
  await d.setPref('x', undefined);
  assert.deepStrictEqual(await d.prefs(), { y: { deep: [1] } });
  await d.erase();
  assert.deepStrictEqual([await d.count(), await d.prefs(), await d.get('items', 'a')], [0, {}, null]);
});
