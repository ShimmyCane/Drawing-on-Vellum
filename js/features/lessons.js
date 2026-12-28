/* Drawing on Vellum: the framing lessons. A lesson is a project of its own (an elevation, a 3-D view and a section), so
   the person's work is never touched. The panel asks, the rules (core/lessons.js, core/wallcheck.js) look at the model,
   and the panel says what is right and why. Where the person is, is on the elevation sheet (sheet.lesson). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), L = V.lessons, A = L.ASSIGNMENT;
  let listing = false, starting = false;

  const sheetOf = (app) => app.doc.sheets().find((s) => s.lesson) || null;
  const state = (app) => { const s = sheetOf(app); return s ? s.lesson : null; };
  // Only what has been accepted counts: a proposal from an AI never ticks a rule for the student.
  const parts = (app) => app.model(V.revision(app.doc.all('ops'))).model.parts;
  const kept = (app) => Object.assign({ done: {}, at: {} }, app.data && app.data.prefs ? app.data.prefs.get('lessons') : null);
  const keep = (app, what) => app.data.prefs.set('lessons', Object.assign(kept(app), what));
  // The project to go on with: the lesson on the table (it may have come from another device), else the last one here.
  const going = (app, id) => {
    if ((state(app) || {}).id === id) return app.doc.project().id;
    const p = kept(app).at[id];
    return p && app.data.exists(p) && !app.data.wasDeleted(p) ? p : null;
  };
  const say = (app, text, good) => app.session.set({ said: text ? { text, good: !!good } : null });
  const patch = (app, fields) => {
    const s = sheetOf(app);
    app.doc.change('Lesson step', (tx) => tx.patch('sheets', s.id, { lesson: Object.assign({}, s.lesson, fields) }), { undo: false });
  };
  function markDone(app, id) {
    if (!kept(app).done[id]) keep(app, { done: Object.assign({}, kept(app).done, { [id]: true }) });
  }

  // ---------- a new lesson project ------------------------------------------------------------------------
  // Side by side, or the elevation over the other two: whichever shows the elevation larger here.
  function places(app) {
    const w = app.board.el.clientWidth - (app.ui.phone() ? 0 : 352), h = app.board.el.clientHeight - 140;
    const wide = Math.min(w / 1200, h / 640) > Math.min(w / 600, h / 1150);
    return wide ? [[0, 0, 600, 600], [640, 0, 320, 600], [1000, 0, 220, 600]] : [[0, 0, 600, 600], [0, 680, 380, 420], [400, 680, 200, 420]];
  }
  function sheets(app, project, model) {
    const make = (i, fields) => {
      const [x, y, w, h] = places(app)[i];
      return V.sheets.make(Object.assign({ id: `${project}-s${i}`, project, x, y, w, h, z: i + 1 }, fields));
    };
    const front = make(0, { number: 'A', name: 'The wall', kind: 'front', model: true, placed: true, window: { u0: -62, v0: -110, w: 124, h: 124 } });
    const view = make(1, { name: '3-D view', kind: 'view' });
    if (view.w < view.h * 0.7) view.camera = { radius: 280 };     // a tall view stands back, or the wall's ends are cut off
    const section = make(2, { number: 'B', name: 'Through the window', kind: 'section', model: true, placed: true,
      cut: { line: { a: [-6, -12], b: [-6, 12] } } });
    section.window = V.views.windowFor(model, section);
    return [front, view, section];
  }
  async function begin(app, id) {
    const lesson = L.LIST.find((l) => l.id === id), pid = V.uid('p'), updated = new Date().toISOString();
    const wrong = id === 'find' ? L.mistakes()[0].ops : null;
    const ops = (wrong || L.startParts(id)).map((op, i) => (
      { id: `${pid}-o${i + 1}`, project: pid, seq: i + 1, status: 'accepted', rev: 0, batch: 'seed', author: 'seed', op, updated }));
    const list = sheets(app, pid, V.replay(ops)).map((s, i) => Object.assign(s, { updated }, i ? null : { lesson: { id, round: 0 } }));
    await app.data.add({ id: pid, name: `Lesson: ${lesson.name}`, updated }, { sheets: list, ops });
    await app.data.openProject(pid);
    keep(app, { at: Object.assign({}, kept(app).at, { [id]: pid }) });
    fit(app);
  }
  async function start(app, id, again) {
    if (starting) return;
    starting = true;
    try {
      const had = !again && going(app, id);
      listing = false;
      if (!had) await begin(app, id);
      else {
        if (app.doc.project().id !== had) await app.data.openProject(had);
        else enter(app);
        if (!state(app)) await begin(app, id);       // its wall drawing was deleted: a new one, and the old project is kept
      }
    } finally {
      starting = false;
    }
  }
  // The sheets in what the panel leaves free, and under the card that names a picked part. A phone shows the elevation
  // alone, over the panel.
  function fit(app) {
    app.ui.refreshNow();
    const board = app.board.el.getBoundingClientRect(), size = { w: app.board.el.clientWidth, h: app.board.el.clientHeight };
    const room = Object.assign(app.ui.room(), { top: 72 }), panel = root.document.querySelector('#panel');
    if (app.ui.phone() && !panel.hidden) room.bottom = Math.max(0, board.bottom - panel.getBoundingClientRect().top);
    const list = app.ui.phone() ? [sheetOf(app)] : app.doc.shown();
    app.board.look(V.camera.fitSheets(list, size, room), { ease: true });
  }
  // A project has been opened, or a lesson chosen again.
  function enter(app) {
    const s = state(app);
    listing = false;
    if (s) app.session.set({ panel: 'lessons', tool: 'frame', part: null, piece: null, said: null, hiddenParts: [] });
    else {
      app.session.set({ piece: null, said: null, part: null });
      if (app.session.get().tool === 'frame') app.session.set({ tool: 'pencil' });
    }
  }

  // Where the person is in a lesson is not a step of Undo, but it is on a sheet record that a move or a fold of the
  // sheet puts back whole: the place reached is kept.
  function stays(app, e) {
    if (e.source !== 'undo' && e.source !== 'redo') return;
    for (const c of e.changes) {
      const had = c.table === 'sheets' && c.before && c.before.lesson, now = c.after;
      if (had && now && !now.deleted && JSON.stringify(now.lesson) !== JSON.stringify(had)) {
        app.doc.change('Lesson step', (tx) => tx.patch('sheets', c.id, { lesson: had }), { undo: false });
      }
    }
  }

  // ---------- what a picked part means --------------------------------------------------------------------
  function answerMeet(app, s, part) {
    const q = L.MEET[s.round], name = L.nameOf(part.role);
    if (!q) say(app, `That is the ${name}.`);
    else if (!q.roles.includes(part.role)) say(app, `That is the ${name}. Look for ${q.ask}, and tap again.`);
    else {
      say(app, `Yes, that is the ${name}. ${q.job}`, true);
      patch(app, { round: s.round + 1 });
      if (s.round + 1 >= L.MEET.length) markDone(app, 'meet');
    }
  }
  function answerFind(app, s, part) {
    const m = L.mistakes()[s.round];
    if (!m || s.found) return;
    if (m.key === 'header-low' && part.role === 'cripple-top') say(app, 'That cripple has a gap under it, but it has not moved. What should it stand on?');
    else if (part.id !== m.wrong) say(app, `The ${L.nameOf(part.role)} you tapped is not the mistake. Look again.`);
    else {
      say(app, null);
      patch(app, { found: true });
      if (s.round + 1 >= L.mistakes().length) markDone(app, 'find');
    }
  }
  function picked(app, id) {
    const s = state(app), part = id && parts(app).find((p) => p.id === id);
    if (!s || !part) return;
    if (s.id === 'meet') answerMeet(app, s, part);
    if (s.id === 'find') answerFind(app, s, part);
  }
  function nextWall(app) {
    const s = state(app), round = s.round + 1, m = L.mistakes();
    const list = m[round] ? L.turnInto(parts(app), m[round].ops) : [];
    const sheet = sheetOf(app);
    V.frameWork.write(app, 'The next wall', list, { undo: false, author: 'seed' },
      (tx) => tx.patch('sheets', sheet.id, { lesson: { id: 'find', round } }));
    app.session.set({ part: null, said: null, hiddenParts: [] });
  }

  // ---------- commands ------------------------------------------------------------------------------------
  const C = (o) => V.command(Object.assign({ group: 'model' }, o));
  for (const l of L.LIST) {
    C({ id: `lesson.${l.id}`, name: l.name, icon: 'lesson', help: `Opens the lesson “${l.name}”, where you left it or as a new project.`,
      run: (app) => start(app, l.id) });
    C({ id: `lesson.${l.id}.again`, name: `${l.name}, from the start`, icon: 'rotate', when: (app) => !!going(app, l.id),
      help: 'Makes a new project for this lesson. The one you had is kept.', run: (app) => start(app, l.id, true) });
  }
  const framing = (app) => (state(app) || {}).id === 'frame';
  // What the hand holds, or null when another tool is up: then no piece shows as chosen.
  const held = (app) => (app.session.get().tool === 'frame' ? app.session.get().piece : null);
  const choose = (app, piece) => {
    const same = held(app) === piece;
    app.session.set({ tool: 'frame', piece: same ? null : piece, part: null, said: null });
  };
  for (const role of V.wall.PIECES) {
    const name = L.nameOf(role), Name = name.charAt(0).toUpperCase() + name.slice(1);
    C({ id: `lesson.piece.${role}`, name: Name, icon: role, help: `Chooses the ${name}. Then tap the wall where it goes.`, when: framing,
      active: (app) => held(app) === role, run: (app) => choose(app, role) });
  }
  C({ id: 'lesson.takeout', name: 'Take out', icon: 'delete', help: 'Then tap a piece you put in, to take it out.', when: framing,
    active: (app) => held(app) === 'out', run: (app) => choose(app, 'out') });
  const mine = (app) => framing(app) && L.isPiece(parts(app).find((p) => p.id === app.session.get().part));
  C({ id: 'lesson.remove', name: 'Take out this piece', short: 'Take out', icon: 'delete', on: ['sheet', 'view'], rank: 1, when: mine,
    help: 'Takes out the piece you picked. Undo brings it back.', run: (app) => V.frameWork.takeOut(app, app.session.get().part) });
  C({ id: 'lesson.next', name: 'Next wall', icon: 'right', help: 'Goes on to the next wall with something wrong.',
    when: (app) => { const s = state(app); return !!s && s.id === 'find' && !!s.found; }, run: nextWall });
  C({ id: 'lesson.copy', name: 'Copy question for AI', icon: 'copy', phone: true, when: (app) => !!state(app),
    help: 'Copies the lesson, what stands and what is not yet right, to paste into an AI chat. No account is needed.',
    run: (app) => app.ui.copy(L.question(state(app), parts(app)), 'Copied. Paste it into an AI chat.') });
  C({ id: 'lesson.list', name: 'All lessons', icon: 'back', phone: true, help: 'Shows the list of lessons.', when: (app) => !!state(app),
    run: (app) => { listing = true; app.session.set({ panel: 'lessons', said: null }); app.ui.refresh(); } });
  C({ id: 'lesson.open', name: 'Lessons', icon: 'lesson', phone: true, on: ['sheet', 'view'], rank: 2, when: (app) => app.ui.phone(),
    help: 'Opens the lessons on framing a wall.', run: (app) => app.ui.open('lessons') });

  // ---------- the panel -----------------------------------------------------------------------------------
  function listView(app) {
    const h = app.ui.el, k = kept(app);
    const card = (l, i) => h('section', { class: 'lesson-card' },
      h('h3', null, `Lesson ${i + 1}${k.done[l.id] ? ' · done' : ''}`), h('p', null, l.learns),
      app.ui.press(`lesson.${l.id}`, { cls: 'wide', name: going(app, l.id) ? `${l.name}: go on` : l.name }),
      going(app, l.id) ? app.ui.press(`lesson.${l.id}.again`, { cls: 'wide', name: 'Start again' }) : null);
    return [h('p', null, 'Learn how a wood stud wall with a window is framed, on real drawings and in 3-D.'), ...L.LIST.map(card),
      h('p', { class: 'soft' }, 'Each lesson is a new project. Your own drawings stay as they are.')];
  }
  const said = (app) => {
    const s = app.session.get().said;
    return s ? app.ui.el('p', { class: `lesson-said ${s.good ? 'good' : ''}`, role: 'status' }, s.text) : null;
  };
  function meetView(app, s) {
    const h = app.ui.el, q = L.MEET[s.round];
    return [h('p', { class: 'soft' }, `Found ${s.round} of ${L.MEET.length}`),
      q ? h('p', { class: 'lesson-ask' }, `Tap ${q.ask}.`) : h('p', { class: 'lesson-ask' }, 'Done. You found all the parts.'),
      q ? h('p', { class: 'soft' }, 'Tap on drawing A or in the 3-D view.') : app.ui.press('lesson.frame', { cls: 'main', name: 'Go on to lesson 2' }),
      said(app)];
  }
  function ruleRow(app, r) {
    const h = app.ui.el;
    return h('li', { class: r.ok ? 'ok' : '', 'data-rule': r.id }, h('span', { class: 'tick', 'aria-hidden': 'true' }, r.ok ? app.ui.icon('check') : null),
      h('div', null, h('b', null, r.title), h('span', { class: 'sr' }, r.ok ? ' (done)' : ' (not yet)'), h('small', null, r.why)));
  }
  function extraRows(app, ids) {
    const h = app.ui.el, list = parts(app).filter((p) => ids.includes(p.id));
    if (!list.length) return null;
    return h('div', { class: 'lesson-extra' }, h('h3', null, 'No rule wants these'), h('ul', null, list.map((p) => {
      const at = V.wall.span(A, p);
      return h('li', { 'data-extra': p.id }, `The ${L.nameOf(p.role)} at ${V.formatLength(at.u0)} from the left, ${V.formatLength(at.z0)} up.`);
    })));
  }
  function frameView(app) {
    const h = app.ui.el, r = V.wallcheck.check(A, parts(app)), piece = held(app);
    const how = piece === 'out' ? 'Tap a piece you put in.' : piece ? `Tap drawing A where the ${L.nameOf(piece)} goes.` : 'Choose a piece, then tap drawing A.';
    return [r.done ? h('p', { class: 'lesson-ask' }, 'Done. Your window is framed.') : h('p', { class: 'lesson-ask' }, how),
      h('div', { class: 'lesson-tray', role: 'group', 'aria-label': 'Pieces' },
        V.wall.PIECES.map((p) => app.ui.press(`lesson.piece.${p}`)), app.ui.press('lesson.takeout'), app.ui.press('app.undo')),
      piece && piece !== 'out' && !r.done ? h('p', { class: 'soft' }, 'The places are narrow. Zoom in on drawing A if a tap misses.') : null,
      said(app),
      r.done ? app.ui.press('lesson.find', { cls: 'main', name: 'Go on to lesson 3' }) : null,
      h('h3', null, `Checklist: ${r.rules.filter((q) => q.ok).length} of ${r.rules.length}`),
      h('ul', { class: 'lesson-rules' }, r.rules.map((q) => ruleRow(app, q))),
      extraRows(app, r.extra)];
  }
  function findView(app, s) {
    const h = app.ui.el, all = L.mistakes(), m = all[s.round];
    if (!m) return [h('p', { class: 'lesson-ask' }, 'Done. You found all four mistakes.')];
    const last = s.round + 1 >= all.length;
    return [h('p', { class: 'soft' }, `Wall ${s.round + 1} of ${all.length}`),
      h('p', { class: 'lesson-ask' }, s.found ? 'You found it.' : 'One thing is wrong in this wall. Tap it.'),
      s.found ? h('p', { class: 'lesson-said good', role: 'status' }, m.why) : said(app),
      s.found ? app.ui.press('lesson.next', { cls: 'main', name: last ? 'Finish' : 'Next wall' }) : h('p', { class: 'soft' }, 'Tap on drawing A or in the 3-D view.')];
  }
  function view(app) {
    const s = state(app), h = app.ui.el;
    if (!s || listing) return listView(app);
    const title = L.LIST.find((l) => l.id === s.id).name;
    const body = s.id === 'meet' ? meetView(app, s) : s.id === 'find' ? findView(app, s) : frameView(app);
    return [h('h3', null, title), ...body, h('hr'), app.ui.press('lesson.copy', { cls: 'wide' }), app.ui.press('lesson.list', { cls: 'wide' }),
      h('p', { class: 'soft' }, `${L.SAID} ${L.LIMIT}`)];
  }
  function panel(app, el) {
    const key = () => {
      const now = app.session.get();
      return [app.doc.project() && app.doc.project().id, app.doc.version(), now.part, now.piece, now.tool, now.said, listing, kept(app), app.doc.canUndo(), app.ui.phone()];
    };
    return app.ui.live(el, key, () => view(app));
  }

  // ---------- the rough opening, dashed on the elevation --------------------------------------------------
  function opening(c, sheet, how) {
    if (!sheet.lesson || !how.win) return;
    const p = A.openings[0], k = how.box.w / how.win.w;
    const x = how.box.x + (p.from - A.length / 2 - how.win.u0) * k, y = how.box.y + (-p.head - how.win.v0) * k;
    const w = p.width * k, hi = (p.head - p.sill) * k;
    c.strokeStyle = '#2a6f97';
    c.lineWidth = Math.max(1, Math.min(2.5, k * 0.4));
    c.setLineDash([Math.max(4, k * 2), Math.max(3, k * 1.4)]);
    c.strokeRect(x, y, w, hi);
    c.setLineDash([]);
    if (w < 90) return;
    c.fillStyle = '#2a6f97';
    c.textAlign = 'center';
    c.font = `${Math.max(9, Math.min(16, k * 3))}px system-ui, sans-serif`;
    c.fillText('Rough opening', x + w / 2, y + hi / 2);
    c.fillText(`${V.formatLength(p.width)} by ${V.formatLength(p.head - p.sill)}`, x + w / 2, y + hi / 2 + Math.max(12, Math.min(20, k * 4)));
  }

  V.feature({
    id: 'lessons',
    paint: { under: opening },
    panel: { icon: 'lesson', name: 'Lessons', quiet: true, help: 'Lessons on framing a wall with a window.', make: panel },
    start(app) {
      app.doc.on('open', () => enter(app));
      app.session.on('change', ({ now, was }) => { if (now.part !== was.part) picked(app, now.part); });
      app.doc.on('change', (e) => {
        stays(app, e);
        if (framing(app) && V.wallcheck.check(A, parts(app)).done) markDone(app, 'frame');
      });
    },
  });
})(window);
