// Stone and gravel on an area of thousands of corners: the same stones as before, and quick. Run: node --test tests/test_hatches_big.js
const { test } = require('node:test'), assert = require('node:assert');
const V = require('../js/core/drafting.js');
const G = V.geo, H = V.hatches, fast = G.prepare;
// What the patterns were cut with before: every question asked of every edge.
const slow = (poly) => ({ inside: (p) => G.inside(p, poly), clipRun: (pts) => G.clipRun(pts, poly) });
const wavy = (n, r) => Array.from({ length: n }, (_, i) => { const a = (i / n) * G.TAU, k = r * (1 + 0.15 * Math.sin(a * 7)); return [k * Math.cos(a), k * Math.sin(a)]; });
const L = [[0, 0], [40, 0], [40, 60], [20, 60], [20, 30], [0, 30]];
const hatch = (pattern, pts, angle) => ({ id: 'h', kind: 'hatch', pattern, pts, angle, spacing: H.spacingFor(pattern, 1, pts), bare: true });
function both(it) {
  G.prepare = slow;
  try { var before = H.fill(it()); } finally { G.prepare = fast; }
  return [before, H.fill(it())];
}

test('every pattern is cut as before, on an L and on an area of 300 corners', () => {
  for (const [name, pts] of [['L', L], ['300 corners', wavy(300, 30)]]) for (const p of H.LIST) for (const angle of [0, 30]) {
    const [before, now] = both(() => hatch(p.id, pts, angle));
    assert.deepStrictEqual(now, before, `${p.id} at ${angle} on ${name}`);
  }
});
test('inside and cut runs agree with inside() and clipRun(), also on corners and edges', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, q = (n) => Math.round(n * 4) / 4;   // on a grid, so many fall on an edge
  for (let k = 0; k < 10; k++) {
    const n = 5 + Math.floor(rnd() * 300), poly = Array.from({ length: n }, (_, i) => { const a = (i / n) * G.TAU, r = 20 * (0.3 + rnd()); return [q(r * Math.cos(a)), q(r * Math.sin(a))]; });
    const P = G.prepare(poly);
    for (let j = 0; j < 500; j++) {
      const run = [[q(rnd() * 60 - 30), q(rnd() * 60 - 30)]];
      for (let m = 0; m < 4; m++) run.push([run[m][0] + q(rnd() * 10 - 5), run[m][1] + q(rnd() * 10 - 5)]);
      assert.strictEqual(P.inside(run[0]), G.inside(run[0], poly));
      assert.deepStrictEqual(P.clipRun(run), G.clipRun(run, poly));
    }
  }
  assert.deepStrictEqual(G.prepare([[0, 0], [1, 0]]).clipRun([[0, 0], [1, 1]]), [], 'a flat shape has no inside');
});
test('stone and gravel on an area of 5,000 corners are quick, and the same each time', () => {
  const ring = wavy(5000, 100), took = {};
  for (const id of ['stone', 'gravel']) {
    const t = Date.now(), out = H.fill(hatch(id, ring, 0));
    took[id] = Date.now() - t;
    assert.ok(out.length > 1000, `${id}: ${out.length} stones`);
    assert.deepStrictEqual(H.fill(hatch(id, ring, 0)), out, `${id} is the same each time`);
  }
  console.log(`stone ${took.stone} ms, gravel ${took.gravel} ms (before the grid: about 1,700 and 9,900 ms)`);
  assert.ok(took.stone + took.gravel < 3000, `${took.stone + took.gravel} ms`);
});
