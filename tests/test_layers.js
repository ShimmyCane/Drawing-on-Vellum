// The layers of the model: one for each accepted version. Run: node --test tests/test_layers.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const Y = require('../js/core/layers.js').layers;
const e = (rev, id, note, more) => Object.assign({ id: `e-${id}`, status: 'accepted', rev, note, op: { op: 'add', id } }, more);
const entries = [
  e(0, 'seed-1'),
  e(1, 'stud-1', 'Layer 1: Wall framing'), e(1, 'stud-2', 'Layer 1: Wall framing'),
  e(2, 'rafter-1', 'Layer 2: Roof framing'),
  e(2, 'stud-1', 'Layer 2: Roof framing', { op: { op: 'move', id: 'stud-1', by: [0, 0, 1] } }),
  e(3, 'ply-1'),
  e(null, 'idea-1', 'a proposal', { status: 'proposed' }),
  e(4, 'gone-1', 'Layer 4: Taken back', { deleted: true }),
];

test('one layer for each accepted version, named by the note its parts carry', () => {
  assert.deepStrictEqual(Y.list(entries), [
    { rev: 0, name: 'At the start', parts: 1 },
    { rev: 1, name: 'Wall framing', parts: 2 },
    { rev: 2, name: 'Roof framing', parts: 1 },
    { rev: 3, name: 'Version 3', parts: 1 },
  ]);
  assert.deepStrictEqual(Y.list([]), []);
  assert.deepStrictEqual(Y.list(null), []);
});
test('the parts of the layers left out: only what they added', () => {
  assert.deepStrictEqual([...Y.partsIn(entries, [1])].sort(), ['stud-1', 'stud-2']);
  assert.deepStrictEqual([...Y.partsIn(entries, new Set([2, 3]))].sort(), ['ply-1', 'rafter-1'], 'moving a stud does not make it the roof\'s');
  assert.strictEqual(Y.partsIn(entries, []).size, 0);
  assert.strictEqual(Y.partsIn(entries, [4]).size, 0, 'a deleted entry is in no layer');
});
test('a list of layers left out: in order, no repeats, empty is none', () => {
  assert.deepStrictEqual(Y.toggle(null, 3), [3]);
  assert.deepStrictEqual(Y.toggle([3], 1), [1, 3]);
  assert.strictEqual(Y.toggle([3], 3), null);
  assert.deepStrictEqual(Y.off([2, 2, 'x', 1]), [1, 2]);
});
test('a note names its layer without its number; words of any case', () => {
  assert.strictEqual(Y.named('layer 12 - Stone-coated metal tile', 12), 'Stone-coated metal tile');
  assert.strictEqual(Y.named('Stucco', 7), 'Stucco');
  assert.strictEqual(Y.named('', 0), 'At the start');
});
