/* Drawing on Vellum: the section cube, in the upper right of the 3-D view in use. It turns as the view turns. A tap on a
   face cuts the model there, facing that way, through its middle; a drag then slides the cut back and forth. After a few
   seconds the cube fades to half and the view turns as before. A tap on the cube again shows the section cut choices
   under it: Adjust (a drag slides the cut), Reset (no cut), Additional (the next face tapped adds a cut, so the model can
   be cut from two or three sides at once), Custom (rings as in Blender turn the cut to any angle). The cuts are the
   view's sheet.cut.planes (core/slice.js); Undo takes them back. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}),
    L = V.slice;
  const SIZE = 60,
    EDGE = 16,
    ROW = 44,
    REST = { adjust: 3000, add: 6000, menu: 6000, custom: 6000 }, // how long each stays without a touch
    INK = '#1f5c8f',
    CHOICES = [
      ['adjust', 'Adjust'],
      ['reset', 'Reset'],
      ['more', 'Additional'],
      ['custom', 'Custom'],
    ];
  let app = null,
    now = { id: null, mode: 'rest', at: 0 },
    timer = 0;

  const viewIn = (a) => {
    const s = a.sheet();
    return s && s.kind === 'view' && !s.locked ? s : null;
  };
  const boxOf = (a) => L && V.bounds(a.model(viewIn(a).version).model.parts);
  // Shown and touched only on the view in use, large enough for it.
  const here = (a, s) => !!s && s.kind === 'view' && !s.locked && (a.session.get().sheet === s.id || a.session.get().full === s.id);
  // The mode, once its time is up, is rest again.
  function mode(s) {
    if (now.id !== s.id) now = { id: s.id, mode: 'rest', at: 0 };
    if (now.mode !== 'rest' && performance.now() - now.at > REST[now.mode]) now.mode = 'rest';
    return now.mode;
  }
  function set(s, m) {
    now = { id: s.id, mode: m, at: performance.now() };
    clearTimeout(timer);
    if (m !== 'rest') timer = setTimeout(() => app.board.redraw(), REST[m] + 30);
    app.board.redraw();
  }
  const touched = () => {
    now.at = performance.now();
    clearTimeout(timer);
    if (now.mode !== 'rest') timer = setTimeout(() => app.board.redraw(), REST[now.mode] + 30);
  };

  // ---------- where things are on the screen ----------
  function layout(box, look) {
    const b = L.basis(look),
      at = [box.x + box.w - EDGE - SIZE * 0.8, box.y + EDGE + SIZE * 0.8],
      right = box.x + box.w - EDGE,
      rows = CHOICES.map(([id, name], i) => ({ id, name, y: at[1] + SIZE * 0.9 + i * ROW, x0: right - 124, x1: right }));
    const middle = [box.x + box.w / 2, box.y + box.h / 2];
    return { b, at, rows, middle, radius: Math.min(box.w, box.h) * 0.26 };
  }
  const lookOf = (s, turning) => turning || s.shot || s.camera || null;

  // ---------- the cut written down ----------
  const planes = (s) => L.planesOf(s.cut);
  function write(s, list, name, join) {
    app.doc.change(name, (tx) => tx.patch('sheets', s.id, { cut: list.length ? { planes: list } : null }), join ? { join } : undefined);
  }
  function onFace(s, id, add) {
    const box = boxOf(app);
    if (!box) {
      app.toast('Nothing is built yet to cut.');
      return;
    }
    const p = L.onFace(id, box);
    write(s, add ? planes(s).concat(p) : [p], add ? 'Add a section cut' : 'Section cut');
    set(s, 'adjust');
  }
  // A drag that slides the last cut: pixels to inches by the size of the model on the screen.
  function sliding(s, box, start) {
    const join = `slice:${V.uid('d')}`,
      model = boxOf(app),
      per = Math.hypot(...model.max.map((n, i) => n - model.min[i])) / Math.max(box.h, 1);
    let last = start;
    return (at) => {
      const list = planes(app.doc.sheet(s.id) || s);
      if (!list.length) return;
      const b = L.basis(lookOf(app.doc.sheet(s.id) || s)),
        p = list[list.length - 1],
        moved = L.slide(p, L.slideBy(b, p.n, at[0] - last[0], at[1] - last[1], per), model);
      last = at;
      write(s, list.slice(0, -1).concat(moved), 'Slide the section cut', join);
      touched();
    };
  }
  function turning(s, ring, centre, start) {
    const join = `slice:${V.uid('d')}`,
      model = boxOf(app);
    let last = start;
    return (at) => {
      const list = planes(app.doc.sheet(s.id) || s);
      if (!list.length) return;
      const p = L.rotate(list[list.length - 1], ring.axis, L.turnBy(ring, centre, last, at), model);
      last = at;
      write(s, list.slice(0, -1).concat(p), 'Turn the section cut', join);
      touched();
    };
  }
  const drag = (go, tap) => ({ move: (g) => g.moved && go(g.at), up: (g) => g.moved && go(g.at), tap: tap || (() => {}), cancel() {} });

  // ---------- touched ----------
  function onCube(s, face, p, box) {
    const m = mode(s),
      slide = sliding(s, box, p);
    let made = !!planes(s).length;
    const tap = () => {
      if (!planes(s).length || m === 'menu' || m === 'add') onFace(s, face, m === 'add');
      else set(s, 'menu');
    };
    return drag((at) => {
      if (!made) {
        onFace(s, face, false);
        made = true;
      }
      slide(at);
    }, tap);
  }
  function grab(a, p, what) {
    const s = what.sheet;
    if (!L || !s || what.part !== 'body' || !here(a, s)) return null;
    const box = a.board.frame(s).body;
    if (box.w < 240 || box.h < 200) return null;
    const lay = layout(box, lookOf(s)),
      m = mode(s),
      face = L.faceAt(L.cube(lay.b, lay.at, SIZE), p);
    if (face) return { sheet: s, tool: onCube(s, face, p, box) };
    const row = m === 'menu' && lay.rows.find((r) => p[0] >= r.x0 && p[0] <= r.x1 && Math.abs(p[1] - r.y) <= ROW / 2);
    if (row) return { sheet: s, tool: drag(() => {}, () => a.run(`slice.${row.id}`)) };
    if (m === 'custom' && planes(s).length) {
      const ring = L.ringAt(L.rings(lay.b, lay.middle, lay.radius), p, 14);
      if (ring) return { sheet: s, tool: drag(turning(s, ring, lay.middle, p)) };
    }
    if (m === 'adjust' && planes(s).length) return { sheet: s, tool: drag(sliding(s, box, p)) };
    return null;
  }

  // ---------- painted ----------
  function paintCube(c, s, lay) {
    const list = planes(s),
      last = list[list.length - 1];
    c.lineWidth = 1.5;
    c.lineJoin = 'round';
    for (const f of L.cube(lay.b, lay.at, SIZE)) {
      const n = L.FACES.find((q) => q[0] === f.id)[2],
        cut = last && n[0] * last.n[0] + n[1] * last.n[1] + n[2] * last.n[2] > 0.99;
      c.beginPath();
      f.pts.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q)));
      c.closePath();
      c.fillStyle = cut ? '#cfe0f2' : '#fffefa';
      c.strokeStyle = INK;
      c.fill();
      c.stroke();
      if (f.near < -0.4) {
        c.fillStyle = INK;
        c.fillText(f.name, ...f.mid);
      }
    }
  }
  function paintRows(c, lay) {
    for (const r of lay.rows) {
      c.fillStyle = 'rgba(255, 254, 250, .92)';
      c.strokeStyle = INK;
      c.beginPath();
      c.roundRect(r.x0, r.y - 16, r.x1 - r.x0, 32, 6);
      c.fill();
      c.stroke();
      c.fillStyle = INK;
      c.fillText(r.name, (r.x0 + r.x1) / 2, r.y);
    }
  }
  function paintRings(c, s, lay) {
    const last = planes(s).slice(-1)[0];
    if (!last) return;
    c.lineWidth = 3;
    for (const r of L.rings(lay.b, lay.middle, lay.radius)) {
      c.strokeStyle = r.colour;
      c.beginPath();
      r.pts.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q)));
      c.stroke();
    }
    const n = L.onScreen(lay.b, last.n),
      tip = [lay.middle[0] + n[0] * lay.radius * 0.8, lay.middle[1] + n[1] * lay.radius * 0.8];
    c.strokeStyle = INK;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(...lay.middle);
    c.lineTo(...tip);
    c.stroke();
    c.fillStyle = INK;
    c.beginPath();
    c.arc(...tip, 5, 0, 7);
    c.fill();
  }
  function over(c, s, how) {
    if (!L || how.level !== 'live' || !app || !here(app, s) || how.box.w < 240 || how.box.h < 200) return;
    const lay = layout(how.box, lookOf(s, how.turning)),
      m = mode(s);
    c.font = '600 11px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.globalAlpha = m === 'rest' ? 0.5 : 1;
    paintCube(c, s, lay);
    c.globalAlpha = 1;
    c.font = '600 13px system-ui, sans-serif';
    if (m === 'menu') paintRows(c, lay);
    if (m === 'custom') paintRings(c, s, lay);
  }

  // ---------- the choices, as commands ----------
  const cutView = (a) => !!viewIn(a) && !!L;
  const cuts = (a) => cutView(a) && planes(viewIn(a)).length > 0;
  const C = (id, name, help, run, when) => V.command({ id: `slice.${id}`, name, icon: 'cut', group: 'model', on: ['view'], rank: 60, help, run, when });
  C('cube', 'Section cut', 'Shows the section cut choices under the cube. Tap a face of the cube to cut the model there.', (a) => set(viewIn(a), 'menu'), cutView);
  C('adjust', 'Adjust the cut', 'Drag on the view to slide the section cut back and forth.', (a) => set(viewIn(a), 'adjust'), cuts);
  C('reset', 'Reset the cut', 'Takes every section cut away: the whole model shows.', (a) => {
    write(viewIn(a), [], 'Reset the section cut');
    set(viewIn(a), 'rest');
  }, cutView);
  C('more', 'Additional cut', 'The next face of the cube you tap adds another cut, so the model is cut from two or three sides.', (a) => {
    set(viewIn(a), 'add');
    a.toast('Tap a face of the cube for another cut.');
  }, cuts);
  C('custom', 'Custom cut', 'Rings over the view turn the last cut to any angle: drag the red, green or blue ring.', (a) => set(viewIn(a), 'custom'), cuts);

  V.feature({
    id: 'slice',
    start(a) {
      app = a;
      a.session.on('change', ({ now: n, was }) => {
        if (n.sheet !== was.sheet) now = { id: null, mode: 'rest', at: 0 };
      });
    },
    paint: { over },
    grab,
  });
})(window);
