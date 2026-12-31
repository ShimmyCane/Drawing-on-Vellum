/* Drawing on Vellum: camera angles. Add camera stands one on a plan and makes a 3-D view sheet that looks through it.
   The plan shows where it stands, its target and how wide it sees; elevations show the two heights. Both dots can be
   dragged, and the view follows. The record is the view sheet's shot (core/camera.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), S = V.sheets, C = V.camshot;
  const REACH = 22, APART = 40, INK = '#1f5c8f';           // half of a 44 px hit area; the least between two dots
  let app = null;                                          // the hooks are given the sheet, not the page's app

  // A plan, or a sheet not defined yet that a plan is drawn on: u is model x, v is model -y.
  const isPlan = (s) => !!s && !s.set && (S.kindOf(s).view === 'top' || s.kind === 'blank');
  const isGround = (s) => !!s && !s.set && S.isDrawing(s) && !!(V.views.viewOf(s) || {}).ground;
  const linked = () => app.doc.sheets().filter((s) => s.kind === 'view' && s.shot && S.shown(s));
  // The cameras a sheet shows: a plan view shows all, an undefined sheet its own, an elevation all.
  function on(sheet) {
    if (!sheet || sheet.folded || sheet.hidden || !sheet.window) return [];
    if (isGround(sheet)) return linked();
    if (!isPlan(sheet)) return [];
    const all = S.kindOf(sheet).view === 'top';
    return linked().filter((s) => all || s.shot.from === sheet.id);
  }
  // Which way the sheet maps the model: a point to [u, v], and a move of [du, dv] back to inches.
  function mapping(sheet) {
    if (!isGround(sheet)) return { at: (p) => [p[0], -p[1]], by: (du, dv) => [du, -dv, 0] };
    const f = V.views.viewOf(sheet);
    return { at: (p) => V.views.toSheet(f, p), by: (du, dv) => [0, 1, 2].map((i) => du * f.u[i] + dv * f.v[i]) };
  }
  // Where the two dots are on the screen. When they would lie on each other, the target's is set aside, with a line back.
  function dots(sheet, view, screen) {
    const m = mapping(sheet), eye = screen(m.at(view.shot.eye)), true_ = screen(m.at(view.shot.aim));
    const dx = true_[0] - eye[0], dy = true_[1] - eye[1], far = Math.hypot(dx, dy);
    if (far >= APART) return { eye, aim: true_, real: true_ };
    const [x, y] = far > 1 ? [dx / far, dy / far] : [1, 0];
    return { eye, aim: [eye[0] + x * APART, eye[1] + y * APART], real: true_ };
  }

  // ---------- painted ---------------------------------------------------------------------------------------------
  const line = (c, a, b, dash) => { c.setLineDash(dash || []); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); c.setLineDash([]); };
  function body(c, at, angle) {
    c.save(); c.translate(...at); c.rotate(angle); c.fillStyle = '#fffefa';
    c.beginPath(); c.roundRect(-11, -7, 15, 14, 3); c.moveTo(4, -3); c.lineTo(11, -7); c.lineTo(11, 7); c.lineTo(4, 3);
    c.fill(); c.stroke(); c.restore();
  }
  function target(c, at) {
    c.fillStyle = '#fffefa'; c.beginPath(); c.arc(at[0], at[1], 8, 0, 7); c.fill(); c.stroke();
    c.fillStyle = INK; c.beginPath(); c.arc(at[0], at[1], 3, 0, 7); c.fill();
  }
  function words(c, text, x, y) {
    c.lineWidth = 3; c.strokeStyle = '#fffefa'; c.strokeText(text, x, y); c.fillStyle = INK; c.fillText(text, x, y);
    c.strokeStyle = INK; c.lineWidth = 1.5;
  }
  // The two edges of what it sees, as far as the target.
  function edges(c, shot, screen) {
    const half = (C.fov(shot.lens) * Math.PI) / 360, a = C.heading(shot), far = C.away(shot) / Math.cos(half), eye = screen([shot.eye[0], -shot.eye[1]]);
    for (const k of [-half, half]) line(c, eye, screen([shot.eye[0] + far * Math.cos(a + k), -(shot.eye[1] + far * Math.sin(a + k))]));
  }
  function one(c, sheet, view, screen) {
    const d = dots(sheet, view, screen), flat = !isGround(sheet), name = view.name || 'Camera';
    c.strokeStyle = INK; c.lineWidth = 1.5;
    if (flat) edges(c, view.shot, screen);
    line(c, d.eye, d.real, [6, 4]);
    if (d.aim !== d.real) line(c, d.real, d.aim, [2, 3]);
    // from the side it is drawn level: it never tips
    body(c, d.eye, flat ? Math.atan2(d.real[1] - d.eye[1], d.real[0] - d.eye[0]) : d.real[0] < d.eye[0] - 1 ? Math.PI : 0);
    target(c, d.aim);
    const height = (p) => (flat ? '' : ` · ${V.units.format(p[2])}`);
    words(c, name + height(view.shot.eye), d.eye[0] - 10, d.eye[1] + 22);
    if (!flat) words(c, `Target${height(view.shot.aim)}`, d.aim[0] - 10, d.aim[1] - 15);
  }
  function over(c, sheet, how) {
    const list = on(sheet);
    if (!list.length) return;
    const { box, win } = how, k = box.w / win.w, screen = (p) => [box.x + (p[0] - win.u0) * k, box.y + (p[1] - win.v0) * k];
    c.save();
    c.globalAlpha = 1; c.font = '600 12px system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    for (const view of list) one(c, sheet, view, screen);
    c.restore();
  }

  // ---------- dragged ---------------------------------------------------------------------------------------------
  const write = (id, name, shot, join) => app.doc.change(name, (tx) => tx.patch('sheets', id, { shot: C.kept(shot) }), { join });
  function moved(sheet, shot, end, du, dv) {
    const d = mapping(sheet).by(du, dv), p = shot[end].map((n, i) => n + d[i]);
    if (isGround(sheet)) p[2] = Math.round(p[2]);          // heights in whole inches
    return Object.assign({}, shot, { [end]: p });
  }
  function holding(view, end) {
    const join = `camera:${V.uid('d')}`, was = view.shot, name = end === 'eye' ? 'Move the camera' : 'Move the camera target';
    let dragged = false;
    const to = (g) => {
      if (!g.moved || !app.doc.sheet(view.id)) return;
      dragged = true;
      write(view.id, name, moved(g.sheet, was, end, g.raw[0] - g.first[0], g.raw[1] - g.first[1]), join);
    };
    return {
      move: to, up: to,
      tap() { app.session.set({ sheet: view.id, items: [] }); },
      cancel() { if (dragged && app.doc.sheet(view.id)) write(view.id, name, was, join); },
    };
  }
  function grab(a, p, what) {
    const sheet = what.sheet;
    if (!sheet || what.part !== 'body' || sheet.locked) return null;
    const screen = (q) => a.board.toScreen(sheet, q[0], q[1]);
    let best = null;
    for (const view of on(sheet)) {
      const d = dots(sheet, view, screen);
      for (const end of ['aim', 'eye']) {
        const far = Math.hypot(d[end][0] - p[0], d[end][1] - p[1]);
        if (far <= REACH && (!best || far < best.far)) best = { view, end, far };
      }
    }
    return best ? { sheet, tool: holding(best.view, best.end) } : null;
  }

  // ---------- made ------------------------------------------------------------------------------------------------
  function nextName() {
    const used = app.doc.sheets().map((s) => Number((/^Camera (\d+)$/.exec(s.name || '') || [])[1]) || 0);
    return `Camera ${Math.max(0, ...used) + 1}`;
  }
  // In the middle of what the plan shows, looking up the page. It is dragged from there.
  function add(a) {
    const plan = a.sheet(), all = a.doc.sheets(), win = plan.window, u = win.u0 + win.w / 2, v = win.v0 + win.h / 2, name = nextName();
    const shot = C.make([u, -(v + win.h * 0.25)], [u, -(v - win.h * 0.2)], { from: plan.id });
    const spot = S.freeSpot(a.doc.shown(), { x: plan.x + S.room(plan).w + 40, y: plan.y });
    const view = S.make(Object.assign({ id: V.uid('s'), kind: 'view', name, shot, version: plan.version, z: S.topZ(all) + 1 }, spot));
    a.doc.change('Add a camera', (tx) => tx.put('sheets', view));
    a.session.set({ sheet: plan.id, items: [], tool: 'move' });
    a.board.fit([plan, view], { ease: true });
    a.toast(`${name} is on the plan. Drag the camera and its target dot. Its view is beside the plan.`);
  }
  V.command({
    id: 'camera.add', name: 'Add camera', short: 'Camera', icon: 'camera-add', group: 'model', on: ['sheet'], phone: true, rank: 55,
    help: 'Stands a camera on this plan and makes a 3-D view that looks through it. Drag the camera and its target to aim.',
    when: (a) => isPlan(a.sheet()), run: add,
  });

  // ---------- the lens and the heights of the view in use ---------------------------------------------------------
  const shotView = (a) => { const s = a.sheet(); return s && s.kind === 'view' && s.shot ? s : null; };
  function set(a, name, key, fields) {
    const s = shotView(a);
    if (s) write(s.id, name, Object.assign({}, s.shot, fields(s.shot)), `${key}:${s.id}`);
  }
  const degrees = (mm) => `${mm} mm · ${Math.round(C.fov(mm))}°`;
  const height = (a, end, id, name, label) => [{ kind: 'length', id, name, value: shotView(a).shot[end][2],
    set: (z) => set(a, label, id, (shot) => ({ [end]: [shot[end][0], shot[end][1], z] })) }];
  const option = (id, name, short, icon, rank, help, options) => V.command({ id: `camera.${id}`, name, short, icon, rank, help, options,
    group: 'model', on: ['view'], phone: true, when: (a) => !!shotView(a) && !shotView(a).locked });
  option('lens', 'Lens', 'Lens', 'camera-lens', 8, 'A short lens sees wide, for a room. A long one sees narrow and flattens. It is measured as on a 35 mm camera.',
    (a) => [{ kind: 'slider', id: 'cameralens', name: 'Lens', min: C.LENS.least, max: C.LENS.most, step: 1, marks: [24, 35, 50],
      value: Math.round(shotView(a).shot.lens), show: degrees, set: (lens) => set(a, 'Change the lens', 'lens', () => ({ lens })) }]);
  option('eye', 'Eye height', 'Eye', 'camera-eye', 9, 'How high above the ground the camera stands. Upright lines stay upright at any height.',
    (a) => height(a, 'eye', 'cameraeye', 'Eye height', 'Change the eye height'));
  option('target', 'Target height', 'Target', 'camera-target', 10, 'How high the camera looks. Above the eye slides the picture up, without tipping the camera.',
    (a) => height(a, 'aim', 'cameraaim', 'Target height', 'Change the target height'));

  V.feature({ id: 'camera', start(a) { app = a; }, paint: { over }, grab });
})(window);
