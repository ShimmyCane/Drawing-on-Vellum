// Section cuts through a 3-D view, and the cube that makes them. Run: node --test tests/test_slice.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const L = require('../js/core/slice.js').slice;
const close = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-3, `${what || ''} ${a} is not ${b}`);
const box = { min: [0, 0, 0], max: [400, 300, 200] }; // a model 400 x 300 x 200 in
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

test('an older cut at a height is a level cut; a list of planes is kept as it is', () => {
  assert.deepStrictEqual(L.planesOf({ at: 96 }), [{ n: [0, 0, 1], d: 96 }]);
  assert.deepStrictEqual(L.planesOf(null), []);
  assert.deepStrictEqual(L.planesOf({ planes: [{ n: [1, 0, 0], d: 5 }, { n: 'bad' }] }), [{ n: [1, 0, 0], d: 5 }]);
});
test('a face of the cube cuts through the middle of the model, taking away that side', () => {
  const top = L.onFace('top', box), front = L.onFace('front', box);
  assert.deepStrictEqual(top, { n: [0, 0, 1], d: 100 });
  assert.deepStrictEqual(front, { n: [0, -1, 0], d: -150 });
  assert.ok(L.keeps([front], [200, 250, 10]), 'the back half stays');
  assert.ok(!L.keeps([front], [200, 20, 10]), 'the front half goes');
  assert.ok(!L.keeps([top, front], [200, 250, 150]), 'two cuts: each takes its side');
  assert.strictEqual(L.onFace('nowhere', box), null);
});
test('sliding stops just outside the model on either side', () => {
  const p = L.onFace('right', box);
  close(L.slide(p, 50, box).d, 250);
  close(L.slide(p, 9999, box).d, 408, 'past the far side by 2 per cent');
  close(L.slide(p, -9999, box).d, -8);
});
test('turning keeps the cut one inch long and through the pivot, the point nearest the middle', () => {
  const p = L.onFace('top', box), q = L.rotate(p, [1, 0, 0], Math.PI / 2, box);
  close(Math.hypot(...q.n), 1);
  close(q.n[1], -1, 'a right-hand turn about x takes up (+z) to -y');
  close(dot(q.n, [200, 150, 100]), q.d, 'the middle is still on it');
  const r = L.rotate(L.slide(p, 30, box), [0, 0, 1], 1, box);
  assert.deepStrictEqual(r.n, [0, 0, 1], 'a level cut turned about z stays level');
  close(r.d, 130);
});
test('the view as seen: looking from the front, right is +x, up is +z', () => {
  const b = L.basis({ theta: 0, phi: Math.PI / 2 });
  [[1, 0, 0], [0, 0, 1], [0, 1, 0]].forEach((want, i) => ['right', 'up', 'ahead'][i] && want.forEach((n, k) => close(b[['right', 'up', 'ahead'][i]][k], n)));
  const shot = L.basis({ eye: [0, 0, 66], aim: [0, 100, 90] });
  assert.deepStrictEqual(shot.ahead.map(Math.round), [0, 1, 0], 'a shot stays level, whatever its aim');
  close(L.basis({ theta: 0, phi: 0.02 }).up[1], 1, 'from above, up the screen is north');
});
test('the cube shows the faces toward the view, and a tap finds the one under it', () => {
  const front = L.basis({ theta: 0, phi: Math.PI / 2 }), faces = L.cube(front, [100, 100], 60);
  assert.deepStrictEqual(faces.map((f) => f.id), ['front']);
  assert.strictEqual(L.faceAt(faces, [100, 100]), 'front');
  assert.strictEqual(L.faceAt(faces, [150, 100]), null);
  const corner = L.cube(L.basis({ theta: -0.75, phi: 1.12 }), [100, 100], 60);
  assert.deepStrictEqual(corner.map((f) => f.id).sort(), ['front', 'left', 'top']);
  assert.strictEqual(L.faceAt(corner, [100, 70]), 'top');
  // it turns with the view: from the back, the back face is the one seen
  assert.deepStrictEqual(L.cube(L.basis({ theta: Math.PI, phi: Math.PI / 2 }), [0, 0], 60).map((f) => f.id), ['back']);
});
test('a drag slides the cut the way its side points on the screen', () => {
  const front = L.basis({ theta: 0, phi: Math.PI / 2 });
  close(L.slideBy(front, [1, 0, 0], 10, 0, 2), 20, 'right on the screen is +x');
  close(L.slideBy(front, [0, 0, 1], 0, -10, 2), 20, 'up the screen is +z');
  assert.ok(Math.abs(L.slideBy(front, [0, -1, 0], 0, -10, 2)) === 20, 'a cut facing the eye slides with up and down');
});
test('the rings: one for each axis, found by a touch near them, and a drag round them turns', () => {
  const b = L.basis({ theta: 0, phi: Math.PI / 2 }), list = L.rings(b, [0, 0], 100);
  assert.deepStrictEqual(list.map((r) => r.id), ['x', 'y', 'z']);
  const y = list.find((r) => r.id === 'y'); // square to the screen from the front: a full circle
  assert.strictEqual(L.ringAt([y], [100, 0], 10).id, 'y');
  assert.strictEqual(L.ringAt([y], [50, 0], 10), null);
  const turn = L.turnBy(y, [0, 0], [100, 0], [0, -100]);
  close(Math.abs(turn), Math.PI / 2);
});
