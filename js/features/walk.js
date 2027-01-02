/* Drawing on Vellum: Walk, in a 3-D view. While it is on, W and S walk forward and back, A and D turn, Q and E step to
   the side, X turns round, Shift goes faster (core/walk.js). The mouse still looks round. The keys are the walk's while
   it is on, so A, E and X do not pick up the arc, the eraser or the section line. A view that goes round the model stands
   where it was looking, at eye height, and goes back to going round when Walk is pressed again; a camera view keeps where
   it was walked to. Escape, or another sheet, ends it. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}),
    W = V.walking,
    C = V.camshot;
  let app = null,
    walking = null, // { id } of the view being walked
    frame = 0,
    last = 0,
    fast = false,
    settle = 0;
  const held = new Set();
  const on = () => !!app && app.session.get().mode === 'walk';
  const viewOf = (a) => {
    const s = a.sheet();
    return s && s.kind === 'view' && !s.locked ? s : null;
  };
  const sheet = () => (walking ? app.doc.sheet(walking.id) : null);

  // Where a view that goes round the model is looking, as a camera standing there at eye height, facing the same way.
  function standing(s) {
    const O = V.orbit,
      m = O.middle(app.model(s.version).model.parts),
      c = O.whole(s.camera, m.span),
      e = O.eye(c, m.at),
      at = m.at.map((n, i) => n + c.pan[i]),
      a = Math.atan2(-(at[2] - e[2]), at[0] - e[0]); // scene [x, y, z] is model [x, -z, y]
    const x = at[0],
      y = -at[2];
    return C.make([x, y], [x + 120 * Math.cos(a), y + 120 * Math.sin(a)], { walked: true });
  }
  function begin(a) {
    const s = viewOf(a);
    if (!s) return;
    if (!s.shot) a.doc.change('Walk', (tx) => tx.patch('sheets', s.id, { shot: standing(s) }), { undo: false });
    walking = { id: s.id };
    a.session.set({ mode: 'walk' });
    a.toast('Walking. W and S walk, A and D turn, Q and E step to the side, X turns round. Shift goes faster. Escape stops.');
  }
  // Writes down where it stands. A view that went round the model goes back to that.
  function finish() {
    stop();
    const s = sheet();
    walking = null;
    if (!s) return;
    app.board.walk.end(s);
    const now = app.doc.sheet(s.id);
    if (now && now.shot && now.shot.walked) app.doc.change('Stop walking', (tx) => tx.patch('sheets', s.id, { shot: null }), { undo: false });
  }

  // ---------- the keys held down, a frame at a time ----------
  function stop() {
    if (frame) root.cancelAnimationFrame(frame);
    frame = 0;
    held.clear();
  }
  // Once nothing is held for a moment, where it stands is written down (one change, not one each frame).
  function later() {
    clearTimeout(settle);
    settle = setTimeout(() => {
      const s = sheet();
      if (s && !held.size) app.board.walk.end(s);
    }, 250);
  }
  function tick(t) {
    const s = sheet(),
      m = W.motion(held);
    if (!s || W.still(m)) {
      frame = 0;
      later();
      return;
    }
    app.board.walk.show(s, W.step(app.board.walk.shot(s), m, (t - last) / 1000, fast));
    last = t;
    frame = root.requestAnimationFrame(tick);
  }
  function go() {
    clearTimeout(settle);
    if (frame) return;
    last = root.performance.now();
    frame = root.requestAnimationFrame(tick);
  }
  const typing = (e) => !!(e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable]'));
  function down(e) {
    fast = e.shiftKey;
    if (!on() || !W.isWalkKey(e) || typing(e) || app.ui.busy() || app.session.get().panel === 'keys') return;
    const s = sheet();
    if (!s || app.session.get().sheet !== s.id) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.code === W.ABOUT) {
      if (!e.repeat) app.board.walk.show(s, C.about(app.board.walk.shot(s)));
      later();
      return;
    }
    held.add(e.code);
    go();
  }
  function up(e) {
    fast = e.shiftKey;
    if (!held.delete(e.code)) return;
    e.preventDefault();
    if (!held.size) later();
  }

  V.command({
    id: 'view.walk',
    name: 'Walk',
    short: 'Walk',
    icon: 'person',
    group: 'model',
    on: ['view'],
    rank: 4.5,
    help: 'Walk through the model with the keys: W and S forward and back, A and D turn, Q and E step to the side, X turns round. Press it again, or Escape, to stop.',
    when: (a) => !!viewOf(a) || on(),
    active: () => on(),
    run: (a) => (on() ? a.session.set({ mode: null }) : begin(a)),
  });
  V.feature({
    id: 'walk',
    start(a) {
      app = a;
      root.addEventListener('keydown', down, true);
      root.addEventListener('keyup', up, true);
      root.addEventListener('blur', () => {
        held.clear();
        later();
      });
      a.session.on('change', ({ now, was }) => {
        if (was.mode === 'walk' && now.mode !== 'walk') finish();
        else if (now.mode === 'walk' && walking && now.sheet !== walking.id) a.session.set({ mode: null });
      });
    },
  });
})(window);
