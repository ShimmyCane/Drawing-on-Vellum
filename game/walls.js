/* Reference walls: finished examples to turn, tap and read, with the way the weight goes down through each. */
(function (root) {
  'use strict';
  const V = root.VL, G = V.game;
  const $ = (id) => document.getElementById(id);

  const EXAMPLES = [
    { id: 'window', name: 'Window', text: 'An 8\'-0" wall with one window, rough opening 3\'-0" wide.' },
    { id: 'door', name: 'Doorway', text: 'An 8\'-0" wall with a doorway. The bottom plate stops at each side of it.' },
    { id: 'two', name: 'Two windows', text: 'A 10\'-0" wall with two windows, each framed on its own.' },
    { id: 'plain', name: '8 foot wall', text: 'An 8\'-0" wall with no openings: plates and studs at 16" on centre.' },
    { id: 'long', name: '12 foot wall', text: 'A 12\'-0" wall with a doorway and a window.' },
  ];
  // The way down, as [roles, words]. A wall with no openings goes plates, studs, plate.
  const AROUND = [
    [['cap-plate', 'top-plate'], 'What rests on the wall (a roof or a floor) presses on the two top plates.'],
    [['cripple-top'], 'Over an opening, the short cripples pass it down to the header.'],
    [['header'], 'The header carries it sideways, across the opening, to both ends.'],
    [['jack'], 'Each end of the header sits on a jack stud. The king beside it holds it upright.'],
    [['bottom-plate'], 'The jacks press on the bottom plate, and the floor or foundation under it takes it to the ground.'],
  ];
  const PLAIN = [
    [['cap-plate', 'top-plate'], 'What rests on the wall presses on the two top plates.'],
    [['stud'], 'The studs carry it straight down.'],
    [['bottom-plate'], 'The bottom plate spreads it onto the floor or foundation, and so to the ground.'],
  ];

  let w = null;                                 // { example, parts, step, picked }
  const steps = () => (w.wall.openings.length ? AROUND : PLAIN);

  function about() {
    const part = w.parts.find((p) => p.id === w.picked);
    if (!part) return 'Tap any piece, on the elevation or the 3-D wall, to read what it does.';
    const s = V.wall.span(w.wall, part), long = Math.max(s.u1 - s.u0, s.z1 - s.z0);
    return `${G.cap(G.nameOf(part.role))}, ${part.stock}, ${V.formatLength(long)} long. ${G.jobOf(part.role)}`;
  }
  function dock() {
    const h = G.h, n = steps().length;
    const word = w.step < 0 ? 'Show the load path' : w.step + 1 < n ? 'Next step' : 'Hide the load path';
    $('dock').replaceChildren(
      h('p', { class: `said ${w.step >= 0 ? 'good' : ''}`, id: 'said', role: 'status' }, w.step >= 0 ? `Step ${w.step + 1} of ${n}. ${steps()[w.step][1]}` : about()),
      h('div', { class: 'row' }, h('button', { class: 'btn go', id: 'path', type: 'button', onclick: () => {
        w.step = w.step + 1 < n ? w.step + 1 : -1;
        w.picked = null;
        paint();
      } }, word)));
  }
  function list() {
    const h = G.h, roles = [...new Set(w.parts.map((p) => p.role))];
    $('list').replaceChildren(
      h('h2', null, 'Parts in this wall'),
      h('div', { class: 'parts' }, ...roles.map((role) => h('button', { class: 'btn', type: 'button', 'data-role': role,
        onclick: () => { w.step = -1; w.picked = w.parts.find((p) => p.role === role).id; paint(); } }, G.cap(G.nameOf(role))))),
      h('h2', null, 'How the weight goes down'),
      h('ol', { class: 'path' }, ...steps().map(([, words], i) => h('li', null, h('b', null, `${i + 1}.`), h('span', null, words)))),
      h('p', { class: 'note' }, `This is the path for weight from above only. Wind and earthquake need sheathing and anchors, not shown. ${G.LIMIT}`));
  }
  function paint() {
    dock();
    list();
    const glow = new Set(w.step < 0 ? [] : w.parts.filter((p) => steps()[w.step][0].includes(p.role)).map((p) => p.id));
    G.stage.show({ wall: w.wall, parts: w.parts, ghosts: [], wrong: new Set(), glow, picked: new Set(w.picked ? [w.picked] : []) });
  }

  G.EXAMPLES = EXAMPLES;
  G.reference = function (id) {
    const example = EXAMPLES.find((e) => e.id === id) || EXAMPLES[0], wall = G.WALLS[example.id];
    w = { example, wall, parts: V.wall.layout(wall), step: -1, picked: null };
    $('result').hidden = true;
    G.stage.open('Reference walls', (hit) => {
      const part = w.parts.find((p) => p.id === hit.id) || G.partAt(w.wall, w.parts, hit.u, hit.z, hit.tol);
      w.step = -1;
      w.picked = part ? part.id : null;
      paint();
    });
    $('task').replaceChildren(
      G.h('span', { class: 'row' }, ...EXAMPLES.map((e) => G.h('a', { class: 'btn', href: `#walls/${e.id}`, 'aria-pressed': String(e === example) }, e.name))),
      G.h('small', null, example.text));
    paint();
  };
})(window);
