// The page's canvas budget: the shares add up, close-ups count, what goes goes in the same order, and what goes is freed.
// Run: node --test tests/test_budget.js
const { test } = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path'), vm = require('vm');
const V = Object.assign({}, require('../js/core/budget.js'), require('../js/board/images.js'), require('../js/board/sizes.js'));
const B = V.budget, T = V.tiers, Z = V.sizes, MB = B.MB;

test('the shares and the room for the screens fit the page', () => {
  const shares = Object.values(B.SHARE).reduce((n, q) => n + q, 0);
  assert.ok(shares + B.ROOM <= B.PAGE, `${shares / MB} MB + ${B.ROOM / MB} MB is over ${B.PAGE / MB} MB`);
  assert.strictEqual(B.PAGE, 384 * MB, 'one figure for the page, written in core/budget.js');
  assert.ok(B.SHARE.prints >= B.SHARE.sheets && B.SHARE.sheets >= B.SHARE.stills, 'prints need the most');
});
test('the board\'s two screen canvases fit the room, at 2x on the largest iPad', () => {
  assert.ok(2 * B.bytes(2732, 2048) < B.ROOM / 2);
});
test('prints: the small pages, counted, and the rest, weighed, fit their share', () => {
  assert.strictEqual(T.TINY_BYTES, B.bytes(T.TIERS[0][1], T.TIERS[0][1]), 'a small page is at most its long side square');
  assert.ok(T.BUDGET + T.TINY * T.TINY_BYTES <= B.SHARE.prints);
  assert.ok(T.BUDGET > B.bytes(4500, 4500 / Math.SQRT2), 'the sharpest page of a set fits on its own');
  assert.strictEqual(T.evict, B.evict, 'one rule for what goes');
});
test('sheets: the close-ups kept fit the share, with room for pictures', () => {
  assert.strictEqual(Z.BUDGET, B.SHARE.sheets);
  assert.ok(Z.LIVE * B.bytes(2732, 2048) < Z.BUDGET, 'the close-ups kept, each the whole screen of the largest iPad');
});
test('stills: two at the largest size fit their share', () => assert.ok(2 * B.bytes(2600, 1950) <= B.SHARE.stills));

// The rule sizes.js had before close-ups were counted, for the same list.
function before(list, clock, budget, most) {
  const out = [], lives = list.map((e, at) => ({ e, at })).filter((q) => q.e.live).sort((a, b) => a.e.seen - b.e.seen);
  lives.forEach((q, i) => {
    if (q.e.seen < clock - 30 || (q.e.seen < clock && lives.length - i > most)) out.push(q.at);
  });
  const steps = list.map((e, at) => ({ e, at })).filter((q) => !q.e.live);
  let held = steps.reduce((n, q) => n + q.e.w * q.e.h * 4, 0);
  for (const q of steps.sort((a, b) => a.e.seen - b.e.seen)) {
    if (held <= budget || q.e.seen >= clock) break;
    held -= q.e.w * q.e.h * 4;
    out.push(q.at);
  }
  return out;
}
const random = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const step = (seen, w = 1600, h = 1200) => ({ w, h, seen, live: false });
const live = (seen, w = 2732, h = 2048) => ({ w, h, seen, live: true });

test('with no close-ups, kept pictures go in the same order as before', () => {
  const r = random(7);
  for (let n = 0; n < 200; n++) {
    const list = Array.from({ length: 1 + Math.floor(r() * 40) }, () => step(Math.floor(r() * 50), [320, 800, 1600][Math.floor(r() * 3)], 200 + Math.floor(r() * 1200)));
    assert.deepStrictEqual(Z.toDrop(list, 50, Z.BUDGET, Z.LIVE), before(list, 50, Z.BUDGET, Z.LIVE));
  }
});
test('close-ups past the few kept, or long unused, go as before', () => {
  const list = [live(1), live(20), live(40), live(45), live(48), live(50)];
  const gone = Z.toDrop(list, 50, Infinity, 3);
  assert.deepStrictEqual(gone.sort(), before(list, 50, Infinity, 3).sort());
  assert.deepStrictEqual(gone.sort(), [0, 1, 2]);
});
test('close-ups count in the budget: an old step goes to make room, and nothing shown now goes', () => {
  const steps = [step(10), step(20), step(30)], budget = steps.reduce((n, e) => n + B.bytes(e.w, e.h), 0);
  assert.deepStrictEqual(Z.toDrop(steps, 50, budget, 3), [], 'the steps alone fit');
  assert.deepStrictEqual(Z.toDrop(steps.concat(live(50)), 50, budget, 3), [0, 1, 2], 'a close-up in use pushes out the steps, oldest first');
  assert.deepStrictEqual(Z.toDrop([step(10), live(40), step(50)], 50, B.bytes(1600, 1200), 3), [0, 1], 'an unused close-up goes too, by age');
  assert.deepStrictEqual(Z.toDrop([step(50), live(50)], 50, 0, 3), [], 'what is shown now stays, over the budget');
});

test('free gives a canvas back, closes a bitmap, and leaves anything else', () => {
  const canvas = { width: 800, height: 600, getContext() {} }, bitmap = { width: 8, height: 8, closed: false, close() { this.closed = true; } }, img = { width: 5, height: 5 };
  B.free(canvas);
  B.free(bitmap);
  B.free(img);
  B.free(null);
  assert.deepStrictEqual([canvas.width, canvas.height, bitmap.closed, img.width], [0, 0, true, 5]);
});

// sheetlist.js on a page that takes its command and feature and does nothing with them.
const world = { VL: { command() {}, feature() {}, budget: B } };
world.window = world;
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'features', 'sheetlist.js'), 'utf8'), world);
test('a list keeps a sheet\'s picture until the sheet or what is on it changes, and frees what it lets go', () => {
  const items = { a: [], b: [] }, made = [];
  const app = {
    doc: { items: (id) => items[id] },
    model: () => null,
    board: { picture: (s, w) => (made.push(s.id), { width: w, height: w, getContext() {}, setAttribute() {} }) },
  };
  const pics = world.VL.sheetPictures(app, 176), a = { id: 'a' }, b = { id: 'b', kind: 'view' };
  const first = pics.get(a);
  assert.strictEqual(pics.get(a), first, 'the same sheet, the same picture, between keys');
  items.a = [{ id: 1 }];
  const second = pics.get(a);
  assert.notStrictEqual(second, first);
  assert.strictEqual(first.width, 0, 'the old picture is freed');
  pics.get(b);
  assert.deepStrictEqual(made, ['a', 'a', 'b']);
  pics.clear();
  assert.deepStrictEqual([second.width, pics.size()], [0, 0]);
});
test('a canvas is never larger than Safari on an iPad will draw into; most pages are not made smaller', () => {
  assert.ok(B.AREA < 4096 * 4096, 'under 4096 x 4096 pixels');
  assert.strictEqual(B.fit(4500, 4500 / Math.SQRT2), 1, 'an A-size page at its sharpest');
  assert.strictEqual(B.fit(4500, 3000), 1, 'a 24 x 36 sheet');
  for (const [w, h] of [[4500, 4500], [4500, 3900], [4500, 4400.5]]) {
    const k = B.fit(w, h), area = Math.round(w * k) * Math.round(h * k);
    assert.ok(k < 1 && area <= 4096 * 4096 && area > B.AREA * 0.99, `${w} x ${h}: ${k}, ${area} pixels`);
  }
  assert.strictEqual(B.fit(NaN, 100), 1, 'a side that is not a number is left alone');
});
