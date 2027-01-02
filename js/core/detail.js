/* Drawing on Vellum: level of detail by zoom, a trial behind a setting. How big an inch of the model shows on the screen
   picks how a wood stud wall is drawn: far, one solid mass; middle, a mass with its openings; near, every piece, as
   before. The masses are boxes in the model, so plans, sections at any angle and cuts treat them like any part.
   Only walls whose pieces know their role (core/wall.js) are simplified. Pure (tests/test_detail.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('./wall.js');

  // Screen pixels (CSS) for one model inch where the next level starts. At about 96 pixels to an inch of screen,
  // 1 is 1/8" = 1'-0" and 4 is 1/2" = 1'-0": smaller than 1/8" a wall is a mass, from 1/2" its studs show.
  const STEPS = { middle: 1, near: 4 };
  function level(perInch, steps) {
    const s = Object.assign({}, STEPS, steps);
    if (!(perInch > 0) || !Number.isFinite(perInch)) return 'near'; // not known: everything, as before
    return perInch < s.middle ? 'far' : perInch < s.near ? 'middle' : 'near';
  }

  // The wall a piece belongs to: its id up to "-<role>", as core/wall.js makes them ("w1-stud-3" is in "w1"). Only a
  // box that is not turned; anything else is null and stays as it is.
  function wallOf(p) {
    const W = V.wall;
    if (!W || !p || typeof p.id !== 'string' || !W.ROLES[p.role] || p.shape !== 'box' || !p.center || !p.size) return null;
    if (p.turn && p.turn.some((n) => Math.abs(n) > 1e-6)) return null;
    const at = p.id.lastIndexOf(`-${p.role}`),
      rest = p.id.slice(at + p.role.length + 1);
    return at > 0 && (rest === '' || rest[0] === '-') ? p.id.slice(0, at) : null;
  }

  const span = (p) => [0, 1, 2].map((i) => [p.center[i] - p.size[i] / 2, p.center[i] + p.size[i] / 2]);
  // The rough openings of one wall, along axis a: from each header, down to its sill or to the floor. Sorted, none overlapping.
  function openings(list, a, floor) {
    const out = [];
    for (const h of list.filter((p) => p.role === 'header')) {
      const b = span(h),
        mid = (b[a][0] + b[a][1]) / 2,
        jacks = list.filter((p) => p.role === 'jack' && span(p)[a][0] >= b[a][0] - 0.01 && span(p)[a][1] <= b[a][1] + 0.01),
        left = jacks.filter((p) => span(p)[a][1] <= mid).map((p) => span(p)[a][1]),
        right = jacks.filter((p) => span(p)[a][0] >= mid).map((p) => span(p)[a][0]);
      const u0 = left.length ? Math.max(...left) : b[a][0] + V.wall.T,
        u1 = right.length ? Math.min(...right) : b[a][1] - V.wall.T,
        sill = list.find((p) => p.role === 'sill' && span(p)[a][0] < u1 && span(p)[a][1] > u0);
      if (u1 - u0 > 0.5) out.push({ u0, u1, z0: sill ? span(sill)[2][1] : floor, z1: b[2][0] });
    }
    out.sort((p, q) => p.u0 - q.u0);
    return out.filter((p, i) => p.z1 - p.z0 > 0.5 && (i === 0 || p.u0 >= out[i - 1].u1));
  }
  // One wall's pieces as a few solid boxes: far, one box round all of it; middle, split round its openings.
  function massOf(w, list, lvl) {
    const all = list.map(span),
      env = [0, 1, 2].map((i) => [Math.min(...all.map((q) => q[i][0])), Math.max(...all.map((q) => q[i][1]))]),
      a = env[0][1] - env[0][0] >= env[1][1] - env[1][0] ? 0 : 1,
      [Z0, Z1] = env[2],
      out = [];
    const add = (u0, u1, z0, z1) => {
      if (u1 - u0 < 0.01 || z1 - z0 < 0.01) return;
      const center = env.map((r) => (r[0] + r[1]) / 2),
        size = env.map((r) => r[1] - r[0]);
      center[a] = (u0 + u1) / 2;
      size[a] = u1 - u0;
      center[2] = (z0 + z1) / 2;
      size[2] = z1 - z0;
      out.push({ id: `${w}-mass-${out.length + 1}`, name: 'wall', shape: 'box', color: 'wood', center, size, turn: [0, 0, 0], mass: w });
    };
    let u = env[a][0];
    for (const h of lvl === 'middle' ? openings(list, a, Z0) : []) {
      add(u, h.u0, Z0, Z1);
      add(h.u0, h.u1, Z0, h.z0);
      add(h.u0, h.u1, h.z1, Z1);
      u = h.u1;
    }
    add(u, env[a][1], Z0, Z1);
    return out;
  }

  // The model as it is drawn at this level. keep: ids of pieces to show as they are (proposals): their whole wall stays.
  // Kept for each model, so the same model and level give the same object, and the caches that key on it keep working.
  const memo = new WeakMap();
  function simplify(model, lvl, keep) {
    if ((lvl !== 'far' && lvl !== 'middle') || !model || !model.parts) return model;
    let m = memo.get(model);
    if (!m) memo.set(model, (m = {}));
    if (!m[lvl]) m[lvl] = build(model, lvl, keep || new Set());
    return m[lvl];
  }
  function build(model, lvl, keep) {
    const walls = new Map(),
      of = new Map(model.parts.map((p) => [p, wallOf(p)]));
    for (const p of model.parts) if (of.get(p) !== null) (walls.get(of.get(p)) || walls.set(of.get(p), []).get(of.get(p))).push(p);
    for (const [w, list] of walls) if (list.length < 2 || list.some((p) => keep.has(p.id))) walls.delete(w);
    if (!walls.size) return model;
    const out = [],
      done = new Set();
    for (const p of model.parts) {
      const w = of.get(p);
      if (w === null || !walls.has(w)) out.push(p);
      else if (!done.has(w)) {
        done.add(w);
        out.push(...massOf(w, walls.get(w), lvl));
      }
    }
    return Object.assign({}, model, { parts: out });
  }

  V.detail = { STEPS, level, wallOf, openings, simplify };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
