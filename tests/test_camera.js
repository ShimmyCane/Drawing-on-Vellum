// A camera standing in the model. Run: node --test tests/test_camera.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const C = require('../js/core/camera.js').camshot;
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.05, `${a} is not ${b}`);

test('an 18 mm lens sees 90 degrees, and back again', () => {
  close(C.fov(18), 90);
  close(C.lensFor(90), 18);
  assert.strictEqual(C.lensFor(170), C.LENS.least);
});
test('the camera stays level: a raised aim slides the picture instead', () => {
  const shot = C.kept({ eye: [0, 0, 66], aim: [0, 100, 116], lens: 18 }), f = C.frame(shot, 2);
  assert.deepStrictEqual(f.level, [0, 100, 66]);
  close(f.shift, 1); // half height at 100 in is 50 in
});
test('the aim is never on top of the eye', () => {
  assert.ok(C.away(C.make([5, 5], [5, 5])) >= C.NEAR - 0.05);
});
test('turning keeps the distance, walking moves both', () => {
  const shot = C.make([0, 0], [100, 0]);
  close(C.away(C.turn(shot, Math.PI / 2, 10)), 100);
  close(C.turn(shot, Math.PI / 2, 10).aim[2], C.EYE + 10);
  assert.deepStrictEqual(C.walk(shot, 50).eye, [50, 0, C.EYE]);
  assert.deepStrictEqual(C.walk(shot, 50).aim, [150, 0, C.EYE]);
});
test('stepping aside keeps the heading; turning round puts the target behind', () => {
  const shot = C.make([0, 0], [100, 0]);
  assert.deepStrictEqual(C.strafe(shot, 30).eye, [0, 30, C.EYE]);
  close(C.heading(C.strafe(shot, -30)), 0);
  close(C.about(shot).aim[0], -100);
});
