// Sheets that lie on each other: every stack at once, and print sets with no pages. Run: node tests/test_sheets.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/sheets.js');
const S = V.sheets;

// A made-up table: loose sheets, stacks, traces on a missing or archived base, a trace on a trace, equal heights.
function layout(seed, n) {
  let x = seed;
  const rand = () => ((x = (x * 16807) % 2147483647) / 2147483647), pick = (list) => list[Math.floor(rand() * list.length)];
  const list = [];
  for (let i = 0; i < n; i++) {
    const s = { id: `s${i}`, kind: pick(['sketch', 'plan', 'view', 'prints']), z: Math.floor(rand() * 5), x: 0, y: 0, w: 640, h: 460 };
    const r = rand();
    if (r < 0.45 && list.length) s.liesOn = pick(list).id;
    else if (r < 0.5) s.liesOn = 'not-there';
    if (rand() < 0.1) s.archived = true;
    if (rand() < 0.05) s.deleted = true;
    list.push(s);
  }
  return list;
}
test('every stack at once is what stack() gives for each sheet', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const list = layout(seed, 5 + seed), all = S.stacks(list);
    assert.strictEqual(all.size, list.length);
    for (const s of list) {
      const one = S.stack(list, s), got = all.get(s);
      assert.strictEqual(got.length, one.length, `seed ${seed}, ${s.id}`);
      got.forEach((q, i) => assert.strictEqual(q, one[i], `seed ${seed}, ${s.id}, place ${i}`));
    }
  }
});
test('a stack is one array, shared by the sheets in it', () => {
  const list = [{ id: 'b', z: 1 }, { id: 't2', z: 3, liesOn: 'b' }, { id: 't1', z: 2, liesOn: 'b' }, { id: 'c', z: 1 }];
  const all = S.stacks(list);
  assert.deepStrictEqual(all.get(list[1]).map((s) => s.id), ['b', 't1', 't2']);
  assert.strictEqual(all.get(list[0]), all.get(list[2]));
  assert.deepStrictEqual(all.get(list[3]).map((s) => s.id), ['c']);
  assert.strictEqual(S.stacks([]).size, 0);
});
test('a print set with no pages shows no page, and hides its traces without breaking', () => {
  const list = [{ id: 'b', set: { pages: [] } }, { id: 't', page: 'p', liesOn: 'b' }, { id: 'c' }];
  assert.strictEqual(S.pageOf(list[0]), null);
  assert.strictEqual(S.pageOf({ id: 'x', set: {} }), null);
  assert.deepStrictEqual(S.visible(list).map((s) => s.id), ['b', 'c']);
  const one = { id: 'b', set: { at: 5, pages: [{ id: 'p0' }, { id: 'p1' }] } };
  assert.strictEqual(S.pageOf(one).id, 'p1', 'a page past the end is the last');
  assert.deepStrictEqual(S.visible([one, { id: 't', page: 'p1', liesOn: 'b' }, { id: 'u', page: 'p0', liesOn: 'b' }]).map((s) => s.id), ['b', 't']);
});
