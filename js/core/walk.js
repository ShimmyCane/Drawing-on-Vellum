/* Drawing on Vellum: walking through the model with the keys, as in a game. W and S walk forward and back, A and D turn
   left and right, Q and E step to the side, X turns round. The arrows walk and turn too. Keys are read by where they are
   on the keyboard (event.code), so the same fingers work on any layout. Shift goes three times as fast. The camera is
   a shot (core/camera.js): it stays level and at its eye height. Pure (tests/test_walk.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports && !V.camshot) require('./camera.js');
  const SPEED = { walk: 48, turn: Math.PI / 2, fast: 3 }, // inches a second (4 feet), radians a second (90 degrees)
    LONGEST = 0.1; // seconds: a slow frame or a tab coming back does not throw the camera across the house
  // The key and what it does while it is held: ahead and aside are -1, 0 or 1; turn is + to the left.
  const KEYS = {
    KeyW: { ahead: 1 },
    ArrowUp: { ahead: 1 },
    KeyS: { ahead: -1 },
    ArrowDown: { ahead: -1 },
    KeyA: { turn: 1 },
    ArrowLeft: { turn: 1 },
    KeyD: { turn: -1 },
    ArrowRight: { turn: -1 },
    KeyQ: { aside: 1 },
    KeyE: { aside: -1 },
  };
  const ABOUT = 'KeyX'; // turns round once for each press
  const mine = (code) => !!KEYS[code] || code === ABOUT;
  // A key press that is for walking: one of the keys, with no Ctrl, Alt or Cmd (those stay the page's and the browser's).
  const isWalkKey = (e) => !!e && mine(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey;

  // What the keys held down ask for, all together. Two that pull against each other cancel.
  function motion(held) {
    const m = { ahead: 0, aside: 0, turn: 0 };
    for (const code of held || []) {
      const k = KEYS[code];
      if (k) for (const f of Object.keys(k)) m[f] += k[f];
    }
    for (const f of Object.keys(m)) m[f] = Math.max(-1, Math.min(1, m[f]));
    return m;
  }
  const still = (m) => !m.ahead && !m.aside && !m.turn;

  // The shot after `seconds` of that motion. Walking on a slant is no faster than walking straight.
  function step(shot, m, seconds, fast) {
    const C = V.camshot,
      t = Math.min(Math.max(seconds || 0, 0), LONGEST),
      k = fast ? SPEED.fast : 1;
    if (still(m) || !t) return shot;
    let now = m.turn ? C.turn(shot, m.turn * SPEED.turn * k * t, 0) : shot;
    const both = m.ahead && m.aside ? Math.SQRT1_2 : 1,
      go = SPEED.walk * k * t * both;
    if (m.ahead) now = C.walk(now, m.ahead * go);
    if (m.aside) now = C.strafe(now, m.aside * go);
    return now;
  }

  V.walking = { SPEED, LONGEST, KEYS, ABOUT, isWalkKey, motion, still, step };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
