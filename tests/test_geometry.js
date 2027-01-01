// Points and lines on a sheet: even steps, crossings, rubbing out, and the area round a point. Run: node tests/test_geometry.js
'use strict';
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/geometry.js');
require('../js/core/region.js');
const G = V.geo;

test('even steps along a line, with none, one point or no points', () => {
  assert.deepStrictEqual(G.even([[0, 0], [10, 0], [10, 10]], 4), [[0, 0], [5, 0], [10, 0], [10, 5], [10, 10]]);
  assert.deepStrictEqual(G.even([[0, 0], [10, 0]], 0), [[0, 0]]);
  assert.deepStrictEqual(G.even([[3, 4, 0.5]], 2), [[3, 4], [3, 4], [3, 4]]);
  assert.deepStrictEqual(G.even([], 3), []);
  assert.deepStrictEqual(G.even([[0, 0], [0, 0], [6, 0]], 2), [[0, 0], [3, 0], [6, 0]], 'a point twice');
});
test('lines cross where they cross; parallel and overlapping ones do not', () => {
  assert.deepStrictEqual(G.crossing([0, 0], [10, 10], [0, 10], [10, 0]), [5, 5]);
  assert.strictEqual(G.crossing([0, 0], [1, 1], [0, 10], [10, 0]), null, 'too short');
  assert.deepStrictEqual(G.crossing([0, 0], [1, 1], [0, 10], [10, 0], true), [5, 5], 'run on past the end');
  assert.strictEqual(G.crossing([0, 0], [10, 0], [0, 1], [10, 1]), null, 'parallel');
  assert.strictEqual(G.crossing([0, 0], [10, 0], [5, 0], [15, 0]), null, 'overlapping');
  assert.strictEqual(G.crossing([0, 0], [10, 0], [5, 0], [15, 0], true), null);
});
test('rubbing right on a long line takes out just that bit, at any length', () => {
  assert.deepStrictEqual(G.rub([[0, 0], [500, 0]], [186.5, 0], 0.25), [[[0, 0], [186.25, 0]], [[186.75, 0], [500, 0]]]);
  const far = G.rub([[0, 0], [1e6, 0]], [123456.7, 0.1], 0.5);
  assert.strictEqual(far.length, 2);
  assert.ok(far[0][1][0] < 123456.3 && far[0][1][0] > 123455.9 && far[1][0][0] > 123457.1 && far[1][0][0] < 123457.4);
  assert.strictEqual(G.rub([[0, 0], [1e6, 0]], [5e5, 1], 0.5), null, 'not touched');
});
test('rubbing a short line gives what it always gave', () => {
  assert.deepStrictEqual(G.rub([[0, 0, 0.5], [10, 0, 0.5], [10, 10, 0.5]], [10, 5], 1),
    [[[0, 0, 0.5], [10, 0, 0.5], [10, 4, 0.5]], [[10, 6, 0.5], [10, 10, 0.5]]]);
  assert.deepStrictEqual(G.rub([[0, 0], [10, 0]], [0, 0], 2), [[[2, 0], [10, 0]]]);
  assert.deepStrictEqual(G.rub([[0, 0], [8, 0]], [4, 0], 2, (q) => q[0] > 4), [[[0, 0], [4, 0]], [[6, 0], [8, 0]]], 'the shield keeps one side');
  assert.deepStrictEqual(G.rub([[0, 0], [1, 0]], [0.5, 0], 5), []);
});
test('the area round a point in a window with no size is none, not an error', () => {
  const square = [[[-5, -5], [5, -5], [5, 5], [-5, 5], [-5, -5]]];
  assert.ok(V.region.around(square, [0, 0], { u0: -10, v0: -10, w: 20, h: 20 }).length >= 4);
  for (const win of [{ w: 0, h: 20 }, { w: 20, h: 0 }, { w: NaN, h: 20 }, { w: -20, h: 20 }, { w: 1, h: 1e7 }])
    assert.strictEqual(V.region.around(square, [0, 0], Object.assign({ u0: -10, v0: -10 }, win)), null, JSON.stringify(win));
});
