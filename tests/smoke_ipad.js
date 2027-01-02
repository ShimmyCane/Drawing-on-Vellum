// An iPad as Playwright makes one (touch, a tablet's page, an iPad's name), as near as a test can come without one: the
// Pencil draws; a palm on the glass while it draws, or before it lands, does nothing; two fingers slide the table; the
// page itself never scrolls or zooms; and once a Pencil has drawn, a finger slides the table after a reload too.
// The pointers are made on the page (new PointerEvent), so a test can say how wide a touch is. How wide Safari says a
// real palm is, and the rest only a real iPad can answer: ideas/explorations/ipad-field-test.md.
// Run: node tests/smoke_ipad.js [folder]
const { run } = require('./page.js'), assert = require('assert'), { devices } = require('playwright'), { sheet } = require('./smoke_tools.js');
const IPAD = devices['iPad Pro 11'] || { viewport: { width: 834, height: 1194 }, deviceScaleFactor: 2 };
const context = Object.assign({ isMobile: true }, IPAD.userAgent ? { userAgent: IPAD.userAgent } : null);

const count = (d, id) => d.app((s) => window.vellum.doc.items(s).length, id);
// Waits until the sheet has k items; what: what was waited for, said if it never comes.
const has = (d, id, k, what) => d.page.waitForFunction(([s, q]) => window.vellum.doc.items(s).length === q, [id, k], { timeout: 5000 })
  .catch(async () => { throw new Error(`waited for: ${what} (${k} items, there are ${await count(d, id)})`); });
const camera = (d) => d.app(() => Object.assign({}, window.vellum.board.camera()));
const still = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 0.01 && Math.abs(a.zoom - b.zoom) < 1e-6;
const fit = (d, id) => d.app((s) => { const a = window.vellum; a.board.fit([a.doc.sheet(s)]); }, id);
// Sends pointer events to the board's canvas, one after another: [[type, id, kind, [x, y] on the page, more]].
// more: width, height, pressure... A touch is 20 px wide unless said, a Pencil 1.
const send = (d, list) => d.app((all) => {
  const canvas = window.vellum.board.el.querySelector(':scope > canvas');
  for (const [type, id, kind, [x, y], more] of all) {
    const up = type === 'pointerup', wide = kind === 'touch' ? 20 : 1;
    canvas.dispatchEvent(new PointerEvent(type, Object.assign({
      pointerId: id, pointerType: kind, isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true,
      button: type === 'pointermove' ? -1 : 0, buttons: up ? 0 : 1, pressure: up ? 0 : 0.5, width: wide, height: wide,
    }, more)));
  }
}, list);
// down at the first point, a move to each of the rest, up at the last.
const stroke = (id, kind, pts, more) => [['pointerdown', id, kind, pts[0], more]]
  .concat(pts.slice(1).map((p) => ['pointermove', id, kind, p, more]), [['pointerup', id, kind, pts[pts.length - 1], more]]);
const along = (a, b, n = 6) => Array.from({ length: n + 1 }, (x, i) => a.map((q, k) => q + ((b[k] - q) * i) / n));
// The page as a whole: not scrolled and not zoomed.
async function level(d, what) {
  const p = await d.app(() => ({ x: scrollX, y: scrollY, top: document.scrollingElement.scrollTop, scale: window.visualViewport ? visualViewport.scale : 1 }));
  assert.ok(!p.x && !p.y && !p.top && Math.abs(p.scale - 1) < 1e-3, `${what}: ${JSON.stringify(p)}`);
}

