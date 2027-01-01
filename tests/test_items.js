// What lies on a sheet: its box, kept once worked out, and how near a point is to it. Run: node tests/test_items.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/items.js');
require('../js/core/drafting.js');
const I = V.items;
// The box as it was worked out before it was kept: from every point of the shape.
function fresh(it) {
  const s = I.shape(it), out = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of s.paths.concat(s.areas).flat()) {
    out[0] = Math.min(out[0], p[0]); out[1] = Math.min(out[1], p[1]); out[2] = Math.max(out[2], p[0]); out[3] = Math.max(out[3], p[1]);
  }
  return out[0] === Infinity ? null : out;
}
const line = { id: 'a', kind: 'ink', pts: Array.from({ length: 3000 }, (_, i) => [i / 10, Math.sin(i / 50) * 4, 0.5]) };
const kinds = [line, { id: 'b', kind: 'line', a: [1, 2], b: [7, -3] }, { id: 'c', kind: 'circle', c: [0, 0], r: 5 },
  { id: 'd', kind: 'rect', at: [2, 2], w: 4, h: 3, angle: 0.3 },
  { id: 'e', kind: 'text', at: [0, 0], text: 'TWO\nLINES', h: 0.5 }, { id: 'f', kind: 'picture', u: 1, v: 1, w: 3, h: 2 },
  { id: 'g', kind: 'poly', pts: [[0, 0], [4, 0], [4, 4]], closed: true }];

test('the box is worked out once: the same frozen array, with the same numbers as before', () => {
  for (const it of kinds) {
    const b = I.box(it);
    assert.strictEqual(I.box(it), b, it.kind);
    assert.ok(Object.isFrozen(b), it.kind);
    assert.deepStrictEqual([...b], fresh(it), it.kind);
  }
  assert.strictEqual(I.box({ id: 'z', kind: 'ink', pts: [] }), null);
  assert.strictEqual(I.box({ id: 'z', kind: 'from-a-later-version' }), null);
});
test('a changed item is a new record, and has a box of its own', () => {
  const it = { id: 'b', kind: 'line', a: [0, 0], b: [10, 0] }, moved = I.transform(it, { du: 5, dv: 1 });
  assert.notStrictEqual(I.box(moved), I.box(it));
  assert.deepStrictEqual([...I.box(moved)], [5, 1, 15, 1]);
  assert.deepStrictEqual([...I.box(it)], [0, 0, 10, 0]);
});
test('the box round several is new each time, and may be changed', () => {
  const one = I.bounds([kinds[1]]);
  assert.deepStrictEqual(one, [...I.box(kinds[1])]);
  assert.notStrictEqual(one, I.box(kinds[1]));
  one[0] = 99;
  assert.strictEqual(I.box(kinds[1])[0], 1);
  assert.deepStrictEqual(I.bounds([kinds[1], kinds[5]]), [1, -3, 7, 3]);
  assert.strictEqual(I.bounds([]), null);
});
test('how near: inside an area is 0, else to the nearest piece of line', () => {
  assert.strictEqual(I.near(kinds[5], [2, 2]), 0);
  assert.strictEqual(I.near({ id: 'l', kind: 'line', a: [0, 0], b: [10, 0] }, [5, 3]), 3);
  assert.strictEqual(I.near({ id: 'l', kind: 'line', a: [0, 0], b: [10, 0] }, [13, 4]), 5);
  assert.strictEqual(I.near({ id: 'l', kind: 'line', a: [2, 2], b: [2, 2] }, [5, 6]), 5, 'a line with no length is a point');
  assert.ok(!('inside' in I) && !('dist' in I) && !('toSegment' in I), 'those are V.geo');
});
