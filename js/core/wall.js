/* Drawing on Vellum: a straight wood stud wall as parts that know what they are (role, stock), and where a piece goes
   when it is put in by hand. u runs along the wall from its left end, z up, inches. It draws a layout; header and stud
   sizes are not designed or checked. Pure (tests/test_wall.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('./model.js');

  const T = 1.5;                                   // the thickness of 2x lumber
  const NEAR = 2.25;                               // how close a tap has to be for a face to take the piece
  // role: [name, colour]
  const ROLES = {
    'bottom-plate': ['bottom plate', 'darkwood'], 'top-plate': ['top plate', 'wood'], 'cap-plate': ['second top plate', 'wood'],
    stud: ['stud', 'wood'], king: ['king stud', 'wood'], jack: ['jack stud', 'wood'], header: ['header', 'darkwood'],
    sill: ['rough sill', 'wood'], 'cripple-top': ['cripple over', 'wood'], 'cripple-bottom': ['cripple under', 'wood'],
  };
  const STANDING = ['bottom-plate', 'top-plate', 'cap-plate', 'stud'];
  const PIECES = ['king', 'jack', 'header', 'sill', 'cripple-top', 'cripple-bottom'];
  const UPRIGHT = ['stud', 'king', 'jack', 'cripple-top', 'cripple-bottom'];

  const whole = (o) => Object.assign({ depth: 3.5, oc: 16, header: 7.25, along: 'x', at: [0, 0], openings: [] }, o);
  const plateTop = (o) => o.height - 2 * T;         // the underside of the top plates
  const stockOf = (o, role) => (role === 'header' ? `two 2x${o.header > 7.25 ? 10 : 8}` : `2x${o.depth > 3.5 ? 6 : 4}`);

  // The part for a role between u0..u1 and z0..z1, or null when it has no size.
  function part(o, role, id, u0, u1, z0, z1) {
    if (u1 - u0 < 0.01 || z1 - z0 < 0.01) return null;
    const i = o.along === 'x' ? 0 : 1, u = o.at[i] - o.length / 2 + (u0 + u1) / 2, z = (z0 + z1) / 2;
    return { op: 'add', id, name: ROLES[role][0], role, stock: stockOf(o, role), shape: 'box', color: ROLES[role][1],
      center: o.along === 'x' ? [u, o.at[1], z] : [o.at[0], u, z],
      size: o.along === 'x' ? [u1 - u0, o.depth, z1 - z0] : [o.depth, u1 - u0, z1 - z0] };
  }
  // Where a part (or an add operation) lies along the wall.
  function span(o, p) {
    const i = whole(o).along === 'x' ? 0 : 1, at = whole(o).at[i] - o.length / 2;
    return { u0: p.center[i] - p.size[i] / 2 - at, u1: p.center[i] + p.size[i] / 2 - at, z0: p.center[2] - p.size[2] / 2, z1: p.center[2] + p.size[2] / 2 };
  }
  // The left faces of the common studs: one at each end, the rest with centres at oc, 2 oc ...
  function marks(o) {
    const q = whole(o), out = [0];
    if (!(q.oc >= 1)) throw new Error('the studs need a spacing (oc) of at least 1"');      // else the marks never end
    for (let c = q.oc; c - T / 2 <= q.length - 2 * T; c += q.oc) out.push(c - T / 2);      // never into the end stud
    out.push(q.length - T);
    return out;
  }

  function checkOpenings(o, list) {
    list.forEach((p, i) => {
      if (p.from < 2 * T || p.from + p.width > o.length - 2 * T) throw new Error(`opening ${i + 1} leaves no room for king and jack studs`);
      if (p.head + o.header > plateTop(o) || p.sill >= p.head) throw new Error(`opening ${i + 1} does not fit under the top plates`);
      if (i && p.from - 2 * T < list[i - 1].from + list[i - 1].width + 2 * T) throw new Error(`openings ${i} and ${i + 1} are too close`);
    });
  }
  // The whole wall, framed, as operations. Ids say what a part is, so moving an opening never turns one part into another.
  function layout(given) {
    const o = whole(given), list = o.openings.slice().sort((a, b) => a.from - b.from), top = plateTop(o), out = [];
    checkOpenings(o, list);
    const add = (role, key, u0, u1, z0, z1) => { const p = part(o, role, `${o.id}-${role}${key}`, u0, u1, z0, z1); if (p) out.push(p); };
    let u = 0, n = 0;
    for (const p of list.filter((q) => q.sill <= 0)) { add('bottom-plate', `-${n++}`, u, p.from, 0, T); u = p.from + p.width; }
    add('bottom-plate', `-${n}`, u, o.length, 0, T);       // left out across a doorway
    add('top-plate', '', 0, o.length, top, top + T);
    add('cap-plate', '', 0, o.length, top + T, o.height);
    const layoutAt = marks(o);
    const inKing = (x) => list.some((p) => x + T > p.from - 2 * T && x < p.from + p.width + 2 * T);
    layoutAt.forEach((x, k) => { if (!inKing(x)) add('stud', `-${k}`, x, x + T, T, top); });
    list.forEach((p, i) => {
      const end = p.from + p.width, tag = list.length > 1 ? `-${i + 1}` : '';
      add('king', `${tag}-left`, p.from - 2 * T, p.from - T, T, top);
      add('king', `${tag}-right`, end + T, end + 2 * T, T, top);
      add('jack', `${tag}-left`, p.from - T, p.from, T, p.head);
      add('jack', `${tag}-right`, end, end + T, T, p.head);
      add('header', tag, p.from - T, end + T, p.head, p.head + o.header);
      if (p.sill > 0) add('sill', tag, p.from, end, p.sill - T, p.sill);
    });
    layoutAt.forEach((x, k) => {
      const p = list.find((q) => x >= q.from && x + T <= q.from + q.width);
      if (!p) return;
      add('cripple-top', `-${k}`, x, x + T, p.head + o.header, top);
      if (p.sill > 0) add('cripple-bottom', `-${k}`, x, x + T, T, p.sill - T);
    });
    return out;
  }
  const standing = (o) => layout(o).filter((p) => STANDING.includes(p.role));

  // ---------- putting a piece in by hand ----------------------------------------------------------------
  const overlaps = (a, b) => a.u0 < b.u1 - 0.01 && a.u1 > b.u0 + 0.01 && a.z0 < b.z1 - 0.01 && a.z1 > b.z0 + 0.01;
  const nearest = (value, list, within, step) => {
    const best = list.reduce((b, c) => (Math.abs(c - value) < Math.abs(b - value) ? c : b), Infinity);
    return Math.abs(best - value) <= within ? best : Math.round(value / step) * step;
  };
  // Left face of an upright: against a face that is there, an edge of the opening, or a stud mark.
  function uprightAt(o, spans, u, z) {
    const faces = spans.filter((s) => UPRIGHT.concat('header', 'sill').includes(s.role) && z >= s.z0 - 6 && z <= s.z1 + 6)
      .flatMap((s) => [s.u1, s.u0 - T]);
    const edges = o.openings.flatMap((p) => [p.from - 2 * T, p.from - T, p.from, p.from + p.width - T, p.from + p.width, p.from + p.width + T]);
    return nearest(u - T / 2, faces.concat(edges, marks(o)), NEAR, 0.5);
  }
  function heightOf(o, spans, kind, u0, u1) {
    const p = o.openings[0], top = plateTop(o), over = (role) => spans.find((s) => s.role === role && s.u0 < u1 && s.u1 > u0);
    if (kind === 'king') return [T, top];
    if (kind === 'jack') return [T, p.head];
    if (kind === 'cripple-top') { const h = over('header'); return [h ? h.z1 : p.head + o.header, top]; }
    const s = over('sill');
    return [T, s ? s.z0 : p.sill - T];
  }
  // A header runs from king to king, a sill from jack to jack; with none there yet, as the opening asks.
  function across(o, spans, kind, u) {
    const p = o.openings[0], mid = p.from + p.width / 2, role = kind === 'header' ? 'king' : 'jack';
    const left = spans.filter((s) => s.role === role && s.u1 <= mid), right = spans.filter((s) => s.role === role && s.u0 >= mid);
    const extra = kind === 'header' ? T : 0;
    if (u < p.from - 2 * T || u > p.from + p.width + 2 * T) return null;
    return [left.length ? Math.max(...left.map((s) => s.u1)) : p.from - extra, right.length ? Math.min(...right.map((s) => s.u0)) : p.from + p.width + extra];
  }
  // Puts one piece where a tap at (u, z) means. parts: what stands now. Returns { op } or { why }.
  function place(given, parts, kind, u, z) {
    const o = whole(given), p = o.openings[0], top = plateTop(o);
    if (!PIECES.includes(kind)) return { why: 'That is not a piece of this wall.' };
    if (u < 0 || u > o.length || z < 0 || z > o.height) return { why: 'Tap inside the wall.' };
    const spans = parts.filter((q) => q.role).map((q) => Object.assign({ role: q.role }, span(o, q)));
    let box;
    if (kind === 'header' || kind === 'sill') {
      const run = across(o, spans, kind, u);
      if (!run) return { why: `Tap near the opening to put in the ${ROLES[kind][0]}.` };
      const z0 = kind === 'header' ? nearest(z - o.header / 2, [p.head, p.sill, top - o.header], 6, 0.5)
        : nearest(z + T / 2, [p.sill, p.head], 6, 0.5) - T;
      box = { u0: run[0], u1: run[1], z0, z1: z0 + (kind === 'header' ? o.header : T) };
    } else {
      const u0 = uprightAt(o, spans, u, z), [z0, z1] = heightOf(o, spans, kind, u0, u0 + T);
      box = { u0, u1: u0 + T, z0, z1 };
    }
    if (box.u0 < 0 || box.u1 > o.length || box.z0 < 0 || box.z1 > o.height) return { why: 'That would stick out of the wall.' };
    const hit = spans.find((s) => overlaps(s, box));
    if (hit) return { why: `The ${ROLES[hit.role][0]} is already there.` };
    let n = 1;
    while (parts.some((q) => q.id === `${o.id}-${kind}-p${n}`)) n++;
    const op = part(o, kind, `${o.id}-${kind}-p${n}`, box.u0, box.u1, box.z0, box.z1);
    return op ? { op } : { why: 'There is no room for it there.' };
  }

  V.wall = { T, ROLES, STANDING, PIECES, whole, plateTop, span, marks, layout, standing, place };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
