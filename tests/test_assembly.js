// A wall as layers: the dew point, where it falls, vapour at each face, and the water and wind checks. The numbers are
// worked by hand in research/02_water/notes.md (section 3) and below; the R-values and perms are made up for the test.
// Run: node --test tests/test_assembly.js
const { test } = require('node:test'), assert = require('node:assert');
const V = require('../js/core/assembly.js'), A = V.assembly;
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not about ${b}`);

// Inside first. SI R-values, as in the research example.
const wall = () => [
  { name: 'inside film', r: 0.12, role: 'film' },
  { name: 'gypsum', r: 0.06, role: 'finish', perm: 50, thickness: 0.5 },
  { name: 'insulation', r: 2.5, role: 'insulation', perm: 30, thickness: 3.5 },
  { name: 'sheathing', r: 0.2, role: 'sheathing', perm: 0.7, thickness: 0.5 },
  { name: 'outside film', r: 0.04, role: 'film' },
];
const winter = { inside: { t: 21, rh: 0.4 }, outside: { t: -10, rh: 0.8 } };
const poly = { name: 'polyethylene', r: 0, role: 'vapour', perm: 0.06 };
const ruleOf = (out, id) => out.rules.find((r) => r.id === id);

test('the dew point of 21 C at 40% is about 6.9 C, and of 70 F at 40% about 44.6 F', () => {
  // g = ln 0.4 + 17.62 x 21 / 264.12 = -0.916 + 1.401 = 0.485; Td = 243.12 x 0.485 / (17.62 - 0.485) = 6.9
  near(A.dewPoint(21, 0.4), 6.9, 0.05, '21 C');
  // 70 F = 21.11 C; g = -0.916 + 1.408 = 0.491; Td = 119.49 / 17.13 = 6.98 C = 44.56 F
  near(A.dew(wall(), { unit: 'F', inside: { t: 70, rh: 0.4 }, outside: { t: 14 } }).dew, 44.56, 0.05, '70 F');
  assert.throws(() => A.dewPoint(21, 40), /share from 0 to 1/);
});

test('the temperature falls through each layer in step with its R-value', () => {
  const d = A.dew(wall(), winter);
  near(d.total, 2.92, 1e-9, 'total R');
  // q = 31 / 2.92 = 10.62; each face is the one before less R x q
  [21, 19.73, 19.09, -7.46, -9.58, -10].forEach((t, i) => near(d.faces[i], t, 0.01, `face ${i}`));
});

test('the dew point falls 46% of the way through the insulation, 1.33 from the inside air', () => {
  const p = A.dew(wall(), winter).plane;
  assert.strictEqual(p.layer, 2); assert.strictEqual(p.name, 'insulation');
  near(p.at, 0.46, 0.005, 'share of the insulation');          // (19.09 - 6.9) / (19.09 + 7.46) = 0.46
  near(p.r, 1.33, 0.005, 'R from the inside');                  // 0.12 + 0.06 + 0.46 x 2.5 = 1.33
});

test('a mild day puts no dew point in the wall, and a layer already that cold takes it at its face', () => {
  assert.strictEqual(A.dew(wall(), { inside: { t: 21, rh: 0.4 }, outside: { t: 15 } }).plane, null);
  const p = A.dew([{ name: 'glass', r: 1 }], { inside: { t: 21, rh: 0.99 }, outside: { t: 0 } }).plane;
  assert.strictEqual(p.layer, 0); near(p.at, 0.01, 0.01, 'at once');
});

test('vapour piles up on the inside face of the sheathing, and polyethylene on the warm side stops it', () => {
  // pv inside = 0.4 x 24.81 = 9.92 hPa; outside = 0.8 x 2.87 = 2.30. Vapour resistance 1/50 + 1/30 + 1/0.7 = 1.482.
  // At the insulation and sheathing face: 9.92 - 7.63 x 0.0533 / 1.482 = 9.65, but air at -7.46 C holds only 3.50.
  const v = A.dew(wall(), winter).vapour;
  assert.strictEqual(v.done, true); assert.deepStrictEqual(v.wet, [3]);
  near(v.pressure[3], 9.65, 0.01, 'vapour there'); near(v.most[3], 3.50, 0.01, 'the most it can hold');
  // With 1/0.06 = 16.67 more inside: 9.92 - 7.63 x 16.72 / 18.15 = 2.89, under 3.50.
  const l = wall(); l.splice(2, 0, poly);
  const w = A.dew(l, winter).vapour;
  assert.deepStrictEqual(w.wet, []); near(w.pressure[4], 2.89, 0.01, 'behind the poly');
});

test('with a perm missing, the vapour pass says it cannot tell, and which layer', () => {
  const l = wall(); delete l[2].perm;
  const out = A.check(l, winter);
  assert.strictEqual(out.dew.vapour.done, false); assert.deepStrictEqual(out.dew.vapour.missing, [2]);
  assert.strictEqual(ruleOf(out, 'wet').ok, null);
  assert.strictEqual(A.dew(wall(), { inside: { t: 21, rh: 0.4 }, outside: { t: -10 } }).vapour.done, false, 'no outside rh');
});

test('the vapour rules: a retarder has to be inside the dew plane, and two tight layers are one too many', () => {
  assert.strictEqual(ruleOf(A.check(wall(), winter), 'warm-side').ok, false);
  const inside = wall(); inside.splice(2, 0, poly);
  assert.strictEqual(ruleOf(A.check(inside, winter), 'warm-side').ok, true);
  const outside = wall(); outside.splice(4, 0, poly);                  // outside the sheathing: on the cold side
  assert.strictEqual(ruleOf(A.check(outside, winter), 'warm-side').ok, false);
  const both = wall(); both.splice(2, 0, poly); both.splice(5, 0, Object.assign({}, poly, { name: 'foil board' }));
  const r = ruleOf(A.check(both, winter), 'two-tight');
  assert.strictEqual(r.ok, false); assert.deepStrictEqual(r.layers, [2, 5]);
  assert.strictEqual(ruleOf(A.check(wall(), { inside: { t: 21, rh: 0.4 }, outside: { t: 15 } }), 'warm-side').ok, null, 'no plane, nothing to ask');
});

test('the water rules: a plane behind the cladding, the gap that cladding wants, and a way out at the foot', () => {
  const clad = (kind, gap) => wall().slice(0, 4).concat([{ name: 'house wrap', r: 0, role: 'wrb', perm: 50 }],
    gap ? [{ name: 'air gap', r: 0.15, role: 'gap', thickness: gap, perm: 1000 }] : [], [{ name: kind, r: 0.1, role: 'cladding', kind, perm: 10 }],
    [{ name: 'outside film', r: 0.04, role: 'film' }]);
  const ok = (l, id, base) => ruleOf(A.check(l, winter, base), id).ok;
  assert.strictEqual(ok(wall(), 'plane'), false);
  assert.strictEqual(ok(clad('lap', 0.0625), 'plane'), true);
  assert.strictEqual(ok(clad('lap', 0.0625), 'plane-inside'), true);
  assert.strictEqual(ok(clad('brick', 0.75), 'gap'), false, 'brick wants about 1 in');
  assert.strictEqual(ok(clad('brick', 1), 'gap'), true);
  assert.strictEqual(ok(clad('siding'), 'gap'), null, 'a cladding the research has no gap for');
  assert.strictEqual(ok(clad('brick', 1), 'foot'), null, 'the section does not say');
  assert.strictEqual(ok(clad('brick', 1), 'foot', { flashing: true }), false, 'brick needs weeps too');
  assert.strictEqual(ok(clad('brick', 1), 'foot', { flashing: true, weeps: true }), true);
  assert.strictEqual(ok(clad('lap', 0.0625), 'foot', { flashing: true }), true);
  const flipped = clad('lap', 0.0625); flipped.splice(4, 1); flipped.splice(6, 0, { name: 'house wrap', r: 0, role: 'wrb' });
  assert.strictEqual(ok(flipped, 'plane-inside'), false, 'wrap outside the siding');
});

test('the wind rule: a framed wall wants sheathing or a brace; a wall with no framing is not asked', () => {
  const framed = wall(); framed.splice(2, 0, { name: 'studs', r: 0, role: 'framing' });
  assert.strictEqual(ruleOf(A.check(framed, winter), 'brace').ok, true);
  const bare = framed.filter((l) => l.role !== 'sheathing');
  assert.strictEqual(ruleOf(A.check(bare, winter), 'brace').ok, false);
  assert.strictEqual(ruleOf(A.check(bare, winter, { braced: true }), 'brace').ok, true, 'let-in brace');
  assert.strictEqual(ruleOf(A.check(wall(), winter), 'brace').ok, null);
});

test('laps: each upper piece of a membrane lies outside the one below it', () => {
  const right = [{ name: 'bottom course', z0: 0, z1: 40, d: 1 }, { name: 'next course', z0: 34, z1: 74, d: 1.02 }];
  assert.deepStrictEqual(A.laps(right), []);
  const wrong = [right[0], Object.assign({}, right[1], { d: 0.98 })];
  assert.deepStrictEqual(A.laps(wrong), [{ upper: 1, lower: 0 }]);
  assert.deepStrictEqual(A.laps([right[0], { name: 'apart', z0: 50, z1: 80, d: 0.5 }]), [], 'no overlap, nothing to lap');
});

test('bad layers are named', () => {
  assert.throws(() => A.dew([], winter), /at least one layer/);
  assert.throws(() => A.dew([{ name: 'stud', r: -1 }], winter), /layer 1 \(stud\) needs an R-value/);
  assert.throws(() => A.dew([{ name: 'wrap', r: 0 }], winter), /no R-value/);
});
