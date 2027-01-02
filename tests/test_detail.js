// Level of detail by zoom: the level from the screen scale, and a stud wall drawn as a mass, with or without its openings.
// Run: node --test tests/test_detail.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/model.js');
require('../js/core/views.js');
require('../js/core/wall.js');
require('../js/core/detail.js');
const D = V.detail, W = V.wall;

const WINDOW = { id: 'w1', length: 96, height: 97.125, depth: 3.5, oc: 16, header: 7.25, openings: [{ from: 30, width: 36, sill: 44.5, head: 82.5 }] };
const DOOR = { id: 'w2', length: 120, height: 97.125, along: 'y', at: [60, 60], openings: [{ from: 40, width: 38, sill: 0, head: 82 }] };
const modelOf = (...walls) => V.replay(walls.flatMap((o) => W.layout(o)).map((op, i) => ({ id: `o${i}`, seq: i, status: 'accepted', rev: 1, op })));
const near = (a, b) => Math.abs(a - b) < 1e-6;

test('the level follows the screen pixels for one model inch', () => {
  assert.strictEqual(D.level(0.5), 'far');
  assert.strictEqual(D.level(1), 'middle');
  assert.strictEqual(D.level(3.99), 'middle');
  assert.strictEqual(D.level(4), 'near');
  assert.strictEqual(D.level(40), 'near');
  assert.strictEqual(D.level(2, { near: 2 }), 'near', 'the steps can be given');
  for (const bad of [0, -1, NaN, Infinity, undefined, null]) assert.strictEqual(D.level(bad), 'near', String(bad));
});

test('a piece knows its wall from its id and role; anything else has none', () => {
  const parts = modelOf(WINDOW).parts;
  assert.ok(parts.length > 10 && parts.every((p) => D.wallOf(p) === 'w1'));
  assert.strictEqual(D.wallOf({ id: 'w-studio-stud-3', role: 'stud', shape: 'box', center: [0, 0, 0], size: [1, 1, 1] }), 'w-studio');
  assert.strictEqual(D.wallOf({ id: 'a-stud-3', role: 'stud', shape: 'box', center: [0, 0, 0], size: [1, 1, 1], turn: [0, 0, 10] }), null, 'turned');
  assert.strictEqual(D.wallOf({ id: 'a-studs', role: 'stud', shape: 'box', center: [0, 0, 0], size: [1, 1, 1] }), null, 'not its role');
  assert.strictEqual(D.wallOf({ id: 'cmu-1', name: 'CMU wall', shape: 'box', center: [0, 0, 0], size: [1, 1, 1] }), null, 'no role');
  assert.strictEqual(D.wallOf(null), null);
});

test('far: each wall is one box round all its pieces; other parts stay', () => {
  const m = modelOf(WINDOW, DOOR);
  m.parts.push({ id: 'post', shape: 'rod', color: 'metal', from: [0, 0, 0], to: [0, 0, 50], d: 3 });
  const far = D.simplify(m, 'far');
  assert.deepStrictEqual(far.parts.map((p) => p.id), ['w1-mass-1', 'w2-mass-1', 'post']);
  const w1 = far.parts[0];
  assert.deepStrictEqual(w1.center.map((n) => +n.toFixed(4)), [0, 0, 97.125 / 2]);
  assert.deepStrictEqual(w1.size.map((n) => +n.toFixed(4)), [96, 3.5, 97.125]);
  const w2 = far.parts[1];
  assert.ok(near(w2.size[1], 120) && near(w2.size[0], 3.5), 'along y: long in y');
  assert.deepStrictEqual(V.bounds([w1]), V.bounds(m.parts.filter((p) => p.id.startsWith('w1-'))), 'the same overall size');
  for (const p of far.parts.slice(0, 2)) assert.deepStrictEqual(V.problemsWith(p), [], 'a good part');
});

test('middle: a wall is split round its window and its door', () => {
  const mid = D.simplify(modelOf(WINDOW, DOOR), 'middle');
  const w1 = mid.parts.filter((p) => p.mass === 'w1').map((p) => [p.center[0] - p.size[0] / 2, p.center[0] + p.size[0] / 2, p.center[2] - p.size[2] / 2, p.center[2] + p.size[2] / 2].map((n) => +n.toFixed(3)));
  // the wall runs from -48 to 48; the rough opening from -18 to 18, sill top 44.5, head 82.5
  assert.deepStrictEqual(w1, [[-48, -18, 0, 97.125], [-18, 18, 0, 44.5], [-18, 18, 82.5, 97.125], [18, 48, 0, 97.125]]);
  const w2 = mid.parts.filter((p) => p.mass === 'w2');
  assert.strictEqual(w2.length, 3, 'a door has nothing under it');
  const doorway = 60 - 120 / 2 + 40 + 38 / 2; // the middle of the door, along y
  assert.ok(!w2.some((p) => near(p.center[1], doorway) && p.center[2] < 41), 'nothing stands in the doorway');
  const head = w2.find((p) => p.center[2] > 82);
  assert.ok(near(head.center[2] - head.size[2] / 2, 82), 'over the door from its head');
});

test('a plan cut through a wall far away shows one solid face', () => {
  const sheet = { kind: 'plan', cut: { at: 48 } };
  const full = V.views.shapes(modelOf(WINDOW), sheet), far = V.views.shapes(D.simplify(modelOf(WINDOW), 'far'), sheet);
  assert.ok(full.filter((s) => s.face).length > 5, 'every stud is cut');
  assert.strictEqual(far.length, 1);
  assert.ok(far[0].face && near(V.views.area(far[0].face), 96 * 3.5), 'one dark bar, the size of the wall');
  const mid = V.views.shapes(D.simplify(modelOf(WINDOW), 'middle'), sheet).filter((s) => s.face);
  assert.strictEqual(mid.length, 2, 'the window leaves a gap at 4 feet');
});

test('near, or a wall with a proposal in it, stays as it is; the same model gives the same answer', () => {
  const m = modelOf(WINDOW, DOOR);
  assert.strictEqual(D.simplify(m, 'near'), m);
  assert.strictEqual(D.simplify(m, 'far'), D.simplify(m, 'far'));
  const other = modelOf(WINDOW, DOOR), stud = other.parts.find((p) => p.role === 'stud' && p.id.startsWith('w1-')).id,
    kept = D.simplify(other, 'far', new Set([stud]));
  assert.strictEqual(kept.parts.filter((p) => p.id.startsWith('w1-') && !p.mass).length, other.parts.filter((p) => p.id.startsWith('w1-')).length);
  assert.deepStrictEqual(kept.parts.filter((p) => p.mass).map((p) => p.id), ['w2-mass-1']);
  const plain = { parts: [{ id: 'b', shape: 'box', color: 'wood', center: [0, 0, 0], size: [1, 1, 1] }] };
  assert.strictEqual(D.simplify(plain, 'far'), plain, 'nothing to simplify: the same model');
  assert.strictEqual(D.simplify(null, 'far'), null);
});

test('a wall missing its header has no opening yet, and one header alone still opens it', () => {
  const parts = W.layout(WINDOW).filter((p) => p.role !== 'header');
  assert.deepStrictEqual(D.openings(parts, 0, 0), []);
  const bare = W.layout(WINDOW).filter((p) => p.role !== 'jack');
  const got = D.openings(bare, 0, 0);
  assert.strictEqual(got.length, 1);
  assert.ok(near(got[0].u0, -18) && near(got[0].u1, 18), 'from the header, less a stud each side');
});
