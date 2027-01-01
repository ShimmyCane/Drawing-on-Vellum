// Sheet numbers: their order, the next one, stacks, and the Sheets list as things lie. Run: node tests/test_numbers.js
'use strict';
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/numbers.js');
const N = V.numbers;

test('numbers go by letters, then by each figure', () => {
  assert.deepStrictEqual(['A10', 'B', 'A1.2', 'AA', 'A2', 'A1'].sort(N.compare), ['A1', 'A1.2', 'A2', 'A10', 'B', 'AA']);
  assert.strictEqual(N.compare('A', 'A0'), 0, 'a missing figure is 0');
  assert.strictEqual(N.compare('A1', 'A1.0'), 0);
  assert.ok(N.compare('A0', 'A1') < 0 && N.compare('A1', 'A10') < 0 && N.compare('A9', 'A10') < 0);
  assert.ok(N.compare('A1', 'x') < 0 && N.compare('', 'A') > 0, 'what is not a number goes last');
});
test('what is typed becomes a number, or nothing', () => {
  assert.deepStrictEqual(['a 1.1', 'b-2', 'A1.', 'c', '1A', 'ABC', 'A1.2.3.4.5', null].map(N.clean), ['A1.1', 'B2', 'A1', 'C', null, null, null, null]);
});
test('a new sheet takes the next letter; after Z the first free one; with all used, two letters', () => {
  assert.strictEqual(N.next([]), 'A');
  assert.strictEqual(N.next(['A', 'A1', 'C2']), 'D');
  assert.strictEqual(N.next(['B', 'Z']), 'A');
  const all = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));
  assert.strictEqual(N.next(all), 'AA');
  assert.strictEqual(N.next(all.concat('AA', 'AB')), 'AC');
});
test('stacks are offered where two or more sheets share a number', () => {
  assert.deepStrictEqual(N.stacks(['A', 'A1', 'A1.1', 'A2', 'B']), [{ key: 'A', count: 4 }, { key: 'A1', count: 2 }]);
  assert.ok(N.inStack('A1', 'A1.2') && N.inStack('A1', 'A1') && !N.inStack('A1', 'A10'));
  assert.strictEqual(N.level('A1.2'), 'A1');
});
test('the list puts each sheet under the one it lies on, and a ring of sheets still shows each once', () => {
  const s = (number) => ({ number }), a = s('A'), a1 = s('A1'), a12 = s('A1.2'), b = s('B');
  const none = () => null, list = (items, over) => N.tree(items, over || none, none).map((x) => `${x.item.number}:${x.depth}`);
  assert.deepStrictEqual(list([a, a1, a12, b]), ['A:0', 'A1:1', 'A1.2:2', 'B:0']);
  const p = s('P'), q = s('Q'), r = s('R'), ring = new Map([[p, q], [q, r], [r, p]]);
  const got = list([p, q, r], (x) => ring.get(x));
  assert.strictEqual(got.length, 3);
  assert.deepStrictEqual(got.map((x) => x[0]).sort(), ['P', 'Q', 'R']);
  assert.deepStrictEqual(list([p], () => p), ['P:0'], 'a sheet on itself');
});
test('asking for a stack out loud', () => {
  assert.deepStrictEqual(['Show me the A stack', 'I want to see the a one stack', 'the bee stack', 'stack the chairs'].map(N.ask), ['A', 'A1', 'B', null]);
});
