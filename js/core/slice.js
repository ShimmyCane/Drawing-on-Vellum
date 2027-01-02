/* Drawing on Vellum: section cuts through a 3-D view, and the cube that makes them. A cut is a plane: { n: [x, y, z], d }
   with n one inch long; what is kept is where n . p <= d, so the side n points to is taken away. A view keeps a list:
   sheet.cut.planes, all of them cutting at once. An older cut.at is a level cut at that height. The cube in the corner is
   turned as the view is, and its faces say which way a new cut faces. Model inches, z up. Pure (tests/test_slice.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    unit = (a) => {
      const k = Math.hypot(...a) || 1;
      return a.map((n) => n / k);
    },
    r4 = (n) => Math.round(n * 1e4) / 1e4 || 0;
  // The faces of the cube: [id, name, the way it faces]. The front is where the view's Front looks from (core/orbit).
  const FACES = [
    ['top', 'Top', [0, 0, 1]],
    ['bottom', 'Bottom', [0, 0, -1]],
    ['front', 'Front', [0, -1, 0]],
    ['back', 'Back', [0, 1, 0]],
    ['right', 'Right', [1, 0, 0]],
    ['left', 'Left', [-1, 0, 0]],
  ];
  const AXES = [
    ['x', [1, 0, 0], '#c8463b'],
    ['y', [0, 1, 0], '#4f8a3a'],
    ['z', [0, 0, 1], '#2f64b8'],
  ];

  // ---------- the planes of a view ----------
  const plane = (n, d) => ({ n: unit(n).map(r4), d: r4(d) });
  function planesOf(cut) {
    if (!cut) return [];
    if (Array.isArray(cut.planes)) return cut.planes.filter((p) => p && Array.isArray(p.n) && Number.isFinite(p.d));
    return Number.isFinite(cut.at) ? [plane([0, 0, 1], cut.at)] : [];
  }
  const keeps = (planes, p, slack) => planes.every((q) => dot(q.n, p) <= q.d + (slack || 0));
  // How far along n the model reaches, from its box { min, max }: [least, most].
  function reach(n, box) {
    const all = [];
    for (const x of [box.min[0], box.max[0]]) for (const y of [box.min[1], box.max[1]]) for (const z of [box.min[2], box.max[2]]) all.push(dot(n, [x, y, z]));
    return [Math.min(...all), Math.max(...all)];
  }
  const middleOf = (box) => [0, 1, 2].map((i) => (box.min[i] + box.max[i]) / 2);
  // A new cut facing a face, through the middle of the model.
  const onFace = (id, box) => {
    const f = FACES.find((q) => q[0] === id);
    return f ? plane(f[2], dot(f[2], middleOf(box))) : null;
  };
  // Slid by inches along n, kept from just outside the model on one side to just outside on the other.
  function slide(p, inches, box) {
    const [lo, hi] = reach(p.n, box),
      pad = Math.max(1, (hi - lo) * 0.02);
    return plane(p.n, Math.min(Math.max(p.d + inches, lo - pad), hi + pad));
  }
  // The point of the plane nearest the middle of the model: what it turns about.
  const pivot = (p, box) => {
    const m = middleOf(box),
      k = dot(p.n, m) - p.d;
    return m.map((v, i) => v - k * p.n[i]);
  };
  // Turned by radians about an axis through the pivot (right hand round the axis).
  function rotate(p, axis, radians, box) {
    const a = unit(axis),
      c = Math.cos(radians),
      s = Math.sin(radians),
      n = p.n,
      x = cross(a, n),
      k = dot(a, n) * (1 - c);
    const m = [0, 1, 2].map((i) => n[i] * c + x[i] * s + a[i] * k);
    return plane(m, dot(unit(m), pivot(p, box)));
  }

  // ---------- how the view is turned, for the cube and the rings ----------
  // look: a shot ({ eye, aim }) or an orbit camera ({ theta, phi }). { right, up, ahead }, each in the model.
  function basis(look) {
    let ahead;
    if (look && look.eye && look.aim) ahead = unit([look.aim[0] - look.eye[0], look.aim[1] - look.eye[1], 0]); // a shot stays level
    else {
      const t = look && Number.isFinite(look.theta) ? look.theta : -0.75,
        f = look && Number.isFinite(look.phi) ? look.phi : 1.12;
      const e = [Math.sin(f) * Math.sin(t), -Math.sin(f) * Math.cos(t), Math.cos(f)]; // toward the eye: scene [x, y, z] is model [x, -z, y]
      ahead = e.map((n) => -n);
    }
    const side = cross(ahead, [0, 0, 1]),
      right = Math.hypot(...side) > 1e-6 ? unit(side) : [1, 0, 0];
    return { right, up: unit(cross(right, ahead)), ahead };
  }
  // A model direction on the screen, y down: [x, y], and how far it goes into the screen.
  const onScreen = (b, v) => [dot(v, b.right), -dot(v, b.up), dot(v, b.ahead)];

  // The faces of the cube seen from the view, farthest first: [{ id, name, pts: [[x, y] x4], mid, near }], about the
  // point `at` on the screen, `size` pixels from face to face.
  function cube(b, at, size) {
    const h = size / 2,
      out = [];
    for (const [id, name, n] of FACES) {
      const near = dot(n, b.ahead);
      if (near > -0.02) continue; // turned away
      const u = n[2] ? [1, 0, 0] : [0, 0, 1],
        w = cross(n, u);
      const corners = [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ].map(([i, j]) => onScreen(b, [0, 1, 2].map((k) => (n[k] + i * u[k] + j * w[k]) * h)));
      const mid = onScreen(b, n.map((k) => k * h));
      out.push({ id, name, near, pts: corners.map((q) => [at[0] + q[0], at[1] + q[1]]), mid: [at[0] + mid[0], at[1] + mid[1]] });
    }
    return out.sort((p, q) => q.near - p.near);
  }
  function inside(pts, p) {
    let yes = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i],
        [xj, yj] = pts[j];
      if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) yes = !yes;
    }
    return yes;
  }
  // The face under p: the nearest that holds it.
  const faceAt = (faces, p) => {
    const f = faces.slice().reverse().find((q) => inside(q.pts, p));
    return f ? f.id : null;
  };

  // ---------- the rings that turn a cut (Custom), as in Blender ----------
  // Each ring: { id, axis, colour, pts }, a circle round `at` of `radius` pixels, square to its axis.
  function rings(b, at, radius) {
    return AXES.map(([id, axis, colour]) => {
      const u = unit(cross(axis, Math.abs(axis[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])),
        w = cross(axis, u),
        pts = [];
      for (let i = 0; i <= 48; i++) {
        const t = (i / 48) * 2 * Math.PI,
          q = onScreen(b, [0, 1, 2].map((k) => (u[k] * Math.cos(t) + w[k] * Math.sin(t)) * radius));
        pts.push([at[0] + q[0], at[1] + q[1]]);
      }
      return { id, axis, colour, pts, facing: dot(axis, b.ahead) };
    });
  }
  function toSegment(p, a, c) {
    const dx = c[0] - a[0],
      dy = c[1] - a[1],
      t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  }
  // The ring within reach of p, nearest first, or null.
  function ringAt(list, p, reachPx) {
    let best = null;
    for (const r of list)
      for (let i = 1; i < r.pts.length; i++) {
        const far = toSegment(p, r.pts[i - 1], r.pts[i]);
        if (far <= reachPx && (!best || far < best.far)) best = { r, far };
      }
    return best ? best.r : null;
  }
  // A drag round the middle of the rings, from a to z on the screen, as radians about the ring's axis.
  function turnBy(ring, at, a, z) {
    const angle = (p) => Math.atan2(p[1] - at[1], p[0] - at[0]);
    let da = angle(z) - angle(a);
    if (da > Math.PI) da -= 2 * Math.PI;
    if (da < -Math.PI) da += 2 * Math.PI;
    return ring.facing < 0 ? -da : da; // seen from the front of its axis, the right hand turns anticlockwise, y down
  }
  // A drag of [dx, dy] pixels as inches along n: along the way n points on the screen, or up the screen when n points
  // into it. inchesPerPx from the size of the model on the screen.
  function slideBy(b, n, dx, dy, inchesPerPx) {
    const s = onScreen(b, n),
      long = Math.hypot(s[0], s[1]);
    const along = long > 0.3 ? (dx * s[0] + dy * s[1]) / long : -dy * Math.sign(s[2] || 1);
    return along * inchesPerPx;
  }

  V.slice = { FACES, AXES, plane, planesOf, keeps, reach, onFace, slide, pivot, rotate, basis, onScreen, cube, faceAt, rings, ringAt, turnBy, slideBy };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
