// The stud wall that knows its parts, pieces put in by hand, and the rules of a framed window.
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/model.js');
require('../js/core/wall.js');
require('../js/core/wallcheck.js');
const W = V.wall, C = V.wallcheck;

const A = { id: 'w1', length: 96, height: 97.125, depth: 3.5, oc: 16, header: 7.25, openings: [{ from: 30, width: 36, sill: 44.5, head: 82.5 }] };
const roles = (list) => list.reduce((m, p) => Object.assign(m, { [p.role]: (m[p.role] || 0) + 1 }), {});

test('a framed wall passes every rule, and every part is a good part', () => {
  const parts = W.layout(A);
  for (const op of parts) V.applyOp(V.emptyModel(), op);
  assert.deepStrictEqual(C.check(A, parts).rules.filter((r) => !r.ok), []);
  assert.strictEqual(C.check(A, parts).done, true);
  assert.strictEqual(new Set(parts.map((p) => p.id)).size, parts.length);
});
test('moving the window never turns one part into another', () => {
  const a = W.layout(A), b = new Map(W.layout(Object.assign({}, A, { openings: [{ from: 20, width: 36, sill: 44.5, head: 82.5 }] })).map((p) => [p.id, p.role]));
  assert.deepStrictEqual(a.filter((p) => b.has(p.id) && b.get(p.id) !== p.role), []);
});
test('taking out any one opening piece fails the check', () => {
  const parts = W.layout(A);
  for (const gone of parts.filter((p) => W.PIECES.includes(p.role))) {
    assert.strictEqual(C.check(A, parts.filter((p) => p !== gone)).done, false, gone.id);
  }
});
test('each planted mistake fails the check, and names a part that is there', () => {
  for (const m of C.mistakes(A)) {
    assert.strictEqual(C.check(A, m.ops).done, false, m.key);
    assert.ok(m.ops.some((p) => p.id === m.wrong), m.key);
  }
});
test('tapping near the right places frames the window, in two different orders', () => {
  const taps = [
    ['king', 27.5, 50], ['king', 68, 50], ['jack', 29, 40], ['jack', 67, 40], ['header', 48, 86], ['sill', 48, 44],
    ['cripple-top', 32, 92], ['cripple-top', 48, 92], ['cripple-top', 64, 92], ['cripple-bottom', 32, 20], ['cripple-bottom', 48, 20], ['cripple-bottom', 64, 20],
  ];
  const otherOrder = [2, 3, 4, 0, 1, 5, 9, 10, 11, 6, 7, 8].map((i) => taps[i]);
  for (const order of [taps, otherOrder]) {
    const parts = W.standing(A);
    for (const [kind, u, z] of order) {
      const got = W.place(A, parts, kind, u, z);
      assert.ok(got.op, `${kind} at ${u}, ${z}: ${got.why}`);
      parts.push(got.op);
    }
    const r = C.check(A, parts);
    assert.deepStrictEqual(r.rules.filter((q) => !q.ok).map((q) => q.id), []);
    assert.deepStrictEqual(r.extra, []);
  }
});
test('a piece is refused where one stands, outside the wall, or far from the opening', () => {
  const parts = W.standing(A);
  assert.match(W.place(A, parts, 'jack', 16, 40).why, /already there/);
  assert.match(W.place(A, parts, 'king', 200, 40).why, /inside the wall/);
  assert.match(W.place(A, parts, 'header', 5, 86).why, /near the opening/);
  assert.match(W.place(A, parts, 'plank', 5, 5).why, /not a piece/);
});
test('the king and jack the wrong way round is not accepted', () => {
  const parts = W.standing(A);
  for (const [kind, u] of [['jack', 27.5], ['jack', 68], ['king', 29], ['king', 67]]) {
    const got = W.place(A, parts, kind, u, 40);
    assert.ok(got.op, got.why);
    parts.push(got.op);
  }
  const r = C.check(A, parts);
  assert.ok(!r.rules.find((q) => q.id === 'kings').ok && !r.rules.find((q) => q.id === 'jacks').ok);
  assert.strictEqual(r.extra.length, 4);
});
test('the standing wall has plates and studs only', () => {
  assert.deepStrictEqual(Object.keys(roles(W.standing(A))).sort(), ['bottom-plate', 'cap-plate', 'stud', 'top-plate']);
});
test('no two parts of a wall share any space, at any length', () => {
  for (let length = 80; length <= 200; length += 0.5) {
    const o = { id: 'w', length, height: 97.125 }, s = W.layout(o).map((p) => W.span(o, p));
    for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
      assert.ok(!(s[i].u0 < s[j].u1 - 0.01 && s[i].u1 > s[j].u0 + 0.01 && s[i].z0 < s[j].z1 - 0.01 && s[i].z1 > s[j].z0 + 0.01), `length ${length}`);
    }
  }
});
test('a doorway is framed with no sill, and is checked without one', () => {
  const door = Object.assign({}, A, { openings: [{ from: 30, width: 38, sill: 0, head: 82.5 }] });
  const r = C.check(door, W.layout(door));
  assert.deepStrictEqual(r.rules.map((q) => q.id), ['kings', 'jacks', 'header', 'cripples-top', 'clear']);
  assert.strictEqual(r.done, true);
});
