// Walking through a 3-D view with the keys. Run: node --test tests/test_walk.js
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const V = require('../js/core/walk.js');
const W = V.walking, C = V.camshot;
const close = (a, b, what) => assert.ok(Math.abs(a - b) < 0.05, `${what || ''} ${a} is not ${b}`);
const start = () => C.make([0, 0], [120, 0]); // at the origin, looking along +x
const key = (code, more) => Object.assign({ code, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false }, more);

test('the keys by where they are: WASD, Q and E, X, the arrows; nothing else', () => {
  for (const c of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyX', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])
    assert.ok(W.isWalkKey(key(c)), c);
  for (const c of ['KeyZ', 'KeyF', 'Space', 'Escape', 'Digit1']) assert.ok(!W.isWalkKey(key(c)), c);
  assert.ok(W.isWalkKey(key('KeyW', { shiftKey: true })), 'Shift walks faster, it is still walking');
  for (const m of ['ctrlKey', 'metaKey', 'altKey']) assert.ok(!W.isWalkKey(key('KeyS', { [m]: true })), `${m}+S stays the page's`);
  assert.ok(!W.isWalkKey(null));
});
test('what the held keys ask for, and keys that pull apart cancel', () => {
  assert.deepStrictEqual(W.motion(['KeyW']), { ahead: 1, aside: 0, turn: 0 });
  assert.deepStrictEqual(W.motion(['KeyS', 'KeyQ']), { ahead: -1, aside: 1, turn: 0 });
  assert.deepStrictEqual(W.motion(['KeyA']), { ahead: 0, aside: 0, turn: 1 });
  assert.deepStrictEqual(W.motion(['KeyD', 'KeyE']), { ahead: 0, aside: -1, turn: -1 });
  assert.ok(W.still(W.motion(['KeyW', 'KeyS'])));
  assert.deepStrictEqual(W.motion(['KeyW', 'ArrowUp']).ahead, 1, 'W and Up together are no faster');
  assert.ok(W.still(W.motion(['KeyX'])), 'X turns once on its press, not while held');
  assert.ok(W.still(W.motion(new Set())));
});
test('W walks 4 feet a second, Shift three times that, level and at eye height', () => {
  const s = W.step(start(), W.motion(['KeyW']), 0.05);
  close(s.eye[0], 2.4, 'forward'); close(s.eye[1], 0); close(s.eye[2], C.EYE, 'eye height');
  close(s.aim[0] - s.eye[0], 120, 'the aim goes along'); close(s.aim[2], C.EYE);
  close(W.step(start(), W.motion(['KeyW']), 0.05, true).eye[0], 7.2, 'Shift');
  close(W.step(start(), W.motion(['KeyS']), 0.05).eye[0], -2.4, 'back');
});
test('Q steps left and E right, still facing the same way', () => {
  const q = W.step(start(), W.motion(['KeyQ']), 0.1), e = W.step(start(), W.motion(['KeyE']), 0.1);
  close(q.eye[1], 4.8, 'left is +y when facing +x'); close(q.eye[0], 0);
  close(e.eye[1], -4.8, 'right'); close(C.heading(q), 0, 'facing'); close(C.heading(e), 0);
});
test('A turns left and D right, 90 degrees a second, standing still', () => {
  const a = W.step(start(), W.motion(['KeyA']), 0.1), d = W.step(start(), W.motion(['KeyD']), 0.1);
  close(C.heading(a), Math.PI / 20); close(C.heading(d), -Math.PI / 20);
  assert.deepStrictEqual(a.eye, start().eye);
  close(C.away(a), 120, 'the aim stays as far');
});
test('walking on a slant is no faster than walking straight', () => {
  const s = W.step(start(), W.motion(['KeyW', 'KeyQ']), 0.1);
  close(Math.hypot(s.eye[0], s.eye[1]), 4.8);
});
test('a slow frame moves a tenth of a second at most; no time, no move', () => {
  close(W.step(start(), W.motion(['KeyW']), 3).eye[0], 4.8);
  assert.deepStrictEqual(W.step(start(), W.motion(['KeyW']), 0), start());
  assert.deepStrictEqual(W.step(start(), W.motion([]), 0.05), start());
});
test('X turns round: the target goes behind, as far and as high', () => {
  const up = C.kept(Object.assign(start(), { aim: [120, 0, 90] })), back = C.about(up);
  close(back.aim[0], -120); close(back.aim[1], 0); close(back.aim[2], 90);
  assert.deepStrictEqual(back.eye, up.eye);
  assert.deepStrictEqual(C.about(back).aim.map((n) => Math.round(n) + 0), up.aim.map((n) => n + 0));
});
test('a shot keeps what else it carries (the plan it stands on, a walked mark)', () => {
  const s = W.step(C.make([0, 0], [120, 0], { from: 'p1', walked: true }), W.motion(['KeyE', 'KeyA']), 0.05);
  assert.strictEqual(s.from, 'p1'); assert.strictEqual(s.walked, true);
});
