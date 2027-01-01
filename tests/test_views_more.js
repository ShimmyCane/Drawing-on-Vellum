// Views and cuts at their edges, and what is sent to the AI about sheets that are not plain drawings. A plan cut at a
// part's top or bottom, a section line of no length, flips, a depth of 0, turned elevations; a sheet not defined yet,
// a live copy, a detail in a bubble, a rescaled sheet. Run: node tests/test_views_more.js
'use strict';
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/package.js');
require('../js/core/drafting.js');
const W = V.views, S = V.sheets;
const near = (a, b, msg) => a.forEach((n, i) => assert.ok(Math.abs(n - b[i]) < 1e-6, `${msg || ''} ${a} is not ${b}`));
const sheet = (o) => Object.assign(S.make(o), { id: o.id || 's' });
const wall = { id: 'w', shape: 'box', color: 'wood', center: [0, 0, 48], size: [40, 8, 96], turn: [0, 0, 0] };
const model = { parts: [wall] };
const cutAt = (at, o) => W.shapes(model, sheet(Object.assign({ kind: 'plan', cut: { at } }, o))).map((q) => [q.id, !!q.face]);
const finite = (win) => ['u0', 'v0', 'w', 'h'].every((k) => Number.isFinite(win[k]));

test('a plan cut exactly at the top of a part shows all of it, uncut', () => {
  assert.deepStrictEqual(cutAt(96), [['w', false]]);
  assert.deepStrictEqual(cutAt(96 + 1e-7), [['w', false]]);
  assert.deepStrictEqual(cutAt(95.9), [['w', true]], 'just under the top cuts it');
});
test('a plan cut exactly at the bottom of a part shows none of it', () => {
  assert.deepStrictEqual(cutAt(0), []);
  assert.deepStrictEqual(cutAt(-1e-7), []);
  assert.deepStrictEqual(cutAt(0.1), [['w', true]], 'just over the bottom cuts it');
  const slab = { parts: [{ id: 'slab', shape: 'box', color: 'wood', center: [0, 0, -3], size: [100, 100, 6], turn: [0, 0, 0] }, wall] };
  assert.deepStrictEqual(W.shapes(slab, sheet({ kind: 'plan', cut: { at: 0 } })).map((q) => [q.id, !!q.face]), [['slab', false]], 'a slab under the floor shows');
});
test('a cut face lies inside the outline it was cut from', () => {
  const [got] = W.shapes(model, sheet({ kind: 'plan', cut: { at: 48 } }));
  const box = (pts) => [0, 1].map((i) => [Math.min(...pts.map((p) => p[i])), Math.max(...pts.map((p) => p[i]))]);
  near(box(got.face).flat(), [-20, 20, -4, 4]);
  near(box(got.pts).flat(), [-20, 20, -4, 4]);
});
test('a depth of 0 is the same as no depth', () => {
  for (const kind of ['plan', 'front', 'side']) {
    const f = W.viewOf(sheet({ kind }));
    assert.strictEqual(W.cutOf(sheet({ kind, cut: { depth: 0 } }), f), null, kind);
    assert.deepStrictEqual(W.shapes(model, sheet({ kind, cut: { at: 10, depth: 0 } })), W.shapes(model, sheet({ kind, cut: { at: 10 } })), kind);
  }
  assert.deepStrictEqual(W.cutOf(sheet({ kind: 'plan', cut: { at: 10, depth: 0 } }), W.viewOf(sheet({ kind: 'plan' }))), { near: 10, depth: undefined });
  assert.strictEqual(W.cutSaid(sheet({ kind: 'plan', cut: { at: 10, depth: 0 } })), 'cut 10" above ground');
  assert.ok(!/deep/.test(W.cutSaid(sheet({ kind: 'front', cut: { depth: -5 } }))), 'a depth under 0 says nothing');
});
test('a section line of no length shows nothing and breaks nothing', () => {
  const s = sheet({ kind: 'section', cut: { line: { a: [5, 5], b: [5, 5] } } }), f = W.viewOf(s);
  assert.ok([...f.u, ...f.v, ...f.toward, ...f.from].every(Number.isFinite));
  assert.deepStrictEqual(W.shapes(model, s), []);
  assert.strictEqual(W.extent(model, s), null);
  assert.ok(finite(W.windowFor(model, s)));
  assert.strictEqual(typeof W.cutSaid(s), 'string');
  const out = V.package.sheet({ sheets: [s], items: () => [{ id: 'l', kind: 'line', a: [0, 0], b: [1, 1] }], words: [], model, name: 'x' }, s);
  assert.deepStrictEqual(out.strokes[0].to, { along: 1, z: -1 });
  assert.ok(JSON.stringify(out).indexOf('null') < 0, 'no number in the package is lost');
});
test('flipping an elevation turns it round; a plan does not flip', () => {
  for (const [kind, looks] of [['front', ['north', 'south']], ['side', ['west', 'east']]]) {
    const plain = W.viewOf(sheet({ kind })), flip = W.viewOf(sheet({ kind, cut: { flip: true } }));
    assert.deepStrictEqual([W.looking(sheet({ kind })), W.looking(sheet({ kind, cut: { flip: true } }))], looks, kind);
    near(flip.u, plain.u.map((n) => -n)); near(flip.toward, plain.toward.map((n) => -n)); near(flip.v, plain.v);
    near(W.toSheet(flip, [3, 4, 5]), [-W.toSheet(plain, [3, 4, 5])[0], W.toSheet(plain, [3, 4, 5])[1]], `${kind} flips left and right only`);
  }
  assert.strictEqual(W.viewOf(sheet({ kind: 'plan', cut: { flip: true } })), W.VIEWS.top);
  assert.strictEqual(W.viewOf(sheet({ kind: 'plan', cut: { line: { a: [0, 0], b: [9, 0] } } })), W.VIEWS.top, 'a plan ignores a section line');
  assert.strictEqual(W.looking(sheet({ kind: 'plan' })), '');
  assert.strictEqual(W.viewOf(sheet({ kind: 'detail' })), null);
});
test('an elevation cut: what is in front of the plane is taken off, flipped or not', () => {
  const at = (cut) => W.shapes(model, sheet({ kind: 'front', cut })).map((q) => [q.id, !!q.face]);
  assert.deepStrictEqual([at({ at: 0 }), at({ at: 4 }), at({ at: -4 })], [[['w', true]], [], [['w', false]]]);
  assert.deepStrictEqual([at({ at: 0, flip: true }), at({ at: 4, flip: true }), at({ at: -4, flip: true })], [[['w', true]], [['w', false]], []]);
  assert.strictEqual(W.cutSaid(sheet({ kind: 'front', cut: { at: 4, flip: true, depth: 12 } })), 'looking south · cut at 4" · 1\'-0" deep');
});
test('a turned elevation: an elevation drawn along a slanting line reads along that line', () => {
  const s = sheet({ kind: 'front', cut: { line: { a: [0, 0], b: [30, 40] } } }), f = W.viewOf(s);
  near(f.u, [0.6, 0.8, 0]); near(f.toward, [0.8, -0.6, 0]); near(f.from, [15, 20, 0]);
  for (const p of [[0, 0, 0], [30, 40, 12], [-7, 3, 50]]) {             // back on the plane: moved only toward or away from you
    const back = W.toModel(f, ...W.toSheet(f, p)), d = back.map((n, i) => n - p[i]);
    near([d[0] * f.u[0] + d[1] * f.u[1], d[2]], [0, 0], String(p));
  }
  near(W.toModel(f, ...W.toSheet(f, [30, 40, 12])), [30, 40, 12], 'a point on the line comes back where it was');
  const flip = W.viewOf(sheet({ kind: 'front', cut: { line: { a: [0, 0], b: [30, 40] }, flip: true } }));
  near(flip.u, [-0.6, -0.8, 0]); near(flip.toward, [-0.8, 0.6, 0]);
  assert.notStrictEqual(W.looking(s), W.looking(sheet({ kind: 'front', cut: { line: { a: [0, 0], b: [30, 40] }, flip: true } })));
  const same = W.viewOf(sheet({ kind: 'front', cut: { line: { a: [-10, 0], b: [10, 0] } } }));
  near(same.u, W.VIEWS.front.u); near(same.toward, W.VIEWS.front.toward);
});
test('every shape has an outline in every view', () => {
  const parts = [wall,
    { id: 'rod', shape: 'rod', color: 'metal', from: [0, 0, 0], to: [10, 10, 10], d: 1 },
    { id: 'disc', shape: 'disc', color: 'black', center: [0, 0, 5], axis: 'x', d: 10, t: 1 },
    { id: 'ring', shape: 'ring', color: 'black', center: [0, 0, 5], axis: 'y', d: 10, t: 1 },
    { id: 'cone', shape: 'cone', color: 'red', center: [0, 0, 0], d: 10, h: 5, sides: 4 },
    { id: 'ball', shape: 'ball', color: 'red', center: [0, 0, 5], d: 3 },
    { id: 'blade', shape: 'box', color: 'white', center: [0, 0, 90], size: [100, 1, 10], turn: [0, 0, 0], wave: { rise: 4, period: 20 } }];
  for (const kind of ['plan', 'front', 'side']) {
    const got = W.shapes({ parts }, sheet({ kind }));
    for (const p of parts) assert.ok(got.some((q) => q.id === p.id && q.pts.length >= 3 && q.pts.flat().every(Number.isFinite)), `${p.id} on a ${kind}`);
  }
  assert.ok(W.shapes({ parts }, sheet({ kind: 'front' })).find((q) => q.id === 'ring').hole, 'a ring seen face on has its hole');
  for (const at of [5, 6]) {
    const cut = W.shapes({ parts: [parts[3]] }, sheet({ kind: 'plan', cut: { at } })), faces = cut.filter((q) => q.face);
    assert.ok(faces.length >= 2, `a ring cut at ${at} has a face on either side of its hole, ${faces.length}`);
    assert.ok(faces.some((q) => q.face.every((p) => p[0] > 0)) && faces.some((q) => q.face.every((p) => p[0] < 0)), `at ${at}`);
  }
  assert.deepStrictEqual(W.shapes({ parts: [] }, sheet({ kind: 'plan', cut: { at: 5 } })), []);
});

