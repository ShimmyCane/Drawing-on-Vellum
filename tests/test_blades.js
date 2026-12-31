// A board with a wave: a blade whose lower edge climbs and falls. Run: node --test tests/test_blades.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const V = require('../js/core/model.js');
require('../js/core/views.js');

const blade = { op: 'add', id: 'b', shape: 'box', center: [0, 0, 100], size: [200, 2, 12], wave: { rise: 8, period: 100, shift: 0 } };

test('a blade is cut into straight runs that meet, from end to end', () => {
  const runs = V.views.runs(V.applyOp(V.emptyModel(), blade).parts[0]);
  assert.deepStrictEqual(runs.map((r) => [r[0], r[1]]), [[-100, -50], [-50, 0], [0, 50], [50, 100]]);
  assert.deepStrictEqual(runs.map((r) => [r[2], r[3]]), [[2, -6], [-6, 2], [2, -6], [-6, 2]]);
});

test('a view draws one outline for each run', () => {
  const model = V.applyOp(V.emptyModel(), blade);
  assert.strictEqual(V.views.shapes(model, { kind: 'front' }).length, 4);
});

test('a wave deeper than the board is refused', () => {
  assert.throws(() => V.applyOp(V.emptyModel(), Object.assign({}, blade, { wave: { rise: 20, period: 100 } })), /wave/);
});
