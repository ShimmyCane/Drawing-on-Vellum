// The Pencil, fingers and the mouse on the real page: pressure, a finger that slides, two fingers, fast lines, a line
// cancelled or taken off the board, tap twice, a tap on the bare table, and a phone. Run: node tests/smoke_input.js [folder]
const { run } = require('./page.js'), assert = require('assert'), { sheet, items, tool } = require('./smoke_tools.js');

// Waits until fn(arg) is true on the page; what: what was waited for, said if it never comes.
const until = (d, fn, arg, what) => d.page.waitForFunction(fn, arg, { timeout: 5000 }).catch(() => { throw new Error(`waited for: ${what}`); });
const count = (d, id) => d.app((s) => window.vellum.doc.items(s).length, id);
const camera = (d) => d.app(() => Object.assign({}, window.vellum.board.camera()));
const moved = (d, c, what) => until(d, (was) => { const n = window.vellum.board.camera(); return Math.abs(n.x - was.x) + Math.abs(n.y - was.y) > 1; }, c, what);
const lines = (d, id, n, what) => until(d, ([s, k]) => window.vellum.doc.items(s).length === k, [id, n], `${what} (${n} items)`);
const cdp = async (d) => d.cdp || (d.cdp = await d.context.newCDPSession(d.page));
// The board's rectangle and its middle, on the page.
const board = (d) => d.app(() => { const r = window.vellum.board.el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, mid: [r.left + r.width / 2, r.top + r.height / 2] }; });
// A Pencil through page points; force: the pressure at each point (or one for all). Moves are sent one by one.
async function pen(d, list, force = 0.5, steps = 4) {
  const c = await cdp(d), f = (i) => (Array.isArray(force) ? force[i] : force);
  const send = (type, p, k) => c.send('Input.dispatchMouseEvent', { type, x: p[0], y: p[1], button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1, pointerType: 'pen', force: k });
  await send('mousePressed', list[0], f(0));
  for (let i = 1; i < list.length; i++) for (let k = 1; k <= steps; k++) await send('mouseMoved', list[i].map((n, j) => list[i - 1][j] + ((n - list[i - 1][j]) * k) / steps), f(i - 1) + ((f(i) - f(i - 1)) * k) / steps);
  await send('mouseReleased', list[list.length - 1], f(list.length - 1));
}
// Fingers: steps are lists of [x, y] for each finger, from down to up. end: 'touchEnd' or 'touchCancel'.
async function fingers(d, steps, end = 'touchEnd') {
  const c = await cdp(d), pts = (l) => l.map(([x, y], id) => ({ x, y, id, radiusX: 5, radiusY: 5, force: 0.5 }));
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(steps[0].slice(0, 1)) });
  if (steps[0].length > 1) await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(steps[0]) });
  for (const s of steps.slice(1)) await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(s) });
  await c.send('Input.dispatchTouchEvent', { type: end, touchPoints: [] });
}
// One finger from a to b in six steps.
const drag = (d, a, b, end) => fingers(d, [[a]].concat([1, 2, 3, 4, 5, 6].map((i) => [a.map((n, k) => n + ((b[k] - n) * i) / 6)])), end);
// Looks far away from every sheet, so the middle of the board is bare table. Gives that middle.
async function bare(d) {
  await d.app(() => window.vellum.board.look({ x: -20000, y: -20000, zoom: 1 }));
  const { mid, left, top } = await board(d);
  assert.strictEqual(await d.app((p) => window.vellum.board.hit(p), [mid[0] - left, mid[1] - top]), null, 'the middle of the board is bare');
  return mid;
}
const fit = (d, id) => d.app((s) => { const a = window.vellum; a.board.fit([a.doc.sheet(s)]); }, id);

