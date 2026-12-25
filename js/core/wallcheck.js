/* Drawing on Vellum: is this window framed, and if not, why. Each rule looks at where the pieces are, not at which
   order they went in. It checks arrangement only: no load, size or nailing is designed. Pure (tests/test_wall.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('./wall.js');
  const W = V.wall, T = W.T, TOL = 0.26;
  const is = (a, b) => Math.abs(a - b) <= TOL;

  // [{ part, u0, u1, z0, z1 }] of one role.
  const of = (o, parts, role) => parts.filter((p) => p.role === role).map((p) => Object.assign({ part: p }, W.span(o, p)));
  const rule = (id, title, why, found, ok) => ({ id, title, why, ok, parts: found.filter(Boolean).map((f) => f.part.id) });

  // One upright on each side of the opening.
  function pair(o, parts, role, faces, z1) {
    const list = of(o, parts, role);
    return [0, 1].map((side) => list.find((s) => is(side ? s.u0 : s.u1, faces[side]) && is(s.z0, T) && is(s.z1, z1)));
  }
  function cripples(o, parts, role, z0, z1, ready) {
    const p = o.openings[0], want = W.marks(o).filter((x) => x >= p.from && x + T <= p.from + p.width), list = of(o, parts, role);
    const found = want.map((x) => list.find((s) => is(s.u0, x) && is(s.z0, z0) && is(s.z1, z1)));
    return { found, ok: ready && found.every(Boolean) };
  }

  // { rules: [{ id, title, why, ok, parts }], done, extra: [ids of pieces no rule wants] }
  function check(given, parts) {
    const o = W.whole(given), p = o.openings[0], end = p.from + p.width, top = W.plateTop(o);
    const kings = pair(o, parts, 'king', [p.from - T, end + T], top);
    const jacks = pair(o, parts, 'jack', [p.from, end], p.head);
    const header = of(o, parts, 'header').find((s) => is(s.z0, p.head) && is(s.u0, p.from - T) && is(s.u1, end + T));
    const sill = of(o, parts, 'sill').find((s) => is(s.z1, p.sill) && is(s.u0, p.from) && is(s.u1, end));
    const over = cripples(o, parts, 'cripple-top', p.head + o.header, top, !!header);
    const under = cripples(o, parts, 'cripple-bottom', T, p.sill - T, !!sill);
    const hole = { u0: p.from + TOL, u1: end - TOL, z0: p.sill + TOL, z1: p.head - TOL };
    const inside = (s) => s.u0 < hole.u1 && s.u1 > hole.u0 && s.z0 < hole.z1 && s.z1 > hole.z0;
    const inHole = parts.filter((q) => q.role && inside(W.span(o, q)));
    const rules = [
      rule('kings', 'A king stud on each side', 'King studs run from plate to plate. They hold the header ends and keep the wall in one piece.',
        kings, kings.every(Boolean)),
      rule('jacks', 'A jack stud on each side', 'Jack studs stand against the kings, at the edges of the rough opening, and stop at the head height.', jacks, jacks.every(Boolean)),
      rule('header', 'A header on the jacks', 'The header carries what is above the opening down into the jacks. It sits on both and runs king to king.',
        [header], !!header && jacks.every(Boolean)),
      rule('sill', 'A rough sill', 'The rough sill closes the bottom of the opening and gives the window something to sit on.', [sill], !!sill),
      rule('cripples-top', 'Cripples over the header', 'Short studs above the header keep the stud spacing, so sheathing and drywall have something to fix to.',
        over.found, over.ok),
      rule('cripples-bottom', 'Cripples under the sill', 'Short studs under the sill hold it up and keep the stud spacing.', under.found, under.ok),
      { id: 'clear', title: 'The opening is clear', why: 'Nothing may stand in the rough opening: the window goes there.', ok: !inHole.length, parts: inHole.map((q) => q.id) },
    ].filter((r) => p.sill > 0 || !['sill', 'cripples-bottom'].includes(r.id));      // a doorway has no sill
    const wanted = new Set(rules.filter((r) => r.id !== 'clear').flatMap((r) => r.parts));
    const extra = parts.filter((q) => W.PIECES.includes(q.role) && !wanted.has(q.id)).map((q) => q.id);
    return { rules, extra, done: rules.every((r) => r.ok) && !extra.length };
  }

  // Walls with one thing wrong, to find. [{ key, wrong: id, why, ops }]
  function mistakes(given) {
    const o = W.whole(given), right = W.layout(o);
    const z = (p, z0, z1) => Object.assign({}, p, { center: [p.center[0], p.center[1], (z0 + z1) / 2], size: [p.size[0], p.size[1], z1 - z0] });
    const one = (key, role, change, why) => {
      const t = right.find((p) => p.role === role);
      return { key, wrong: t.id, why, ops: right.map((p) => (p === t ? change(p, W.span(o, p)) : p)) };
    };
    return [
      one('short-jack', 'jack', (p, s) => z(p, s.z0, s.z1 - 4), 'This jack stops short of the header, so the header has nothing to sit on at this end.'),
      one('short-king', 'king', (p, s) => z(p, s.z0, o.openings[0].head), 'A king stud runs from plate to plate. This one stops under the header.'),
      one('cripple-off', 'cripple-bottom', (p) => Object.assign({}, p, { center: [p.center[0] + 5, p.center[1], p.center[2]] }),
        'This cripple is off the stud spacing, so a sheet edge or fixing would miss it.'),
      one('header-low', 'header', (p, s) => z(p, s.z0 - 4, s.z1 - 4), 'The header hangs into the rough opening. The window would not fit.'),
    ];
  }

  V.wallcheck = { check, mistakes };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
