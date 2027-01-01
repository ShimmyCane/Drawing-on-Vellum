// The model: operations, proposals, accepting, and a wall that is refused rather than framed forever. Run: node tests/test_model.js
'use strict';
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/model.js');
require('../js/core/wall.js');
let seq = 0;
const entry = (op, status, rev) => ({ id: `e${++seq}`, seq, status: status || 'accepted', rev: rev === undefined ? 0 : rev, op });
const ball = { op: 'add', id: 'b', shape: 'ball', color: 'red', center: [0, 0, 0], d: 2 };
const bad = { op: 'modify', id: 'b', set: { d: -5 } };

test('an operation that cannot be applied leaves the model as it was', () => {
  const m = V.applyOp(V.emptyModel(), ball);
  assert.throws(() => V.applyOp(m, bad), /d \(how thick/);
  assert.strictEqual(m.parts[0].d, 2);
  assert.throws(() => V.applyOp(m, { op: 'add', id: 'b', shape: 'ball', center: [0, 0, 0], d: 1 }), /already exists/);
  assert.throws(() => V.applyOp(m, { op: 'delete', id: 'nope' }), /no "nope"/);
  assert.throws(() => V.applyOp(m, { op: 'spin', id: 'b' }), /unknown operation/);
  assert.throws(() => V.applyOp(m, null), /not an operation/);
});
test('a refused change is skipped in a replay, and the part keeps what it was', () => {
  const m = V.replay([entry(ball), entry(bad, 'accepted', 1), entry({ op: 'modify', id: 'b', set: { color: 'blue' } }, 'accepted', 2)]);
  assert.strictEqual(m.skipped.length, 1);
  assert.deepStrictEqual([m.parts[0].d, m.parts[0].color], [2, 'blue']);
});
test('a proposal with a problem is listed and does not show', () => {
  const p = entry(bad, 'proposed', null), got = V.withProposals([entry(ball), p]);
  assert.ok(got.problems[p.id]);
  assert.strictEqual(got.changed.size, 0);
  assert.strictEqual(got.model.parts[0].d, 2);
});
test('accepting a bad change refuses it, and the good ones after it still build on the part as it was', () => {
  const p = entry(bad, 'proposed', null), q = entry({ op: 'modify', id: 'b', set: { color: 'blue' } }, 'proposed', null);
  const r = V.accept([entry(ball), p, q], [p.id, q.id]);
  assert.ok(r.refused[p.id]); assert.ok(!r.refused[q.id], 'the next change does not carry the refused one');
  assert.deepStrictEqual([V.replay(r.entries).parts[0].d, V.replay(r.entries).parts[0].color], [2, 'blue']);
  assert.strictEqual(V.revision(r.entries), 1);
  assert.strictEqual(V.replay(V.undo(r.entries)).parts[0].d, 2);
});
test('a length that is not a number says nothing', () => {
  assert.deepStrictEqual([NaN, Infinity, undefined, 'x'].map(V.formatLength), ['', '', '', '']);
  assert.deepStrictEqual([0, 54.5, -6, 124.5, 0.01, 1 / 16].map(V.formatLength), ['0"', '4\'-6 1/2"', '-6"', '10\'-4 1/2"', '0"', '1/8"']);
});
test('a wall with no stud spacing is refused, not framed forever', () => {
  const wall = { id: 'w', length: 96, height: 97.125, openings: [] };
  for (const oc of [0, -16, 0.001, NaN]) assert.throws(() => V.wall.layout(Object.assign({ oc }, wall)), /spacing/, String(oc));
  assert.deepStrictEqual(V.wall.marks(Object.assign({ oc: 16 }, wall)), [0, 15.25, 31.25, 47.25, 63.25, 79.25, 94.5]);
});