run('input', async ({ open, shot }) => {
  const d = await open({ size: 'ipad' }), id = await sheet(d, 'pencil');
  await d.app(() => window.vellum.ui.keep('finger', false));
  await d.page.waitForTimeout(100);
  let n = await count(d, id), c;

  // ---------- a finger, before any Pencil
  c = await camera(d);
  const [f0, f1] = await d.at(id, [[20, 14], [26, 18]]);
  await drag(d, f0, f1);
  await moved(d, c, 'a finger slides the table');
  assert.strictEqual(await count(d, id), n, 'and draws nothing');
  await fit(d, id);
  await d.app(() => window.vellum.ui.keep('finger', true));
  const [g0, g1] = await d.at(id, [[6, 6], [12, 8]]);
  await drag(d, g0, g1);
  await lines(d, id, ++n, 'with the setting on, a finger draws');
  // a finger line cancelled half way (the system took the touch) leaves nothing
  const [h0, h1] = await d.at(id, [[6, 10], [12, 12]]);
  await drag(d, h0, h1, 'touchCancel');
  await until(d, () => !window.vellum.board.drawing() && !window.vellum.board.el.classList.contains('drawing'), null, 'the cancelled line is given up');
  await d.page.waitForTimeout(100);
  assert.strictEqual(await count(d, id), n, 'no half line is kept');

  // ---------- the Pencil on the bare table: said once, nothing drawn
  const mid = await bare(d);
  await pen(d, [mid, [mid[0] + 40, mid[1] + 20], [mid[0] + 80, mid[1] + 30]]);
  await until(d, () => [...document.querySelectorAll('.toast')].some((t) => !t.hidden && /no sheet here to draw on/i.test(t.textContent)), null, 'the words: no sheet here to draw on');
  assert.strictEqual(await count(d, id), n);
  await fit(d, id);
  await d.page.waitForTimeout(100);

  // ---------- the Pencil draws with its pressure; a mouse line has none
  const p1 = await d.at(id, [[4, 20], [10, 21], [16, 20], [22, 21]]);
  await pen(d, p1, [0.15, 0.4, 0.7, 0.95]);
  await lines(d, id, ++n, 'a Pencil line');
  const drawn = (await items(d, id)).slice(-1)[0];
  assert.strictEqual(drawn.kind, 'ink');
  assert.ok(drawn.pts.every((q) => q.length === 3 && q[2] > 0 && q[2] <= 1), `each point has a pressure: ${JSON.stringify(drawn.pts)}`);
  const press = drawn.pts.map((q) => q[2]);
  assert.ok(Math.max(...press) - Math.min(...press) > 0.15, `harder makes darker: ${press}`);
  assert.ok(press[press.length - 1] > press[0], `the end was pressed harder than the start: ${press}`);
  await tool(d, 'fine'); await d.draw(id, [[4, 24], [12, 24.5], [20, 24]]); await tool(d, 'pencil');
  await lines(d, id, ++n, 'a mouse line');
  assert.ok((await items(d, id)).slice(-1)[0].pts.every((q) => q[2] === 0.5), 'a mouse presses at one half');
  await shot(d, 'pressure');

  // ---------- once the Pencil is seen, a finger slides even with the setting on
  await d.page.waitForTimeout(400); // past the time a palm is left out after the Pencil
  c = await camera(d);
  await drag(d, f0, f1);
  await moved(d, c, 'a finger slides once the Pencil has been seen');
  await d.page.waitForTimeout(100);
  assert.strictEqual(await count(d, id), n, 'and draws nothing');
  await fit(d, id);

  // ---------- a fast line: every move between two frames is kept
  const t = await d.app(() => { const p = VL.commands.tool('pencil'), up = p.up; window.__up = up; window.__points = 0; p.up = (g) => { window.__points = g.points.length; return up(g); }; return true; });
  assert.ok(t);
  const [a0, a1] = await d.at(id, [[3, 3], [33, 9]]), N = 60, cp = await cdp(d);
  const at = (i) => [a0[0] + ((a1[0] - a0[0]) * i) / N, a0[1] + ((a1[1] - a0[1]) * i) / N + Math.sin(i / 4) * 10];
  await cp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: a0[0], y: a0[1], button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.5 });
  await Promise.all(Array.from({ length: N }, (x, i) => cp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at(i + 1)[0], y: at(i + 1)[1], button: 'left', buttons: 1, pointerType: 'pen', force: 0.5 })));
  await cp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: a1[0], y: a1[1], button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0.5 });
  await lines(d, id, ++n, 'the fast line');
  const kept = await d.app(() => window.__points);
  assert.ok(kept >= N + 1, `every move is a point: ${kept} of ${N + 1}`);
  const fast = (await items(d, id)).slice(-1)[0].pts;
  assert.ok(Math.abs(fast[0][0] - 3) < 0.2 && Math.abs(fast[fast.length - 1][0] - 33) < 0.2, `it begins and ends where the Pencil did: ${fast[0]} ${fast[fast.length - 1]}`);
  await d.app(() => { VL.commands.tool('pencil').up = window.__up; });

  // ---------- a pointercancel in the middle of a Pencil line
  await d.app(() => window.vellum.board.el.addEventListener('pointerdown', (e) => { window.__pen = e.pointerId; }));
  const [b0, b1, b2] = await d.at(id, [[4, 14], [10, 15], [16, 14]]);
  await cp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: b0[0], y: b0[1], button: 'left', buttons: 1, clickCount: 1, pointerType: 'pen', force: 0.5 });
  for (const p of [b1, b2]) await cp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p[0], y: p[1], button: 'left', buttons: 1, pointerType: 'pen', force: 0.5 });
  await until(d, () => window.vellum.board.drawing(), null, 'the Pencil line is being drawn');
  await d.app(() => window.vellum.board.el.dispatchEvent(new PointerEvent('pointercancel', { pointerId: window.__pen, pointerType: 'pen', bubbles: true })));
  await until(d, () => !window.vellum.board.drawing() && !window.vellum.board.el.classList.contains('drawing'), null, 'the cancelled Pencil line is given up');
  await cp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: b2[0], y: b2[1], button: 'left', buttons: 0, clickCount: 1, pointerType: 'pen', force: 0.5 });
  await d.page.waitForTimeout(150);
  assert.strictEqual(await count(d, id), n, 'no half line is kept');
  await pen(d, await d.at(id, [[4, 16], [16, 16]]));
  await lines(d, id, ++n, 'the next line draws');

  // ---------- a line taken off the board's edge ends where it is let go
  const r = await board(d), [e0] = await d.at(id, [[30, 12]]);
  await pen(d, [e0, [r.right - 10, e0[1] + 4], [r.right + 30, e0[1] + 8]]);
  await lines(d, id, ++n, 'the line that left the board');
  await until(d, () => !window.vellum.board.drawing() && !window.vellum.board.el.classList.contains('drawing'), null, 'nothing is left drawing');
  const off = (await items(d, id)).slice(-1)[0].pts;
  assert.ok(Math.abs(off[0][0] - 30) < 0.2, `it begins where the Pencil came down: ${off[0]}`);
  assert.ok(off[off.length - 1][0] > off[0][0] + 1, 'and goes on toward the edge');
  assert.strictEqual(await d.app(() => window.vellum.session.get().panel || null), null, 'nothing beyond the edge was pressed');

  // ---------- two fingers pinch and pan: what is under their middle stays under it
  await fit(d, id);
  await d.app(() => window.vellum.board.zoomBy(0.8));
  await d.page.waitForTimeout(100);
  c = await camera(d);
  const m = (await d.at(id, [[20, 14]]))[0], table = (p) => d.app((q) => { const a = window.vellum, b = a.board.el.getBoundingClientRect(); return VL.camera.toTable(a.board.camera(), q[0] - b.left, q[1] - b.top); }, p);
  const under = await table(m), steps = [];
  for (let i = 0; i <= 6; i++) { const s = 50 + (50 * i) / 6, o = [(30 * i) / 6, (20 * i) / 6]; steps.push([[m[0] - s + o[0], m[1] + o[1]], [m[0] + s + o[0], m[1] + o[1]]]); }
  await fingers(d, steps);
  await until(d, (was) => Math.abs(window.vellum.board.camera().zoom / was.zoom - 2) < 0.02, c, 'two fingers twice as far apart zoom in twice');
  const now = await table([m[0] + 30, m[1] + 20]);
  assert.ok(Math.abs(now[0] - under[0]) < 2 && Math.abs(now[1] - under[1]) < 2, `the place under their middle went with them: ${under} and ${now}`);
  assert.strictEqual(await count(d, id), n, 'two fingers draw nothing');
  await shot(d, 'pinched');

  // ---------- tap twice on a sheet comes close
  await fit(d, id);
  await d.app(() => window.vellum.board.zoomBy(0.5));
  await d.app(() => window.vellum.session.set({ tool: null }));
  await d.page.waitForTimeout(150);
  const w0 = await d.app((s) => { const a = window.vellum; return a.board.frame(a.doc.sheet(s)).w; }, id), [tw] = await d.at(id, [[20, 14]]);
  await d.page.touchscreen.tap(...tw); await d.page.touchscreen.tap(...tw);
  await until(d, ([s, w]) => { const a = window.vellum; return !a.board.busy() && a.board.frame(a.doc.sheet(s)).w > w * 1.2; }, [id, w0], 'a tap twice comes close');
  assert.strictEqual(await d.app(() => window.vellum.session.get().sheet), id, 'on the sheet tapped');
  assert.strictEqual(await count(d, id), n);

  // ---------- a tap on the bare table lets go of what was picked
  await d.app((s) => { const a = window.vellum, it = a.doc.items(s)[0]; a.session.set({ sheet: s, items: [it.id] }); }, id);
  await until(d, () => window.vellum.session.get().items.length === 1, null, 'a line is picked');
  const there = await bare(d);
  await d.page.touchscreen.tap(...there);
  await until(d, () => window.vellum.session.get().items.length === 0, null, 'a tap on the bare table picks nothing');
  assert.strictEqual(await count(d, id), n);
  await d.done();

  // ---------- a phone has no drawing tools: the Pencil slides the table and draws nothing
  const p = await open({ size: 'phone' }), q = await sheet(p, 'pencil'), k = await count(p, q);
  const c2 = await camera(p), [s0, s1] = await p.at(q, [[16, 12], [24, 16]]);
  await pen(p, [s0, s1]);
  await moved(p, c2, 'on a phone the Pencil slides the table');
  await p.page.waitForTimeout(100);
  assert.strictEqual(await count(p, q), k, 'and draws nothing');
  assert.ok(await p.app(() => !window.vellum.board.drawing() && document.documentElement.scrollWidth <= innerWidth), 'nothing wider than the page');
  await shot(p, 'phone');
  await p.done();
});
