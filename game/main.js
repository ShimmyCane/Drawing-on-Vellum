/* The page: the level list, which screen shows (by the address after #), the stage both views share, and progress. */
(function (root) {
  'use strict';
  const V = root.VL, G = V.game, h = G.h;
  const $ = (id) => document.getElementById(id);
  const KEY = 'vl2.game.progress';

  let memory = {};                              // used when the browser keeps nothing
  function progress() {
    try { return Object.assign({}, memory, JSON.parse(root.localStorage.getItem(KEY))); } catch (e) { return memory; }
  }
  G.keep = function (id, stars) {
    memory = progress();
    memory[id] = Math.max(stars, memory[id] || 0);
    try { root.localStorage.setItem(KEY, JSON.stringify(memory)); } catch (e) { /* kept for this visit only */ }
    total();
  };
  function total() {
    const got = G.LEVELS.reduce((n, l) => n + (progress()[l.id] || 0), 0);
    $('stars').textContent = `★ ${got} of ${G.LEVELS.length * 3}`;
  }

  // The two views of one wall, drawn from the same parts.
  function stage() {
    let onTap = () => {}, scene = null, close = false;
    const flat = G.createFlat($('flat'), (hit) => onTap(hit));
    const solid = G.createSolid($('solid'), (hit) => onTap(hit));
    const draw = () => { if (scene) { flat.draw(Object.assign({ close }, scene)); solid.draw(scene); } };
    $('front').addEventListener('click', solid.front);
    $('closeup').addEventListener('click', () => {
      close = !close;
      $('closeup').setAttribute('aria-pressed', String(close));
      draw();
    });
    new ResizeObserver(() => { if (scene) solid.draw(scene); }).observe($('solid'));
    return { flat, solid,
      show: (next) => { scene = next; $('closeup').hidden = !next.wall.openings.length || next.wall.length > 96; draw(); },
      open: (title, tap) => { onTap = tap; close = false; $('closeup').setAttribute('aria-pressed', 'false'); $('title').textContent = title; solid.front(); } };
  }

  function card(href, title, words, extra) {
    return h('li', null, h('a', { class: 'card', href }, h('b', null, title), h('span', null, words), extra));
  }
  function home() {
    const got = progress();
    $('title').textContent = 'Frame it';
    $('home').replaceChildren(
      h('p', null, 'Learn how a wood stud wall goes together, one wall at a time.'),
      h('h2', null, 'Levels'),
      h('ol', { class: 'cards' }, ...G.LEVELS.map((l, i) => card(`#level/${l.id}`, `${i + 1}. ${l.title}`, l.learns,
        h('span', { class: 'stars', 'aria-label': `${got[l.id] || 0} of 3 stars` }, G.starText(got[l.id] || 0))))),
      h('h2', null, 'Reference walls'),
      h('ul', { class: 'cards' }, ...G.EXAMPLES.map((e) => card(`#walls/${e.id}`, e.name, e.text))),
      h('p', { class: 'note' }, G.LIMIT));
  }
  function route() {
    const [where, id] = root.location.hash.slice(1).split('/');
    const playing = (where === 'level' && G.LEVELS.some((l) => l.id === id)) || where === 'walls';
    $('home').hidden = playing;
    $('play').hidden = !playing;
    $('home-link').hidden = !playing;
    $('result').hidden = true;
    if (!playing) home();
    else if (where === 'walls') G.reference(id);
    else G.play(id);
    root.scrollTo(0, 0);
  }

  G.stage = stage();
  total();
  root.addEventListener('hashchange', route);
  route();
  document.documentElement.dataset.ready = 'yes';
})(window);
