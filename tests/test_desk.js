// The measures of the drafting table: where the tools lie and what a finger finds. node tests/test_desk.js
const assert = require('assert');
const { desk } = require('../js/core/desk.js');

const t = desk.edges(null);
assert.deepStrictEqual(t, desk.HOME);
for (const [id, x, y, a] of desk.spots(t)) {
  assert.ok(x > t.x0 && x < t.x1 && y > t.y0 && y < t.y1, `${id} lies on the table`);
  assert.ok(desk.RUNS[id], `${id} picks something up`);
  const mid = [x + 30 * desk.SIZE * Math.cos(a), y + 30 * desk.SIZE * Math.sin(a)];
  assert.strictEqual(desk.touch(t, mid, 2), id);
}
const c = desk.chestAt(t);
assert.strictEqual(desk.touch(t, [c.x + 10, c.y + 10], 2), 'chest');
assert.strictEqual(desk.touch(t, [100, 100], 5), null);
const wide = desk.edges({ x0: -500, y0: 0, x1: 3000, y1: 2000 });
assert.ok(wide.x0 < -500 && wide.x1 > 3000 + 300 && wide.y1 > 2000 + 150, 'the table grows round the sheets');
console.log('ok: desk');
