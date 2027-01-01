// The model built from proposals, at its edges: replay, proposals laid on top, accept, reject and undo, the order of
// what was accepted, missing parts, an id used twice, every shape's problems, odd numbers, and a long log. Run: node tests/test_model_more.js
'use strict';
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/model.js');
let seq = 0;
const entry = (op, o) => Object.assign({ id: `e${++seq}`, seq, status: 'accepted', rev: 0, author: 'ai', op }, o);
const proposed = (op, o) => entry(op, Object.assign({ status: 'proposed', rev: null }, o));
const ball = (id, o) => Object.assign({ op: 'add', id, shape: 'ball', color: 'red', center: [0, 0, 0], d: 2 }, o);
const ids = (m) => m.parts.map((p) => p.id);
const problems = (o) => V.problemsWith(Object.assign({ color: 'wood' }, o));

test('replay builds only what was accepted, revision by revision', () => {
  const list = [entry(ball('a')), entry(ball('b'), { rev: 1 }), entry(ball('c'), { rev: 2 }), proposed(ball('p')), entry(ball('r'), { status: 'rejected', rev: null })];
  assert.deepStrictEqual(ids(V.replay(list)), ['a', 'b', 'c']);
  assert.deepStrictEqual([0, 1, 2, 9].map((n) => ids(V.replay(list, n)).join()), ['a', 'a,b', 'a,b,c', 'a,b,c']);
  assert.deepStrictEqual(ids(V.replay([])), []);
  assert.deepStrictEqual(V.replay(list).skipped, []);
});
test('an accepted entry with no revision counts as the starting parts, with or without upTo', () => {
  const list = [entry(ball('a'), { rev: undefined }), entry(ball('b'), { rev: null }), entry(ball('c'), { rev: 1 })];
  assert.deepStrictEqual(ids(V.replay(list)), ['a', 'b', 'c']);
  assert.deepStrictEqual(ids(V.replay(list, 0)), ['a', 'b']);
});
test('accepted entries go in by revision, then by seq, not by seq alone', () => {
  // the move was proposed first (low seq) but accepted after the part it moves
  const move = proposed({ op: 'modify', id: 'late', set: { center: [5, 0, 0] } });
  const add = proposed(ball('late'));
  let list = [move, add];
  list = V.accept(list, [add.id]).entries;
  list = V.accept(list, [move.id]).entries;
  assert.deepStrictEqual(list.map((e) => [e.op.op, e.rev]), [['modify', 2], ['add', 1]]);
  const m = V.replay(list);
  assert.deepStrictEqual([m.parts[0].center, m.skipped], [[5, 0, 0], []]);
  // both in one revision: seq decides, so the move comes before the part and is skipped
  const both = V.accept([move, add].map((e) => Object.assign({}, e)), [move.id, add.id]);
  assert.ok(both.refused[move.id], 'a move of a part not there yet is refused');
  assert.deepStrictEqual(ids(V.replay(both.entries)), ['late']);
});
test('proposals lay on top: what each adds, changes and removes', () => {
  const list = [entry(ball('a')), entry(ball('b')), proposed(ball('c')), proposed({ op: 'modify', id: 'c', set: { color: 'blue' } }),
    proposed({ op: 'modify', id: 'a', set: { d: 4 } }), proposed({ op: 'delete', id: 'b' })];
  const got = V.withProposals(list);
  assert.deepStrictEqual(ids(got.model), ['a', 'c']);
  assert.deepStrictEqual([[...got.added], [...got.changed].sort(), got.removed.map((p) => p.id)], [['c'], ['a', 'c'], ['b']]);
  assert.deepStrictEqual(got.problems, {});
  assert.strictEqual(got.model.parts[1].color, 'blue');
  assert.deepStrictEqual(ids(V.replay(list)), ['a', 'b'], 'nothing proposed is in the accepted model');
});
test('a proposal about a part that does not exist is a problem, and the rest still show', () => {
  const gone = proposed({ op: 'modify', id: 'ghost', set: { d: 3 } }), del = proposed({ op: 'delete', id: 'ghost' }), ok = proposed(ball('z'));
  const got = V.withProposals([entry(ball('a')), gone, del, ok]);
  assert.match(got.problems[gone.id], /no "ghost"/); assert.match(got.problems[del.id], /no "ghost"/);
  assert.deepStrictEqual(ids(got.model), ['a', 'z']);
  const r = V.accept([entry(ball('a')), gone, ok], [gone.id, ok.id, 'not-an-entry']);
  assert.deepStrictEqual(Object.keys(r.refused), [gone.id]);
  assert.strictEqual(r.entries.find((e) => e.id === gone.id).status, 'proposed', 'a refused proposal stays a proposal');
  assert.deepStrictEqual(ids(V.replay(r.entries)), ['a', 'z']);
});
test('accept makes one revision and changes no entry it was given', () => {
  const a = proposed(ball('a')), b = proposed(ball('b')), list = [entry(ball('seed')), a, b], copy = JSON.parse(JSON.stringify(list));
  const r = V.accept(list, [a.id, b.id]);
  assert.deepStrictEqual(list, copy, 'the list given is left as it was');
  assert.deepStrictEqual(r.entries.filter((e) => e.rev === 1).map((e) => e.op.id), ['a', 'b']);
  assert.strictEqual(V.revision(r.entries), 1);
  assert.deepStrictEqual(V.accept(r.entries, [a.id]).entries.map((e) => e.rev), [0, 1, 1], 'accepting again does nothing');
  assert.deepStrictEqual(V.accept(list, []).refused, {});
});
test('rejected entries never build, even when asked to accept them', () => {
  const r = proposed(ball('r'), { status: 'rejected' }), list = [entry(ball('a')), r];
  assert.deepStrictEqual(ids(V.withProposals(list).model), ['a']);
  const got = V.accept(list, [r.id]);
  assert.strictEqual(got.entries[1].status, 'rejected');
  assert.deepStrictEqual(ids(V.replay(got.entries)), ['a']);
});
test('undo takes back only the last revision, then the one before; the starting parts stay', () => {
  let list = [entry(ball('seed'))];
  const one = proposed(ball('one')), two = proposed(ball('two'));
  list = V.accept(list.concat(one, two), [one.id]).entries;
  list = V.accept(list, [two.id]).entries;
  assert.strictEqual(V.revision(list), 2);
  list = V.undo(list);
  assert.deepStrictEqual([ids(V.replay(list)), V.revision(list)], [['seed', 'one'], 1]);
  assert.deepStrictEqual(list.find((e) => e.id === two.id), Object.assign({}, two, { status: 'proposed', rev: null }));
  list = V.undo(list);
  assert.deepStrictEqual(ids(V.replay(list)), ['seed']);
  assert.strictEqual(V.undo(list), list, 'nothing more to undo');
  assert.deepStrictEqual(ids(V.withProposals(list).model), ['seed', 'one', 'two'], 'what was undone is proposed again');
  list = V.accept(list, [two.id]).entries;
  assert.strictEqual(list.find((e) => e.id === two.id).rev, 1, 'the next accept is revision 1 again');
});
test('a part removed and added again under the same id', () => {
  const list = [entry(ball('x')), entry({ op: 'delete', id: 'x' }, { rev: 1 }), entry(ball('x', { color: 'blue', d: 5 }), { rev: 2 })];
  const m = V.replay(list);
  assert.deepStrictEqual([ids(m), m.parts[0].color, m.parts[0].d, m.skipped], [['x'], 'blue', 5, []]);
  assert.deepStrictEqual(ids(V.replay(list, 1)), []);
  const twice = V.replay([entry(ball('x')), entry(ball('x', { color: 'blue' }), { rev: 1 })]);
  assert.deepStrictEqual([twice.parts.length, twice.parts[0].color, twice.skipped.length], [1, 'red', 1], 'added twice: the second is skipped');
  const p = V.withProposals([entry(ball('x')), proposed({ op: 'delete', id: 'x' }), proposed(ball('x', { d: 9 }))]);
  assert.deepStrictEqual([ids(p.model), p.model.parts[0].d, p.removed.length, [...p.added]], [['x'], 9, 1, ['x']]);
});
test('who proposed a part makes no difference to the model', () => {
  const by = (author) => V.replay([entry(ball('a'), { author }), entry(ball('b'), { author, rev: 1 })]);
  assert.deepStrictEqual(by('ai'), by('user'));
  assert.deepStrictEqual(by('seed'), by(undefined));
  const mixed = [proposed(ball('a'), { author: 'ai' }), proposed(ball('b'), { author: 'user' })];
  assert.deepStrictEqual(ids(V.withProposals(mixed).model), ['a', 'b']);
  assert.deepStrictEqual(ids(V.replay(V.accept(mixed, mixed.map((e) => e.id)).entries)), ['a', 'b']);
});
test("a board's problems", () => {
  const ok = { shape: 'box', center: [0, 0, 0], size: [1, 2, 3], turn: [0, 0, 0] };
  assert.deepStrictEqual(problems(ok), []);
  assert.deepStrictEqual(problems({ shape: 'box' }), ['this part needs center [x, y, z]']);
  for (const size of [[0, 1, 1], [-1, 1, 1], [1, 1], ['1', 1, 1], [2001, 1, 1], [NaN, 1, 1], null])
    assert.match(problems(Object.assign({}, ok, { size })).join(), /a board needs size/, JSON.stringify(size));
  assert.match(problems(Object.assign({}, ok, { turn: undefined })).join(), /turn is/);
  assert.match(problems(Object.assign({}, ok, { turn: [0, 0] })).join(), /turn is/);
  assert.deepStrictEqual(problems(Object.assign({}, ok, { size: [100, 1, 10], wave: { rise: 2, period: 10 } })), []);
  for (const wave of [{ rise: 20, period: 10 }, { rise: 0, period: 10 }, { rise: 2, period: 1 }, { rise: 2, period: 10, shift: 'x' }, {}])
    assert.match(problems(Object.assign({}, ok, { size: [100, 1, 10], wave })).join(), /wave is/, JSON.stringify(wave));
  const m = V.applyOp(V.emptyModel(), { op: 'add', id: 'b', shape: 'box', center: [0, 0, 0], size: [1, 1, 1] });
  assert.deepStrictEqual([m.parts[0].turn, m.parts[0].name, m.parts[0].color], [[0, 0, 0], 'board', 'wood'], 'a board gets turn, name and colour');
});
test("a rod's problems", () => {
  const ok = { shape: 'rod', from: [0, 0, 0], to: [0, 0, 5], d: 1 };
  assert.deepStrictEqual(problems(ok), []);
  assert.match(problems({ shape: 'rod', d: 1 }).join(), /a rod needs from/);
  assert.match(problems(Object.assign({}, ok, { to: [0, 0] })).join(), /a rod needs from/);
  assert.match(problems(Object.assign({}, ok, { to: [0, 0, 0.05] })).join(), /some length/);
  for (const d of [0, -1, undefined, NaN, 2001]) assert.match(problems(Object.assign({}, ok, { d })).join(), /d \(how thick/, String(d));
  assert.ok(!problems(Object.assign({}, ok, { center: 'no' })).length, 'a rod needs no center');
});
test("a ball's problems", () => {
  assert.deepStrictEqual(problems({ shape: 'ball', center: [0, 0, 0], d: 2 }), []);
  assert.match(problems({ shape: 'ball', d: 2 }).join(), /needs center/);
  for (const d of [0, undefined, NaN, Infinity, 1e9]) assert.match(problems({ shape: 'ball', center: [0, 0, 0], d }).join(), /d \(how thick/, String(d));
});
test("a wheel's problems (a disc or a ring)", () => {
  const disc = { shape: 'disc', center: [0, 0, 0], axis: 'x', d: 20, t: 1 };
  assert.deepStrictEqual(problems(disc), []);
  assert.deepStrictEqual(problems(Object.assign({}, disc, { shape: 'ring' })), []);
  assert.match(problems(Object.assign({}, disc, { axis: 'w' })).join(), /axis is/);
  assert.match(problems(Object.assign({}, disc, { t: 0 })).join(), /t \(thickness/);
  assert.match(problems(Object.assign({}, disc, { shape: 'ring', t: 10 })).join(), /thinner than half/);
  assert.ok(!problems(Object.assign({}, disc, { t: 10 })).length, 'a disc may be as thick as it likes');
  assert.match(problems({ shape: 'wheel', center: [0, 0, 0], d: 20 }).join(), /a part is one of: box, rod, disc, ring, cone, ball/);
});
test("a cone's problems", () => {
  const cone = { shape: 'cone', center: [0, 0, 0], d: 10, h: 5, sides: 4 };
  assert.deepStrictEqual(problems(cone), []);
  for (const sides of [2, 49, 4.5, '4']) assert.match(problems(Object.assign({}, cone, { sides })).join(), /sides is/, String(sides));
  assert.match(problems(Object.assign({}, cone, { h: 0 })).join(), /height h/);
  assert.strictEqual(V.applyOp(V.emptyModel(), { op: 'add', id: 'c', shape: 'cone', center: [0, 0, 0], d: 10, h: 5 }).parts[0].sides, 24);
});
test('huge numbers and numbers that are not numbers are refused in plain words', () => {
  const add = (o) => () => V.applyOp(V.emptyModel(), ball('b', o));
  assert.throws(add({ center: [10001, 0, 0] }), /needs center/);
  assert.throws(add({ center: [Number.MAX_VALUE, 0, 0] }), /needs center/);
  assert.throws(add({ d: 1e308 }), /d \(how thick/);
  assert.throws(add({ d: NaN }), /d \(how thick/);
  assert.throws(add({ center: [NaN, 0, 0] }), /needs center/);
  assert.doesNotThrow(add({ center: [10000, -10000, 0], d: 2000 }), 'the largest allowed');
  assert.throws(add({ color: 'pink' }), /color is one of/);
  const m = V.applyOp(V.emptyModel(), ball('b'));
  assert.throws(() => V.applyOp(m, { op: 'modify', id: 'b', set: { d: NaN } }), /d \(how thick/);
  assert.throws(() => V.applyOp(m, { op: 'modify', id: 'b', set: { center: [0, Infinity, 0] } }), /needs center/);
  assert.strictEqual(m.parts[0].d, 2);
  for (const id of ['', 5, null, undefined]) assert.throws(() => V.applyOp(m, ball(id)), /needs an id/, String(id));
});
test('a modify keeps fields it does not know, never changes the id, and may change the shape only to a whole one', () => {
  const m = V.applyOp(V.emptyModel(), ball('b'));
  const got = V.applyOp(m, { op: 'modify', id: 'b', set: { flavour: 'lemon', id: 'other', skin: { axis: 'x' } } });
  assert.deepStrictEqual([got.parts[0].id, got.parts[0].flavour, got.parts[0].skin], ['b', 'lemon', { axis: 'x' }]);
  assert.strictEqual(m.parts[0].flavour, undefined, 'applyOp leaves the model given');
  assert.deepStrictEqual(V.applyOp(m, { op: 'modify', id: 'b' }).parts, m.parts, 'a modify with nothing set changes nothing');
  assert.throws(() => V.applyOp(m, { op: 'modify', id: 'b', set: { shape: 'box' } }), /a board needs size/);
  const box = V.applyOp(m, { op: 'modify', id: 'b', set: { shape: 'box', size: [1, 1, 1], turn: [0, 0, 0] } });
  assert.strictEqual(box.parts[0].shape, 'box');
  assert.strictEqual(V.describe({ op: 'modify', id: 'b', set: { flavour: 1, d: 2 } }), 'Change b: flavour, d');
});
test('what each operation is called', () => {
  assert.strictEqual(V.describe(ball('b')), 'New ball, 2" across');
  assert.strictEqual(V.describe({ op: 'add', id: 'w', shape: 'disc', name: 'wheel', center: [0, 0, 0], axis: 'x', d: 24, t: 1 }), 'New disc “wheel”, 2\'-0" across');
  assert.strictEqual(V.describe({ op: 'add', id: 'r', shape: 'rod', from: [0, 0, 0], to: [0, 0, 12], d: 1 }), 'New rod, 1\'-0" long, 1" thick');
  assert.strictEqual(V.describe({ op: 'add', id: 'c', shape: 'cone', center: [0, 0, 0], d: 6, h: 3 }), 'New cone, 6" across, 3" high');
  assert.strictEqual(V.describe({ op: 'add', id: 'x', shape: 'wheel' }), 'add x', 'a part that cannot be made is named plainly');
  assert.strictEqual(V.describe({ op: 'delete', id: 'x' }), 'Remove x');
});
test('a thousand operations replay, lay on top and are accepted quickly', () => {
  const n = 1000, list = [];
  for (let i = 0; i < n; i++) list.push(proposed(ball(`p${i}`, { center: [i % 100, Math.floor(i / 100), 0] }), { author: i % 2 ? 'ai' : 'user' }));
  for (let i = 0; i < n; i += 10) list.push(proposed({ op: 'modify', id: `p${i}`, set: { color: 'blue' } }));
  for (let i = 5; i < n; i += 10) list.push(proposed({ op: 'delete', id: `p${i}` }));
  const t0 = Date.now(), laid = V.withProposals(list);
  const r = V.accept(list, list.map((e) => e.id)), m = V.replay(r.entries), undone = V.undo(r.entries), ms = Date.now() - t0;
  assert.strictEqual(laid.model.parts.length, n - 100);
  assert.deepStrictEqual([Object.keys(r.refused).length, m.parts.length, m.skipped.length], [0, n - 100, 0]);
  assert.strictEqual(m.parts.filter((p) => p.color === 'blue').length, 100);
  assert.deepStrictEqual(ids(V.replay(undone)), []);
  assert.ok(ms < 3000, `${ms} ms for ${list.length} operations`);     // a guard only: about 30 ms here
});
test('the starting parts of each example are all whole', () => {
  for (const which of Object.keys(V.SEEDS)) {
    const list = V.seedEntries(which), m = V.replay(list);
    assert.deepStrictEqual(m.skipped, [], which);
    assert.strictEqual(m.parts.length, list.length);
    assert.ok(list.every((e) => e.rev === 0 && e.status === 'accepted' && e.author === 'seed'));
  }
  assert.deepStrictEqual(V.seedEntries('nothing-like-it'), []);
});
