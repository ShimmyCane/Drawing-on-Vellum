// Words wrapped to a width, and the line of a section at any size. Run: node tests/test_annotate.js
'use strict';
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/annotate.js');
const A = V.annotate;

test('words wrap at spaces, and a long word is cut between its letters', () => {
  assert.deepStrictEqual(A.wrap('Weep holes at 32" o.c.', 5, 1), ['Weep', 'holes', 'at 32"', 'o.c.']);
  assert.deepStrictEqual(A.wrap('one two\nthree', 0, 1), ['one two', 'three'], 'no width: only at new lines');
  assert.deepStrictEqual(A.wrap('abcdefghij', 3, 1), ['abc', 'defg', 'hij']);
  assert.deepStrictEqual(A.wrap(null, 5, 1), ['']);
  assert.deepStrictEqual(A.wrap('x', 0.1, 1), ['x'], 'one letter stays, however narrow');
});
test('an emoji is never cut in half', () => {
  assert.deepStrictEqual(A.wrap('😀😀😀😀', 1, 1), ['😀', '😀', '😀', '😀']);
  for (const line of A.wrap('ok 👍🏽 done 🎉🎉🎉 yes', 2.5, 1)) assert.ok(!/[\ud800-\udbff](?![\udc00-\udfff])|(^|[^\ud800-\udbff])[\udc00-\udfff]/.test(line), line);
});
test('a section line of no size, or a size below 0, still draws and ends', () => {
  const sizes = [1, 0, -1, NaN, undefined, 1e-12].map((h) => A.cutPrims({ a: [0, 0], b: [50, 0], h }).length);
  assert.ok(sizes.every((n) => n > 4 && n < 10000), String(sizes));
  assert.strictEqual(A.cutSize({ a: [0, 0], b: [50, 0], h: -2 }), 1.25);
  assert.strictEqual(A.cutSize({ a: [0, 0], b: [50, 0], h: 2 }), 2);
});
