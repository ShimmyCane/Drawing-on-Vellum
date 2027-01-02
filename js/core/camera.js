/* Drawing on Vellum: a camera standing in the model, for a 3-D view. A view sheet with
   shot: { eye: [x, y, z], aim: [x, y, z], lens: mm, from: the sheet it was placed on } looks from eye toward aim. It is an
   architectural camera: it stays level, so upright lines stay upright; a higher or lower aim slides the picture up or down
   (lens shift) instead of tilting. lens is a focal length on a 36 mm wide picture. Model inches, z up. Pure
   (tests/test_camera.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const LENS = { least: 12, most: 85, start: 24 },
    EYE = 66, // 5'-6"
    NEAR = 12; // the closest the aim comes to the eye, along the floor
  const clamp = (n, lo, hi) => Math.min(Math.max(n, lo), hi);
  const r = (n) => Math.round(n * 100) / 100;

  // Degrees from side to side, and the lens that gives them.
  const fov = (lens) => (2 * Math.atan(18 / lens) * 180) / Math.PI;
  const lensFor = (degrees) => clamp(18 / Math.tan((degrees * Math.PI) / 360), LENS.least, LENS.most);

  const away = (shot) => Math.hypot(shot.aim[0] - shot.eye[0], shot.aim[1] - shot.eye[1]);
  // Which way it looks along the floor, in radians from +x, anticlockwise.
  const heading = (shot) => Math.atan2(shot.aim[1] - shot.eye[1], shot.aim[0] - shot.eye[0]);

  // A shot with every field filled in and in range; the aim is kept NEAR inches or more from the eye.
  function kept(shot) {
    const eye = shot.eye.map(r);
    let aim = shot.aim.map(r);
    if (Math.hypot(aim[0] - eye[0], aim[1] - eye[1]) < NEAR) {
      const a = Math.atan2(aim[1] - eye[1], aim[0] - eye[0] || 1e-9);
      aim = [r(eye[0] + NEAR * Math.cos(a)), r(eye[1] + NEAR * Math.sin(a)), aim[2]];
    }
    return Object.assign({}, shot, { eye, aim, lens: r(clamp(shot.lens || LENS.start, LENS.least, LENS.most)) });
  }
  // A new shot on the floor from [x, y] toward [x, y].
  const make = (from, to, more) => kept(Object.assign({ eye: [from[0], from[1], EYE], aim: [to[0], to[1], EYE], lens: LENS.start }, more));

  // What a renderer needs for a picture `aspect` wide for each unit high: a level camera at eye, facing `level` (a point at
  // eye height), its angle from top to bottom in degrees, and shift: how far the picture slides, in half heights, up is +.
  function frame(shot, aspect) {
    const tall = 18 / shot.lens / (aspect || 1),
      far = Math.max(away(shot), NEAR);
    return {
      eye: shot.eye,
      level: [shot.aim[0], shot.aim[1], shot.eye[2]],
      fovY: (2 * Math.atan(tall) * 180) / Math.PI,
      shift: (shot.aim[2] - shot.eye[2]) / far / tall,
    };
  }
  // Looking round from where it stands: by radians to the left, and the aim up by rise inches.
  function turn(shot, radians, rise) {
    const a = heading(shot) + radians,
      far = away(shot);
    return kept(
      Object.assign({}, shot, { aim: [shot.eye[0] + far * Math.cos(a), shot.eye[1] + far * Math.sin(a), shot.aim[2] + (rise || 0)] }),
    );
  }
  // Steps forward (inches, back is less than 0); eye and aim go together.
  function walk(shot, inches) {
    const a = heading(shot),
      go = (p) => [p[0] + inches * Math.cos(a), p[1] + inches * Math.sin(a), p[2]];
    return kept(Object.assign({}, shot, { eye: go(shot.eye), aim: go(shot.aim) }));
  }
  // Steps to the side (inches, left is more than 0), still facing the same way.
  function strafe(shot, inches) {
    const a = heading(shot) + Math.PI / 2,
      go = (p) => [p[0] + inches * Math.cos(a), p[1] + inches * Math.sin(a), p[2]];
    return kept(Object.assign({}, shot, { eye: go(shot.eye), aim: go(shot.aim) }));
  }
  // Turns round where it stands: the target goes behind, at the same distance and height.
  const about = (shot) => turn(shot, Math.PI, 0);

  V.camshot = { LENS, EYE, NEAR, fov, lensFor, away, heading, kept, make, frame, turn, walk, strafe, about };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