run('ipad', async ({ open, shot }) => {
  const d = await open({ size: IPAD.viewport, scale: IPAD.deviceScaleFactor, context });
  let id = await sheet(d, 'pencil'), n = await count(d, id), c;
  await level(d, 'the page opens at its own size');
  assert.strictEqual(await d.app(() => window.vellum.ui.phone()), false, 'an iPad has the whole page, not the phone view');

  // ---------- what the page asks of Safari
  const css = await d.app(() => {
    const look = (el) => getComputedStyle(el), button = document.querySelector('#tools button');
    return { board: look(window.vellum.board.el).touchAction, page: look(document.documentElement).touchAction,
      button: button && look(button).userSelect, meta: document.querySelector('meta[name="viewport"]').content };
  });
  assert.strictEqual(css.board, 'none', 'the table takes every touch itself: no scrolling, no zoom, no magnifier');
  assert.strictEqual(css.page, 'manipulation', 'two quick taps on a button never zoom the page');
  assert.strictEqual(css.button, 'none', 'a held button picks no words');
  assert.ok(/user-scalable=no/.test(css.meta) && /viewport-fit=cover/.test(css.meta), css.meta);

  // ---------- the Pencil draws, with its pressure
  const [a0, a1, a2] = await d.at(id, [[6, 6], [12, 8], [18, 7]]);
  await send(d, stroke(1, 'pen', [a0, ...along(a0, a1).slice(1), ...along(a1, a2).slice(1)], { pressure: 0.7 }));
  await has(d, id, ++n, 'a Pencil line');
  const drawn = await d.app((s) => window.vellum.doc.items(s).slice(-1)[0], id);
  assert.strictEqual(drawn.kind, 'ink');
  assert.ok(drawn.pts.every((q) => q[2] > 0.3), `pressed: ${JSON.stringify(drawn.pts)}`);

  // ---------- a palm while the Pencil draws, wide or narrow, moves nothing and draws nothing
  await d.page.waitForTimeout(400);
  c = await camera(d);
  const [b0, b1] = await d.at(id, [[6, 12], [18, 13]]), [palm, palm2] = await d.at(id, [[28, 20], [32, 24]]);
  await send(d, [['pointerdown', 2, 'pen', b0],
    ['pointerdown', 21, 'touch', palm, { width: 60, height: 60 }], ['pointerdown', 22, 'touch', palm2, { width: 10, height: 10 }],
    ...along(b0, b1).slice(1).map((p) => ['pointermove', 2, 'pen', p]),
    ...along(palm, palm2).slice(1).map((p) => ['pointermove', 21, 'touch', p, { width: 60, height: 60 }]),
    ['pointerup', 21, 'touch', palm2], ['pointerup', 22, 'touch', palm2], ['pointerup', 2, 'pen', b1]]);
  await has(d, id, ++n, 'one line, from the Pencil only');
  await d.page.waitForTimeout(100);
  assert.strictEqual(await count(d, id), n, 'and none from the palm');
  assert.ok(still(await camera(d), c), 'the palm did not slide or zoom the table');

  // ---------- a palm that came down first is put aside when the Pencil lands, and its lift is no tap
  await d.page.waitForTimeout(400);
  const picked = await d.app(() => window.vellum.session.get().sheet);
  const [e0, e1] = await d.at(id, [[6, 18], [18, 19]]);
  await send(d, [['pointerdown', 31, 'touch', palm, { width: 40, height: 40 }], ...stroke(3, 'pen', along(e0, e1)),
    ['pointermove', 31, 'touch', palm2, { width: 40, height: 40 }], ['pointerup', 31, 'touch', palm2]]);
  await has(d, id, ++n, 'the Pencil drew');
  assert.ok(still(await camera(d), c), 'the palm moved nothing');
  assert.strictEqual(await d.app(() => window.vellum.session.get().sheet), picked, 'the same sheet is in use');
  await shot(d, 'pencil');

  // ---------- two fingers slide the table, and draw nothing
  await d.page.waitForTimeout(400);
  c = await camera(d);
  const [f0, f1] = await d.at(id, [[14, 14], [24, 14]]), to = (p) => [p[0] + 40, p[1] + 30];
  const a = along(f0, to(f0), 4), b = along(f1, to(f1), 4);
  await send(d, [['pointerdown', 41, 'touch', f0], ['pointerdown', 42, 'touch', f1],
    ...a.slice(1).flatMap((p, i) => [['pointermove', 41, 'touch', p], ['pointermove', 42, 'touch', b[i + 1]]]),
    ['pointerup', 41, 'touch', a[4]], ['pointerup', 42, 'touch', b[4]]]);
  const slid = await camera(d);
  assert.ok(!still(slid, c) && Math.abs(slid.zoom - c.zoom) / c.zoom < 0.01, `two fingers slid the table: ${JSON.stringify([c, slid])}`);
  assert.strictEqual(await count(d, id), n, 'two fingers draw nothing');

  // ---------- one finger, once the Pencil has drawn, slides the table too
  await fit(d, id);
  await d.page.waitForTimeout(150);
  c = await camera(d);
  await send(d, stroke(51, 'touch', along(f0, to(f0))));
  assert.ok(!still(await camera(d), c), 'a finger slid the table');
  assert.strictEqual(await count(d, id), n, 'and drew nothing');

  // ---------- real touches on the bars and the table: the page itself stays put
  const cdp = await d.context.newCDPSession(d.page), at = (sel) => d.app((q) => { const r = document.querySelector(q).getBoundingClientRect();
    return [r.left + r.width / 2, r.top + Math.min(r.height / 2, 120)]; }, sel);
  for (const where of ['#tools', '#strip', '#board']) {
    const p = await at(where), pts = (q) => [{ x: q[0], y: q[1], id: 0, radiusX: 10, radiusY: 10, force: 0.5 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(p) });
    for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts([p[0], p[1] + i * 25]) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await level(d, `a finger dragged on ${where} does not scroll or zoom the page`);
  }
  // A pinch on the top bar, as the browser itself would make one. Not every browser build can; then it is left out.
  const top = await at('#top');
  const pinched = await cdp.send('Input.synthesizePinchGesture', { x: top[0], y: top[1], scaleFactor: 2, gestureSourceType: 'touch' }).then(() => true, () => false);
  if (pinched) await level(d, 'a pinch on the top bar does not zoom the page');
  else console.error('smoke_ipad: this browser cannot make a pinch gesture; that step was left out');
  assert.ok(await d.app(() => document.documentElement.scrollWidth <= innerWidth), 'nothing wider than the page');

  // ---------- after a reload a finger still slides: the device remembers the Pencil
  await d.page.waitForTimeout(1500); // saved on the device
  assert.strictEqual(await d.app(() => JSON.parse(localStorage.getItem('vl2.prefs') || '{}').pencil), true, 'kept with the preferences');
  await d.page.reload();
  await d.ready();
  assert.strictEqual(await d.app(() => window.vellum.ui.pref('finger', null)), false, 'a finger does not draw, as Settings shows');
  id = await sheet(d, 'pencil');
  n = await count(d, id);
  c = await camera(d);
  await send(d, stroke(61, 'touch', along(f0, to(f0))));
  assert.ok(!still(await camera(d), c), 'a finger slid the table');
  assert.strictEqual(await count(d, id), n, 'and drew nothing');
  await shot(d, 'reloaded');
  await d.done();
});