// ---------- what is sent to the AI ----------------------------------------------------------------------------
const project = (sheets, items, words) => ({ sheets, items: (id) => (items || []).filter((i) => i.sheet === id), words: words || [], model, name: 'Made up' });

test('a sheet not defined yet is sent in sheet inches, with a word to ask what it is', () => {
  const a = sheet({ id: 'a', number: 'A', kind: 'blank' }), p = project([a], [{ id: 'l', sheet: 'a', kind: 'line', a: [0, 0], b: [3, -4] }]);
  const out = V.package.sheet(p, a);
  assert.deepStrictEqual([out.definition, out.strokes[0].to, out.strokes[0].touches], ['not defined yet', { across: 3, up: 4 }, undefined]);
  assert.match(out.seen, /Ask what view it is/);
  assert.ok(!out.cut && !out.live_copy_of && !out.detail_of && out.rescaled_percent === undefined);
  const sketch = V.package.sheet(p, Object.assign({}, a, { kind: 'sketch' }));
  assert.match(sketch.seen, /not a measured view/);
  assert.deepStrictEqual(V.package.ready(project([a])), [], 'an empty sheet not defined yet is not sent');
  assert.deepStrictEqual(V.package.ready(project([Object.assign({}, a, { note: ' a shelf ' })])).map((s) => s.number), ['A'], 'a note is enough');
  assert.deepStrictEqual(V.package.ready(project([Object.assign({}, a, { note: '   ' })])), [], 'a note of spaces is not');
});
test('a live copy names the sheet it shows, by number; a copy of a sheet that is gone names none', () => {
  const a = sheet({ id: 'a', number: 'A', kind: 'plan' }), b = sheet({ id: 'b', number: 'B', kind: 'plan', copyOf: 'a' });
  assert.strictEqual(V.package.sheet(project([a, b]), b).live_copy_of, 'A');
  const lost = Object.assign({}, b, { copyOf: 'gone' });
  assert.strictEqual(V.package.sheet(project([a, lost]), lost).live_copy_of, undefined);
  const renamed = Object.assign({}, a, { number: 'Z9' });
  assert.strictEqual(V.package.sheet(project([renamed, b]), b).live_copy_of, 'Z9', 'a new number is followed by id');
  assert.strictEqual(V.package.sheet(project([renamed, b]), renamed).id, 'a');
});
test('a detail in a bubble names the sheets it is on; a bubble on a sheet that is gone is left out', () => {
  const a = sheet({ id: 'a', number: 'A', kind: 'plan' }), c = sheet({ id: 'c', number: 'C', kind: 'front' });
  const d = sheet({ id: 'd', number: 'A1', kind: 'detail', lenses: [{ on: 'a', u: 0, v: 0, rx: 2, ry: 2 }, { on: 'gone' }, { on: 'c', u: 1, v: 1, rx: 1, ry: 1 }] });
  assert.deepStrictEqual(V.package.sheet(project([a, c, d]), d).detail_of, ['A', 'C']);
  assert.deepStrictEqual(V.package.sheet(project([a, c, d]), Object.assign({}, d, { lenses: [] })).detail_of, undefined);
  assert.deepStrictEqual(V.package.sheet(project([d]), d).detail_of, [], 'every host gone');
});
test('a rescaled sheet says by how much, and a sheet that lies on another names it', () => {
  const a = sheet({ id: 'a', number: 'A', kind: 'plan' }), t = sheet({ id: 't', number: 'A.1', kind: 'sketch', liesOn: 'a', scaled: 50 });
  const out = V.package.sheet(project([a, t]), t);
  assert.deepStrictEqual([out.rescaled_percent, out.lies_on], [50, 'A']);
  const back = Object.assign({}, t, { scaled: 100 }), never = Object.assign({}, t, { scaled: undefined });
  assert.strictEqual(V.package.sheet(project([a, back]), back).rescaled_percent, 100);
  assert.strictEqual(V.package.sheet(project([a, never]), never).rescaled_percent, undefined, 'never rescaled says nothing');
  assert.strictEqual(V.package.sheet(project([t]), t).lies_on, undefined, 'a base that is gone is not named');
});
test('what is sent in the whole package: drawings in number order; prints, traces, archived sheets and 3-D views are not', () => {
  const l = (sheetId) => ({ id: `l-${sheetId}`, sheet: sheetId, kind: 'line', a: [0, 0], b: [1, 0] });
  const list = [sheet({ id: 'b', number: 'B', kind: 'plan' }), sheet({ id: 'a10', number: 'A10', kind: 'front' }), sheet({ id: 'a2', number: 'A2', kind: 'side' }),
    sheet({ id: 'pr', number: 'P', kind: 'prints', set: { at: 0, pages: [{ id: 'p', w: 36, h: 24 }] } }),
    sheet({ id: 'tr', number: 'P1', kind: 'sketch', liesOn: 'pr', page: 'p' }),
    sheet({ id: 'old', number: 'C', kind: 'plan', archived: true }), sheet({ id: 'v', kind: 'view' })];
  const p = project(list, list.map((s) => l(s.id)));
  assert.deepStrictEqual(V.package.ready(p).map((s) => s.number), ['A2', 'A10', 'B']);
  const whole = V.package.whole(p);
  assert.deepStrictEqual([whole.project, whole.sheets.length, whole.model.parts.length], ['Made up', 3, 1]);
  assert.ok(whole.sheets.every((s) => Array.isArray(s.strokes) && s.strokes.length === 1));
});
