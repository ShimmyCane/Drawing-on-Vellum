/* Drawing on Vellum: points, lines and closed shapes on a sheet, [u, v] in inches, v down. What every drafting file
   shares: clipping, crossings, straightening, even steps, thinning, and rubbing out part of a line. Pure
   (tests/test_drafting.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const TAU = 2 * Math.PI;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1], cross = (a, b) => a[0] * b[1] - a[1] * b[0];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const unit = (a) => { const l = Math.hypot(a[0], a[1]); return l ? [a[0] / l, a[1] / l] : [1, 0]; };
  const angle = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const at = (c, r, a) => [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];
  const spin = (p, a, about) => { const c = Math.cos(a), s = Math.sin(a), o = about || [0, 0], x = p[0] - o[0], y = p[1] - o[1];
    return [o[0] + x * c - y * s, o[1] + x * s + y * c]; };
  const turnOf = (a) => ((a % TAU) + TAU) % TAU;                 // the same angle, 0 to a full turn
  const r4 = (n) => Math.round(n * 10000) / 10000 + 0, round = (p) => [r4(p[0]), r4(p[1])].concat(p.slice(2));

  // The foot of p on the line through a and b: { p, t } where t is 0 at a and 1 at b.
  function foot(p, a, b) {
    const d = sub(b, a), l = dot(d, d), t = l ? dot(sub(p, a), d) / l : 0;
    return { p: add(a, mul(d, t)), t };
  }
  function toSegment(p, a, b) { const t = Math.max(0, Math.min(1, foot(p, a, b).t)); return dist(p, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  // How near a point is to a run of points.
  function distance(p, pts) {
    if (pts.length === 1) return dist(p, pts[0]);
    let least = Infinity;
    for (let i = 1; i < pts.length; i++) least = Math.min(least, toSegment(p, pts[i - 1], pts[i]));
    return least;
  }
  // Where two pieces of line cross, or null. free: true lets them run on past their ends.
  function crossing(a, b, c, d, free) {
    const r = sub(b, a), s = sub(d, c), k = cross(r, s);
    if (Math.abs(k) < 1e-12) return null;
    const t = cross(sub(c, a), s) / k, q = cross(sub(c, a), r) / k, e = 1e-9;
    return free || (t >= -e && t <= 1 + e && q >= -e && q <= 1 + e) ? add(a, mul(r, t)) : null;
  }
  function boxOf(pts) {
    const b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const p of pts) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); }
    return pts.length ? b : null;
  }
  const area = (poly) => poly.reduce((s, a, i) => s + cross(a, poly[(i + 1) % poly.length]), 0) / 2;
  function inside(p, poly) {
    let on = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) on = !on;
    }
    return on;
  }
  // The parts of the line o + t * d that lie inside the polygon: [[t0, t1], ...]. d has length 1.
  function spans(poly, o, d) {
    const ts = [];
    for (let i = 0; i < poly.length; i++) {
      const p = sub(poly[i], o), q = sub(poly[(i + 1) % poly.length], o), a = cross(d, p), b = cross(d, q);
      if ((a > 0) !== (b > 0)) { const k = a / (a - b); ts.push(dot(d, p) + (dot(d, q) - dot(d, p)) * k); }
    }
    ts.sort((x, y) => x - y);
    return ts.flatMap((t, i) => (i % 2 || i + 1 >= ts.length ? [] : [[t, ts[i + 1]]]));
  }
  // The pieces of a run of points that lie inside the polygon. along(a, d, l): the parts [t0, t1] of the line from a.
  function clipRun(pts, poly, along) {
    const out = [], parts = along || ((a, d) => spans(poly, a, d));
    let run = null;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], l = dist(a, b);
      if (!l) continue;
      const d = mul(sub(b, a), 1 / l);
      for (const [s, e] of parts(a, d, l)) {
        const t0 = Math.max(0, s), t1 = Math.min(l, e);
        if (t1 - t0 < 1e-7) continue;
        const from = t0 ? add(a, mul(d, t0)) : a, to = t1 === l ? b : add(a, mul(d, t1));
        if (run && t0 === 0 && run[run.length - 1] === a) run.push(to); else { run = [from, to]; out.push(run); }
      }
    }
    return out;
  }
  // A closed shape made ready for many small questions: is a point inside, and which parts of a short run are. Its
  // edges are kept in a grid and in bands across, so each question looks only at the edges near it. The answers
  // are those of inside() and clipRun(); an area of thousands of corners is then as quick as a square.
  function prepare(poly) {
    const n = poly.length, b = boxOf(poly), g = Math.max(1, Math.min(256, Math.ceil(Math.sqrt(n)))), nb = g * 4;
    const cw = (b[2] - b[0]) / g || 1, ch = (b[3] - b[1]) / g || 1, bh = (b[3] - b[1]) / nb || 1;
    const col = (x) => Math.max(0, Math.min(g - 1, Math.floor((x - b[0]) / cw))), row = (y) => Math.max(0, Math.min(g - 1, Math.floor((y - b[1]) / ch)));
    const band = (y) => Math.max(0, Math.min(nb - 1, Math.floor((y - b[1]) / bh)));
    const cells = Array.from({ length: g * g }, () => []), bands = Array.from({ length: nb }, () => []), seen = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      const p = poly[i], q = poly[(i + 1) % n], y0 = Math.min(p[1], q[1]), y1 = Math.max(p[1], q[1]);
      for (let k = band(y0); k <= band(y1); k++) bands[k].push(i);
      for (let r = row(y0); r <= row(y1); r++) for (let c = col(Math.min(p[0], q[0])); c <= col(Math.max(p[0], q[0])); c++) cells[r * g + c].push(i);
    }
    function within(p) {
      if (!(p[1] >= b[1] && p[1] < b[3])) return false;             // no edge lies across this height
      let on = false;
      for (const i of bands[band(p[1])]) {
        const a = poly[(i + 1) % n], c = poly[i];                    // the same test, edge for edge, as inside()
        if ((a[1] > p[1]) !== (c[1] > p[1]) && p[0] < (c[0] - a[0]) * (p[1] - a[1]) / (c[1] - a[1]) + a[0]) on = !on;
      }
      return on;
    }
    let stamp = 0;
    const eps = 1e-9 * (1 + Math.max(b[2] - b[0], b[3] - b[1]));
    // The edges whose box meets the box from a to e, each once, to fn; false when that box is too big to be worth it.
    function near(a, e, fn) {
      const r0 = row(Math.min(a[1], e[1]) - eps), r1 = row(Math.max(a[1], e[1]) + eps), c0 = col(Math.min(a[0], e[0]) - eps), c1 = col(Math.max(a[0], e[0]) + eps);
      if ((r1 - r0 + 1) * (c1 - c0 + 1) * 2 > g * g) return false;
      stamp++;
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) for (const i of cells[r * g + c]) if (seen[i] !== stamp) { seen[i] = stamp; fn(i); }
      return true;
    }
    function along(a, d, l) {
      let edge = false;                            // a run that starts on an edge is left to spans(), so it is cut as before
      near(a, a, (i) => { edge = edge || toSegment(a, poly[i], poly[(i + 1) % n]) <= eps; });
      const ts = [];
      if (edge || !near(a, [a[0] + d[0] * l, a[1] + d[1] * l], (i) => {
        const p = sub(poly[i], a), q = sub(poly[(i + 1) % n], a), x = cross(d, p), y = cross(d, q);
        if ((x > 0) !== (y > 0)) { const t = dot(d, p) + (dot(d, q) - dot(d, p)) * (x / (x - y)); if (t > 0 && t < l) ts.push(t); }
      })) return spans(poly, a, d);                // a long run, or one from an edge: every edge, as before
      ts.sort((x, y) => x - y);
      const out = [];
      let inner = within(a), from = 0;
      for (const t of ts) { if (inner) out.push([from, t]); inner = !inner; from = t; }
      if (inner) out.push([from, l]);
      return out;
    }
    return { inside: within, clipRun: (pts) => clipRun(pts, poly, along) };
  }

  // ---------- lines as they are drawn ----------------------------------------------------------------
  // Turned to the nearest `step` degrees when within `give` of it. The length is kept.
  function straight(a, b, step, give) {
    const l = dist(a, b), s = (step || 15) * Math.PI / 180, was = angle(a, b), to = Math.round(was / s) * s;
    return l && Math.abs(was - to) <= (give === undefined ? 5 : give) * Math.PI / 180 ? at(a, l, to) : b.slice(0, 2);
  }
  // Straight across or straight up, whichever is nearer, as an ortho lock does.
  const square = (a, b) => (Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? [b[0], a[1]] : [a[0], b[1]]);
  // Even steps along a line: n + 1 points from end to end. One point stays where it is; none gives none.
  function even(pts, n) {
    if (!pts.length) return [];
    if (pts.length === 1 || !(n >= 1)) return Array.from({ length: n >= 1 ? n + 1 : 1 }, () => pts[0].slice(0, 2));
    const run = [0];
    for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + dist(pts[i - 1], pts[i]));
    const all = run[run.length - 1];
    let j = 0;
    return Array.from({ length: n + 1 }, (_, i) => {
      const d = all * i / n;
      while (j < pts.length - 2 && run[j + 1] < d) j++;
      const t = Math.min(1, (d - run[j]) / (run[j + 1] - run[j] || 1)), a = pts[j], b = pts[j + 1];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    });
  }
  // Fewer points for the same line (Douglas and Peucker): none is further than `off` from where it was.
  function thin(pts, off) {
    if (pts.length < 3) return pts.slice();
    const keep = new Uint8Array(pts.length), todo = [[0, pts.length - 1]];
    keep[0] = keep[pts.length - 1] = 1;
    while (todo.length) {
      const [a, b] = todo.pop();
      let far = off, k = 0;
      for (let i = a + 1; i < b; i++) { const d = toSegment(pts[i], pts[a], pts[b]); if (d > far) { far = d; k = i; } }
      if (k) { keep[k] = 1; todo.push([a, k], [k, b]); }
    }
    return pts.filter((p, i) => keep[i]);
  }
  const thinRing = (pts, off) => {                   // the same for a closed ring
    const h = Math.floor(pts.length / 2);
    return pts.length < 4 ? pts : thin(pts.slice(0, h + 1), off).slice(0, -1).concat(thin(pts.slice(h).concat([pts[0]]), off).slice(0, -1));
  };
  // What is left of a line after rubbing within r of p. only(q): just what this lets through (the shield), looked at
  // every `step` inches. null when nothing was touched; [] when nothing is left.
  function rub(pts, p, r, only, step) {
    if (distance(p, pts) >= r) return null;
    const away = (q) => dist(q, p) < r && (!only || only(q)), fine = [], grain = Math.min(r / 4, step || r);
    pts.forEach((b, i) => {
      const a = pts[i - 1], l = a ? dist(a, b) : 0, n = Math.ceil(l / grain), f = a && foot(p, a, b), off = f ? dist(p, f.p) : r;
      if (off < r) {        // only the steps within r of p, and one more each side: the others are never rubbed, and never kept
        const half = Math.sqrt(r * r - off * off) / l, lo = Math.max(1, Math.floor((f.t - half) * n) - 1), hi = Math.min(n - 1, Math.ceil((f.t + half) * n) + 1);
        for (let k = lo; k <= hi; k++) fine.push({ p: [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n].concat(b.slice(2)), made: true });
      }
      fine.push({ p: b });
    });
    if (!fine.some((q) => away(q.p))) return null;
    const runs = [[]];
    for (const q of fine) if (away(q.p)) { if (runs[runs.length - 1].length) runs.push([]); } else runs[runs.length - 1].push(q);
    return runs.filter((k) => k.length > 1).map((k) => k.filter((q, i) => !q.made || !i || i === k.length - 1).map((q) => round(q.p)));
  }

  // ---------- arcs -----------------------------------------------------------------------------------
  // The arc from a through m to b: { c, r, from, to } with to > from; null when the three are in line.
  function arcThrough(a, m, b) {
    const d = 2 * cross(sub(m, a), sub(b, a));
    if (Math.abs(d) < 1e-9 * Math.max(1, dist(a, b) ** 2)) return null;
    const p = sub(m, a), q = sub(b, a), pp = dot(p, p), qq = dot(q, q);
    const c = [a[0] + (q[1] * pp - p[1] * qq) / d, a[1] + (p[0] * qq - q[0] * pp) / d], r = dist(c, a);
    const s = angle(c, a), run = turnOf(angle(c, b) - s), way = turnOf(angle(c, m) - s) <= run;
    return way ? { c, r, from: s, to: s + run } : { c, r, from: s + run, to: s + TAU };
  }
  const onArc = (q, a) => q.to - q.from >= TAU - 1e-9 || turnOf(a - q.from) <= q.to - q.from + 1e-9;

  V.geo = {
    TAU, add, sub, mul, dot, cross, dist, mid, unit, angle, at, spin, turnOf, r4, round, foot, toSegment, distance, crossing, boxOf, area, inside,
    spans, clipRun, prepare, straight, square, even, thin, thinRing, rub, arcThrough, onArc,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
