// What a line drawn by hand is read as. Run: node tests/test_reading.js
'use strict';
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/reading.js');
const R = V.reading;
const ring = (r, n) => Array.from({ length: n }, (_, i) => [r * Math.cos(i / (n - 1) * 2 * Math.PI), r * Math.sin(i / (n - 1) * 2 * Math.PI)]);

test('lines, circles, boxes and marks are told apart', () => {
  assert.strictEqual(R.classify([[0, 0], [10, 0.2]], 1).shape, 'line');
  assert.strictEqual(R.classify([[0, 0], [10, 0.2]], 1).direction, 'level');
  assert.strictEqual(R.classify([[0, 0], [0.1, 10]], 1).direction, 'upright');
  assert.strictEqual(R.classify(ring(5, 40), 1).shape, 'circle');
  assert.strictEqual(R.classify([[0, 0], [10, 0], [10, 6], [0, 6], [0, 0.5]], 1).shape, 'box');
  assert.strictEqual(R.classify([[0, 0], [0.5, 0.5]], 1).shape, 'mark');
  assert.strictEqual(R.classify([[0, 0], [5, 8], [10, 0], [15, 8]], 1).shape, 'freehand');
});
test('a stroke with one point is a mark, and one with none does not stop the reading', () => {
  const one = R.classify([[3, 4]], 1);
  assert.deepStrictEqual([one.shape, one.a, one.b, one.bbox, one.length], ['mark', [3, 4], [3, 4], [3, 4, 3, 4], 0]);
  const none = R.classify([], 1);
  assert.deepStrictEqual([none.shape, none.bbox, none.length], ['mark', null, 0]);
  assert.strictEqual(R.classify(undefined, 1).shape, 'mark');
});
test('how far a point is from a filled outline', () => {
  const sq = [[0, 0], [10, 0], [10, 10], [0, 10]];
  assert.strictEqual(R.away([5, 5], sq), 0);
  assert.strictEqual(R.away([13, 5], sq), 3);
  assert.strictEqual(R.away([1, 2], [[1, 5]]), 3);
});
