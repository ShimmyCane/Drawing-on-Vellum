// Lengths as people write them, and as they are shown. Run: node tests/test_units.js
'use strict';
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/units.js');
const U = V.units;

test('lengths are read as people write them', () => {
  const table = [
    ['4\'-6 1/2"', 54.5], ['4\'6"', 54], ['4 ft 6 in', 54], ['4’-6”', 54], ['54"', 54], ['-3"', -3], ['3 1/2"', 3.5], ['1/2', 0.5],
    ['4', 48], ['0.5', 6], ['-6', -72], ['  12"  ', 12],
    ['1/0', null], ['3 0/0', null], ['0/0', null], ['4\' 1/0"', null],      // nothing goes over 0
    ['abc', null], ['', null], ['4 x 8', null], ['999999', null],
    ['.5', null],                                                            // not read: write 0.5
  ];
  for (const [text, want] of table) assert.strictEqual(U.parse(text), want, JSON.stringify(text));
});
test('a bare number is inches when asked', () => {
  assert.deepStrictEqual(['4', '0.5', '-6', '6"', '2\''].map((t) => U.parse(t, 'in')), [4, 0.5, -6, 6, 24]);
});
test('a size is two lengths, or one', () => {
  assert.deepStrictEqual(U.parseSize('4\' x 8\''), [48, 96]);
  assert.deepStrictEqual(U.parseSize('48 × 96', 'in'), [48, 96]);
  assert.deepStrictEqual(U.parseSize('30"'), [30, null]);
  for (const t of ['1 x 2 x 3', '4\' x', 'wide', '1/0 x 2']) assert.strictEqual(U.parseSize(t), null, t);
});
test('lengths are shown to the nearest eighth, and what is not a number shows nothing', () => {
  assert.deepStrictEqual([54.5, 48, 0.125, 0.06, -12, 1.99].map(U.format), ['4\'-6 1/2"', '4\'-0"', '1/8"', '0"', '-1\'-0"', '2"']);
  assert.deepStrictEqual([NaN, Infinity, -Infinity, undefined].map(U.format), ['', '', '', '']);
  for (const n of [0.125, 3.5, 54.5, 100.875]) assert.strictEqual(U.parse(U.format(n)), n, 'reads back');
});
