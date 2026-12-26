/* Playing a level: the state of it, the tray, the words, the checklist and the result with stars. */
(function (root) {
  'use strict';
  const V = root.VL, G = V.game;
  const $ = (id) => document.getElementById(id);

  // An element: h('button', { class: 'btn', onclick }, 'Words', child)
  G.h = function (tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v);
    }
    el.append(...kids.filter((q) => q !== null && q !== undefined && q !== false));
    return el;
  };
  const h = G.h;
  const starsFor = (cost) => (cost <= 1 ? 3 : cost <= 4 ? 2 : 1);
  G.starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);

  let s = null;                                 // the level being played
  const mode = () => G.modes[s.level.kind];

  function scene() {
    const ghosts = s.ghost ? [s.ghost] : [];
    return { wall: s.wall, parts: s.parts, ghosts, wrong: s.wrong, glow: s.glow, picked: s.picked };
  }
  // The pieces, then Hint (or Next) and Start over, in one grid so the dock stays low.
  function buttons() {
    const items = mode().tray ? mode().tray(s) : [], over = mode().done(s);
    const tool = ([id, name]) => h('button', { class: 'btn', type: 'button', 'data-tool': id, 'aria-pressed': String(s.tool === id),
      onclick: () => { if (mode().choose) return act(() => mode().choose(s, id)); s.tool = id; paint(); } }, name);
    let step = h('button', { class: 'btn', id: 'hint', type: 'button', onclick: () => act(() => mode().hint(s)) }, 'Hint');
    if (over) step = s.round + 1 < mode().rounds(s) ? h('button', { class: 'btn go', id: 'next', type: 'button', onclick: nextRound }, 'Next') : null;
    return h('div', { class: 'tray', role: 'group', 'aria-label': 'Pieces and help' }, ...items.map(tool),
      ...[step, h('button', { class: 'btn', id: 'again', type: 'button', onclick: () => G.play(s.level.id) }, 'Start over')].filter(Boolean));
  }
  function dock() {
    $('dock').replaceChildren(h('p', { class: `said ${s.said.tone}`, id: 'said', role: 'status' }, s.said.text), buttons());
  }
  function checklist() {
    const got = mode().list(s);
    $('list').replaceChildren(h('h2', null, got.head), h('ul', null, ...got.items.map((q) => h('li', { class: q.ok ? 'ok' : '' },
      h('span', { class: 'tick', 'aria-label': q.ok ? 'done' : 'not yet' }, q.ok ? '✓' : ''),
      h('span', null, q.title, q.why ? h('small', null, q.why) : null)))), h('p', { class: 'note' }, G.LIMIT));
  }
  function paint() {
    const [task, more] = mode().task(s);
    $('task').replaceChildren(task, h('small', { class: 'more' }, more), h('small', { id: 'count' }, `Wrong tries ${s.misses} · hints ${s.hints}`));
    dock();
    checklist();
    G.stage.show(scene());
  }
  // One thing the player did; then see whether that finished the wall.
  function act(fn) {
    if (s.over) return;
    fn();
    paint();
    if (mode().done(s) && s.round + 1 >= mode().rounds(s)) finish();
  }
  function nextRound() {
    s.round++;
    s.glow = new Set();
    s.picked = new Set();
    s.shown = false;
    mode().start(s);
    s.said = { text: '', tone: '' };
    paint();
  }
  function finish() {
    s.over = true;
    const n = starsFor(s.misses + s.hints), at = G.LEVELS.indexOf(s.level), next = G.LEVELS[at + 1];
    G.keep(s.level.id, n);
    const words = n === 3 ? 'Clean work.' : n === 2 ? 'Well done. It all stands where it should.' : 'You got there. Play again for more stars.';
    const box = $('result');
    box.replaceChildren(
      h('h2', null, `${s.level.title}: done`),
      h('p', { class: 'stars', 'aria-label': `${n} of 3 stars` }, G.starText(n)),
      h('p', null, `${words} Wrong tries ${s.misses}, hints ${s.hints}.`),
      h('p', { class: 'soft' }, 'Three stars: at most 1 wrong try or hint. Two: at most 4.'),
      h('div', { class: 'row' },
        next ? h('a', { class: 'btn go', id: 'onward', href: `#level/${next.id}` }, 'Next level')
          : h('a', { class: 'btn go', id: 'onward', href: '#walls/window' }, 'See the reference walls'),
        h('button', { class: 'btn', type: 'button', onclick: () => G.play(s.level.id) }, 'Play again'),
        h('button', { class: 'btn', id: 'look', type: 'button', onclick: () => { box.hidden = true; } }, 'Look at the wall')));
    box.hidden = false;
  }

  G.play = function (id) {
    const level = G.LEVELS.find((l) => l.id === id);
    s = { level, wall: G.WALLS[level.wall], round: 0, misses: 0, hints: 0, over: false, glow: new Set(), picked: new Set(),
      said: { text: level.learns, tone: '' } };
    s.say = (text, tone) => { s.said = { text, tone: tone || '' }; };
    s.miss = (text) => { s.misses++; s.say(text, 'bad'); };
    mode().start(s);
    $('result').hidden = true;
    G.stage.open(level.title, (hit) => { if (!mode().done(s)) act(() => mode().tap(s, hit)); });
    paint();
  };
  G.state = () => s;
})(window);
