// Sheets and print sets at their edges: stacks on bases that are archived, folded or gone, a sheet on itself or in a
// ring, traces of pages that no longer exist, pages of no size, numbers changed, windows of no size. Run: node tests/test_sheets_more.js
'use strict';
const test = require('node:test'), assert = require('assert');
const V = Object.assign({}, require('../js/core/stacks.js'), require('../js/board/pages.js'));
const S = V.sheets, N = V.numbers, P = V.pages;
const ids = (list) => list.map((s) => s.id);
const sheet = (id, o) => Object.assign(S.make({ kind: 'sketch', number: '' }), { id }, o);
const finite = (win) => ['u0', 'v0', 'w', 'h'].every((k) => Number.isFinite(win[k]));
// stack() and stacks() must always agree, whatever the list holds.
const agree = (list) => { const all = S.stacks(list); for (const s of list) assert.deepStrictEqual(ids(all.get(s)), ids(S.stack(list, s)), s.id); };

test('a sheet on an archived base stands alone, and its base keeps the others', () => {
  const b = sheet('b', { archived: true }), t = sheet('t', { liesOn: 'b', z: 2 }), list = [b, t];
  assert.strictEqual(S.base(list, t), null);
  assert.deepStrictEqual(ids(S.stack(list, t)), ['t']);
  assert.deepStrictEqual(ids(S.visible(list)), ['t'], 'a plain sheet still shows');
  agree(list);
  const trace = sheet('tr', { liesOn: 'b', page: 'p1' });
  assert.deepStrictEqual(ids(S.visible([b, trace])), [], 'a trace on an archived set does not');
});
test('a sheet on a base that is gone stands alone', () => {
  const t = sheet('t', { liesOn: 'not-there' }), u = sheet('u', { liesOn: 't' }), list = [t, u];
  assert.deepStrictEqual(ids(S.stack(list, t)), ['t', 'u']);
  assert.deepStrictEqual(ids(S.visible(list)), ['t', 'u']);
  agree(list);
  assert.deepStrictEqual(ids(S.visible([sheet('tr', { liesOn: 'gone', page: 'p' })])), [], 'a trace with no set under it is hidden');
});
test('a folded base folds what is laid on it, and the fold is shared', () => {
  const b = sheet('b', { folded: true, x: 100, y: 50, z: 1 }), s = sheet('s', { x: 900, z: 2 });
  const [[id, f]] = S.lay([b, s], s, b);
  assert.deepStrictEqual([id, f.folded, f.x, f.y, f.liesOn, f.opacity], ['s', true, 100, 50, 'b', 0.35]);
  const laid = Object.assign({}, s, f), list = [b, laid];
  assert.deepStrictEqual(S.together(list, laid, { folded: false }), [['b', { folded: false }], ['s', { folded: false }]]);
  assert.deepStrictEqual(S.size(b), { w: S.TAB, h: S.BAR });
  assert.deepStrictEqual(S.room(b), { w: b.w, h: b.h + S.BAR }, 'a folded sheet keeps its whole place');
});
test('nothing new is put where a folded sheet would open', () => {
  const folded = sheet('f', { folded: true, x: 0, y: 0 }), spot = S.freeSpot([folded], { w: 640, h: 460 });
  const put = { x: spot.x, y: spot.y, w: 640, h: 460 };
  assert.ok(!S.overlaps(put, folded, S.room), `${JSON.stringify(spot)} lies over the folded sheet`);
  assert.ok(S.overlaps(put, folded, S.room) === false && spot.x >= folded.w, 'it goes to the next place in the row');
});
test('a sheet that says it lies on itself is a stack of one', () => {
  const s = sheet('s', { liesOn: 's' }), list = [s];
  assert.strictEqual(S.base(list, s), null);
  assert.deepStrictEqual(ids(S.stack(list, s)), ['s']);
  assert.deepStrictEqual(S.lay(list, s, s), []);
  assert.deepStrictEqual(S.together(list, s, { x: 3 }), [['s', { x: 3 }]]);
  agree(list);
});
test('sheets that lie on each other in a ring do not hang anything', () => {
  const a = sheet('a', { liesOn: 'c', z: 1 }), b = sheet('b', { liesOn: 'a', z: 2 }), c = sheet('c', { liesOn: 'b', z: 3 }), list = [a, b, c];
  for (const s of list) { assert.ok(S.stack(list, s).length >= 1); assert.strictEqual(S.base(list, s), null); }
  agree(list);
  assert.strictEqual(S.visible(list).length, 3);
  const laid = S.lay(list, a, b), next = list.map((s) => Object.assign({}, s, (laid.find(([id]) => id === s.id) || [])[1]));
  assert.ok(laid.length <= 1, 'only the sheet laid moves'); agree(next);
  assert.ok(Array.isArray(S.raise(list, b)));
  assert.ok(S.together(list, a, { x: 1 }).length >= 1);
  const tree = N.tree(N.order(list), (s) => list.find((q) => q.id === s.liesOn), () => null);
  assert.deepStrictEqual(tree.map((r) => r.item.id).sort(), ['a', 'b', 'c'], 'the Sheets list still shows each once');
  assert.ok(Array.isArray(V.stacks.family(list, a)));
});
test('a trace whose page was taken out of its set is hidden, on every page', () => {
  const set = sheet('s', { kind: 'prints', set: { at: 0, pages: [{ id: 'p1', w: 36, h: 24 }, { id: 'p2', w: 36, h: 24 }] } });
  const gone = sheet('g', { liesOn: 's', page: 'p9' }), here = sheet('h', { liesOn: 's', page: 'p1' }), plain = sheet('k', { liesOn: 's' });
  for (const at of [0, 1]) {
    set.set.at = at;
    assert.deepStrictEqual(ids(S.visible([set, gone, here, plain])), at ? ['s', 'k'] : ['s', 'h', 'k'], `page ${at}`);
  }
  assert.deepStrictEqual(P.traced([set, gone, here], set, () => true), [1], 'a missing page is never counted as traced');
  assert.deepStrictEqual(ids(P.tracesOf([set, gone, here], set, 'p9')), ['g']);
});
test('the page a set shows, for each place it can be at', () => {
  const pages = ['p0', 'p1', 'p2', 'p3'].map((id) => ({ id, w: 11, h: 8.5 })), at = (n) => S.pageOf({ set: { at: n, pages } });
  pages.forEach((p, i) => assert.strictEqual(at(i), p, `page ${i}`));
  assert.deepStrictEqual([at(-3), at(99), at(undefined), at(null), at(NaN), at('2')].map((p) => p.id), ['p0', 'p3', 'p0', 'p0', 'p0', 'p2']);
  assert.strictEqual(at(1.5).id, 'p1', 'a place between pages is the page before');
  assert.strictEqual(S.pageOf({}), null); assert.strictEqual(S.pageOf({ set: null }), null); assert.strictEqual(S.pageOf({ set: { at: 0 } }), null);
});
test('a set with one page shows it, cannot turn, and says no page count', () => {
  const one = S.make({ id: 's', kind: 'prints', w: 900, h: 600, set: { name: 'Site', at: 0, pages: [{ id: 'p', w: 36, h: 24 }] } });
  assert.strictEqual(S.pageOf(one).id, 'p');
  assert.deepStrictEqual([P.turn([one], one, 1), P.turn([one], one, -1), P.turn([one], one, 0)], [[], [], []]);
  assert.strictEqual(P.title(one), 'Site');
  assert.strictEqual(P.title(Object.assign({}, one, { set: Object.assign({}, one.set, { pages: [{ id: 'a' }, { id: 'b' }], at: 1 }) })), 'Site, page 2 of 2');
});
test('a page with no scale, or a scale of 0, is read at paper size', () => {
  const paper = { id: 'p', w: 36, h: 24 };
  for (const k of [undefined, 0, null]) {
    const page = Object.assign({}, paper, { k });
    assert.deepStrictEqual(P.boxOf(page), { u0: 0, v0: 0, w: 36, h: 24 }, String(k));
    assert.deepStrictEqual(P.windowOf(page, 1.5), P.windowOf(paper, 1.5));
    assert.deepStrictEqual(P.boxInches(page, [0.5, 0.5, 0.25, 0.25]), { u0: 18, v0: 12, w: 9, h: 6 });
    assert.deepStrictEqual(P.snipBox(page, [0, 0], [18, 12]), [0, 0, 0.5, 0.5]);
  }
  assert.strictEqual(P.boxOf({ id: 'p', w: 36, h: 24, k: 48 }).w, 36 * 48);
});
test('a page of no size still gives a window that can be painted', () => {
  for (const page of [{ id: 'p', w: 0, h: 0 }, { id: 'p', w: 0, h: 24 }, { id: 'p', w: 36, h: 0 }]) {
    const win = P.windowOf(page, 1.5);
    assert.ok(finite(win) && win.w > 0 && win.h > 0, JSON.stringify(win));
  }
  assert.strictEqual(P.snipBox({ id: 'p', w: 36, h: 24 }, [5, 5], [5, 5]), null, 'a snip of no size is not meant');
});
test('a window of no width or height is grown to the shape of the frame', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
  const tall = S.shape({ u0: 0, v0: 0, w: 0, h: 10 }, 1.5), wide = S.shape({ u0: 0, v0: 0, w: 10, h: 0 }, 1.5);
  assert.deepStrictEqual(tall, { u0: -7.5, v0: 0, w: 15, h: 10 });
  near(wide.w, 10); near(wide.h, 10 / 1.5); near(wide.v0, -10 / 3);
  const flat = { u0: 0, v0: 0, w: 10, h: 5 };
  for (const [win, asp] of [[{ u0: 2, v0: 3, w: 0, h: 0 }, 1.5], [flat, 0], [flat, Infinity], [flat, NaN]]) {
    const got = S.shape(win, asp);
    assert.ok(finite(got) && got.w > 0 && got.h > 0, `${JSON.stringify(win)} at ${asp}: ${JSON.stringify(got)}`);
    assert.ok(got.w >= win.w && got.h >= win.h, 'grown, never shrunk');
  }
  const one = S.shape({ u0: 2, v0: 3, w: 0, h: 0 }, 2);
  assert.deepStrictEqual([one.w, one.h, one.u0 + one.w / 2, one.v0 + one.h / 2], [1, 0.5, 2, 3], 'about the same middle');
  const all = S.cover([{ u0: 5, v0: 5, w: 0, h: 0 }], 1);
  assert.ok(finite(all) && all.w >= 1 && all.h >= 1);
  const closer = S.shift({ u0: 0, v0: 0, w: 10, h: 10 }, 0, 0, 1e9);
  assert.strictEqual(closer.w, 1, 'no closer than an inch across');
});
test('a new number keeps the id, the stack, the bubbles and the live copies', () => {
  const a = sheet('a', { number: 'A', kind: 'plan', z: 1 }), t = sheet('t', { number: 'A1', liesOn: 'a', z: 2 });
  const d = sheet('d', { number: 'A2', kind: 'detail', lenses: [{ on: 'a', u: 0, v: 0, rx: 2, ry: 2 }] }), c = sheet('c', { number: 'B', copyOf: 'a' });
  const before = [a, t, d, c], after = before.map((s) => Object.assign({}, s, { number: { a: 'Z', t: 'Z1', d: 'Z3', c: 'Y' }[s.id] }));
  assert.deepStrictEqual(ids(S.stack(after, after[1])), ids(S.stack(before, t)));
  assert.deepStrictEqual(ids(V.stacks.under(after, 'Z')), ['a', 't', 'd'], 'the detail still follows its host');
  assert.deepStrictEqual(ids(V.stacks.under(before, 'A')), ['a', 't', 'd']);
  assert.deepStrictEqual(ids(V.stacks.family(after, after[0])).sort(), ids(V.stacks.family(before, a)).sort());
  assert.deepStrictEqual(ids(N.order(after)), ['c', 'a', 't', 'd'], 'Y before Z');
  const moved = V.stacks.sorted(after, ['t', 'a']);
  assert.ok(moved.every(([id, f]) => before.some((s) => s.id === id) && Object.keys(f).join() === 'order'), 'a new order changes only order');
  assert.strictEqual(V.stacks.copyOf(after, after[3], 'c2').copyOf, 'a', 'a copy of a copy is of the original, by id');
});
test('every stack at once agrees with stack() on tables with rings, self-loops, folds and archives', () => {
  let x = 7;
  const rand = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  for (let round = 0; round < 60; round++) {
    const n = 3 + Math.floor(rand() * 10), list = [];
    for (let i = 0; i < n; i++) {
      const s = sheet(`s${i}`, { z: Math.floor(rand() * 4), folded: rand() < 0.2, archived: rand() < 0.15 });
      const r = rand();
      if (r < 0.5) s.liesOn = `s${Math.floor(rand() * n)}`;                 // may be itself, later in the list, or a ring
      else if (r < 0.6) s.liesOn = 'gone';
      list.push(s);
    }
    agree(list);
    assert.ok(S.visible(list).every(S.shown));
  }
});
