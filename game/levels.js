/* The framing game as data: the walls, the levels and the words. Every wall is laid out by the engine (js/core/wall.js);
   header sizes are stated, never designed. u runs along a wall from its left end, z up, inches. Pure. */
(function (root) {
  'use strict';
  const V = root.VL;
  const G = V.game || (V.game = {});

  const wall = (id, length, openings, more) => V.wall.whole(Object.assign({ id, length, height: 97.125, openings }, more));
  const windowAt = (from, width) => ({ from, width, sill: 44.5, head: 82.5 });
  const doorAt = (from, width) => ({ from, width, sill: 0, head: 82.5 });

  const WALLS = {
    window: wall('w', 96, [windowAt(30, 36)]),
    door: wall('d', 96, [doorAt(29, 38)]),
    wide: wall('x', 96, [windowAt(24, 48)], { header: 9.25 }),
    two: wall('t', 120, [windowAt(18, 30), windowAt(72, 30)]),
    plain: wall('p', 96, []),
    long: wall('l', 144, [doorAt(18, 38), windowAt(84, 36)]),
  };

  const LEVELS = [
    { id: 'names', kind: 'name', wall: 'window', title: 'Name the parts', learns: 'Find each part of a wall with a window, and learn its job.' },
    { id: 'window', kind: 'build', wall: 'window', title: 'Frame a window', learns: 'The plates and studs stand. Put in the pieces that go round the window.' },
    { id: 'door', kind: 'build', wall: 'door', title: 'Frame a doorway', learns: 'No sill this time, and the bottom plate stops at the opening.' },
    { id: 'wide', kind: 'build', wall: 'wide', title: 'A wider window', learns: 'A 4\'-0" opening. The level states a deeper header, two 2x10.' },
    { id: 'find', kind: 'find', wall: 'window', title: 'Find the mistake', learns: 'Four walls, each with one thing wrong. Tap it.' },
    { id: 'fix', kind: 'fix', wall: 'window', title: 'Fix the wall', learns: 'Take out the piece that is wrong and put it in properly.',
      rounds: ['short-jack', 'header-low', 'cripple-off'] },
    { id: 'check', kind: 'check', wall: 'window', title: 'Check the AI\'s wall', learns: 'A proposed wall with planted faults. Find them before you accept it.' },
  ];

  const LIMIT = 'These walls show how the pieces are arranged. Header and stud sizes are stated for the game, not designed or checked. ' +
    'Real sizes and nailing come from the building code or an engineer.';

  // What to say when a piece lands where it does not belong.
  const WHERE = {
    king: 'A king stud stands beside the opening, outside the jack, and runs from plate to plate.',
    jack: 'A jack stud stands at the very edge of the opening, against the king, and stops at the head height.',
    header: 'The header runs across the top of the opening, from king to king, and sits on the jacks.',
    sill: 'The rough sill runs across the bottom of the window, from jack to jack.',
    'cripple-top': 'A cripple over the header stands on one of the 16 inch stud marks.',
    'cripple-bottom': 'A cripple under the sill stands on one of the 16 inch stud marks.',
  };

  const nameOf = (role) => V.lessons.nameOf(role);
  const jobOf = (role) => (V.lessons.MEET.find((m) => m.roles.includes(role)) || {}).job || '';
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  // How far (u, z) is from a part; 0 inside it.
  function gap(o, p, u, z) {
    const s = V.wall.span(o, p);
    return Math.hypot(Math.max(s.u0 - u, 0, u - s.u1), Math.max(s.z0 - z, 0, z - s.z1));
  }
  // The part at (u, z), else the nearest within `near`; of two as near, the smaller.
  function partAt(o, parts, u, z, near) {
    const found = parts.map((p) => ({ p, d: gap(o, p, u, z), a: p.size[0] * p.size[2] })).filter((q) => q.d <= near);
    found.sort((a, b) => a.d - b.d || a.a - b.a);
    return found.length ? found[0].p : null;
  }
  // Is this piece in that place.
  function same(o, a, b) {
    if (a.role !== b.role) return false;
    const x = V.wall.span(o, a), y = V.wall.span(o, b);
    return ['u0', 'u1', 'z0', 'z1'].every((k) => Math.abs(x[k] - y[k]) < 0.26);
  }

  Object.assign(G, { WALLS, LEVELS, LIMIT, WHERE, nameOf, jobOf, cap, gap, partAt, same });
})(window);
