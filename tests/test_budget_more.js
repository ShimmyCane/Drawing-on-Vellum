// The canvas budget at its edges: no entries, one, very many, one larger than the whole budget, close-ups at the limit,
// ages and counts, entries that are broken, and what free() does with each sort of thing. Run: node tests/test_budget_more.js
'use strict';
const { test } = require('node:test'), assert = require('node:assert');
const V = Object.assign({}, require('../js/core/budget.js'), require('../js/board/images.js'), require('../js/board/sizes.js'));
const B = V.budget, Z = V.sizes, MB = B.MB;
const e = (key, bytes, seen, tiny) => ({ key, bytes, seen, tiny });

test('bytes: four for each pixel, and nothing for a side that is not a number', () => {
  assert.strictEqual(B.bytes(10, 10), 400);
  assert.strictEqual(B.bytes(4500, 3000), 4500 * 3000 * 4);
  for (const [w, h] of [[0, 5], [-1, 5], [5, -1], [NaN, 5], [5, undefined], [null, null], ['x', 3], [Infinity, 2]]) assert.strictEqual(B.bytes(w, h), 0, `${w} by ${h}`);
});
test('no entries, or one: nothing goes unless it is over the budget and unused', () => {
  assert.deepStrictEqual(B.evict([], 5, 100, 2), []);
  assert.deepStrictEqual(B.evict([], 5, 0, 0), []);
  assert.deepStrictEqual(B.evict([e('a', 10, 1)], 5, 100, 2), [], 'it fits');
  assert.deepStrictEqual(B.evict([e('a', 100, 1)], 5, 100, 2), [], 'exactly the budget fits');
  assert.deepStrictEqual(B.evict([e('a', 101, 1)], 5, 100, 2), ['a']);
  assert.deepStrictEqual(B.evict([e('a', 0, 1)], 5, 0, 2), [], 'nothing weighs nothing');
});
test('one entry larger than the whole budget: it goes when unused, and stays while it is shown', () => {
  const huge = e('big', 10 * B.PAGE, 3);
  assert.deepStrictEqual(B.evict([huge], 5, B.SHARE.prints, 0), ['big']);
  assert.deepStrictEqual(B.evict([Object.assign({}, huge, { seen: 5 })], 5, B.SHARE.prints, 0), [], 'seen now: it stays, over the budget');
  assert.deepStrictEqual(B.evict([Object.assign({}, huge, { seen: 9 })], 5, B.SHARE.prints, 0), [], 'seen after now: it stays too');
  assert.deepStrictEqual(B.evict([e('old', 10, 1), huge, e('new', 10, 4)], 5, 100, 0), ['old', 'big'], 'what is older goes first, then the big one, and then it fits');
});
test('ages: the longest unused goes first, and a tie keeps the order of the list', () => {
  const list = [e('c', 50, 3), e('a', 50, 1), e('b', 50, 2), e('d', 50, 3)];
  assert.deepStrictEqual(B.evict(list, 10, 100, 0), ['a', 'b']);
  assert.deepStrictEqual(B.evict(list, 10, 0, 0), ['a', 'b', 'c', 'd']);
  assert.deepStrictEqual(B.evict(list, 3, 0, 0), ['a', 'b'], 'what was seen at 3 is in use at 3');
  assert.deepStrictEqual(list.map((q) => q.key), ['c', 'a', 'b', 'd'], 'the list itself is not changed');
});
test('counts: tiny ones are counted, not weighed, and the oldest beyond the count go', () => {
  const tiny = [e('t1', 1e12, 1, true), e('t2', 1e12, 2, true), e('t3', 1e12, 3, true), e('t4', 1e12, 9, true)];
  assert.deepStrictEqual(B.evict(tiny, 5, 0, 4), [], 'as many as may stay');
  assert.deepStrictEqual(B.evict(tiny, 5, 0, 3), ['t1'], 'the one in use is counted too');
  assert.deepStrictEqual(B.evict(tiny, 5, 0, 2), ['t1', 't2']);
  assert.deepStrictEqual(B.evict(tiny, 5, 0, 0), ['t1', 't2', 't3'], 'even at none, the one in use stays');
  assert.deepStrictEqual(B.evict(tiny.concat(e('w', 10, 0)), 5, 100, 4), [], 'their bytes are not in the budget');
  assert.deepStrictEqual(B.evict(tiny.concat(e('w', 101, 0)), 5, 100, 4), ['w']);
});
test('very many entries: quick, and what stays fits', () => {
  const list = Array.from({ length: 100000 }, (_, i) => e(i, 1000 + (i % 7) * 100, i % 1000, i % 3 === 0));
  const t = Date.now(), gone = new Set(B.evict(list, 999, 10 * MB, 50));
  assert.ok(Date.now() - t < 3000, 'within 3 s');
  const kept = list.filter((q) => !gone.has(q.key));
  assert.ok(kept.filter((q) => !q.tiny && q.seen < 999).reduce((n, q) => n + q.bytes, 0) <= 10 * MB);
  assert.ok(kept.filter((q) => q.tiny && q.seen < 999).length <= 50);
  assert.ok(kept.filter((q) => q.seen >= 999).length === 100, 'all in use stay');
  assert.strictEqual(gone.size, new Set([...gone]).size);
});
test('a broken entry: a size that is not a number weighs nothing, and no time seen is the oldest', () => {
  assert.deepStrictEqual(B.evict([e('a', NaN, 1), e('b', 10, 2)], 5, 100, 0), [], 'one bad size does not empty the cache');
  assert.deepStrictEqual(B.evict([e('a', undefined, 1), e('b', 200, 2)], 5, 100, 0), ['a', 'b'], 'over the budget, it still goes in its turn');
  assert.deepStrictEqual(B.evict([e('b', 60, 2), e('a', 60, undefined), e('c', 60, NaN)], 5, 100, 0), ['a', 'c'], 'no time seen: oldest, in the order given');
  assert.deepStrictEqual(B.evict([e('a', -50, 1), e('b', 120, 2)], 5, 100, 0), ['a', 'b'], 'a size below nothing frees no room, so the next goes too');
  assert.deepStrictEqual(B.evict([e('a', -500, 1), e('b', 120, 2)], 5, 100, 0).length, 2, 'and does not hide what the others weigh');
});
test('close-ups at the limit: the few last used stay, and a close-up just at 30 paintings stays', () => {
  const live = (seen) => ({ w: 100, h: 100, seen, live: true }), step = (seen) => ({ w: 100, h: 100, seen, live: false });
  assert.deepStrictEqual(Z.toDrop([], 50, 0, 3), []);
  assert.deepStrictEqual(Z.toDrop([live(47), live(48), live(49)], 50, Infinity, 3), [], 'exactly the few kept');
  assert.deepStrictEqual(Z.toDrop([live(46), live(47), live(48), live(49)], 50, Infinity, 3), [0], 'one over: the oldest goes');
  assert.deepStrictEqual(Z.toDrop([live(20)], 50, Infinity, 3), [], 'unused for exactly 30 paintings: still kept');
  assert.deepStrictEqual(Z.toDrop([live(19)], 50, Infinity, 3), [0], 'unused for 31: it goes');
  assert.deepStrictEqual(Z.toDrop([live(50), live(50), live(50), live(50)], 50, 0, 3), [], 'all shown now: none goes, over the count and the budget');
  assert.deepStrictEqual(Z.toDrop([step(1), live(49)], 50, B.bytes(100, 100), 3).sort(), [0], 'the step goes to make room for the close-up');
  assert.deepStrictEqual(Z.toDrop([step(1), step(2)], 50, B.bytes(100, 100), 0), [0], 'no close-ups kept is still a budget for steps');
});
test('free: a canvas is emptied, a bitmap closed, and anything else left alone', () => {
  assert.doesNotThrow(() => { B.free(null); B.free(undefined); B.free(0); B.free(''); B.free(5); B.free('x'); B.free({}); B.free([]); });
  const canvas = { width: 800, height: 600, getContext() {} };
  B.free(canvas);
  assert.deepStrictEqual([canvas.width, canvas.height], [0, 0]);
  B.free(canvas);
  assert.deepStrictEqual([canvas.width, canvas.height], [0, 0], 'twice is the same as once');
  let closed = 0;
  const bitmap = { width: 8, height: 8, close() { closed++; } };
  B.free(bitmap);
  assert.deepStrictEqual([closed, bitmap.width], [1, 8], 'a bitmap is closed, not resized');
  const both = { width: 4, height: 4, close() { closed++; }, getContext() {} };
  B.free(both);
  assert.deepStrictEqual([closed, both.width], [2, 4], 'what can be closed is closed');
  const img = { width: 5, height: 5, src: 'x' }, odd = { width: 3, height: 3, close: 5, getContext: 'no' };
  B.free(img); B.free(odd);
  assert.deepStrictEqual([img.width, img.src, odd.width], [5, 'x', 3], 'an <img>, or something with close and getContext that are not functions, is left');
});
