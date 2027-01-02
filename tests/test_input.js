// Fingers, Pencil and mouse made into gestures: js/board/pointers.js with taps.js, hover.js, gesture.js and wheel.js,
// loaded on a made-up page with a made-up board, and pointer events sent to it by hand. Run: node tests/test_input.js
const { test } = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const FILES = ['state/commands', 'core/sheets', 'board/camera', 'board/gesture', 'board/taps', 'board/hover', 'board/wheel', 'board/pointers'];
// What the page gives is made in another realm: compare it as plain data.
const plain = (x) => (x === undefined ? x : JSON.parse(JSON.stringify(x))), same = (a, b, m) => assert.deepStrictEqual(plain(a), plain(b), m);
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);

// The board: one drawing sheet 'a' whose body is x 100..500, y 100..400 with its bar above it (y 80..100), and a
// second sheet 'b' at x 600..900. A place on a sheet is [x / 10, y / 10] inches; the camera starts at { 0, 0, 1 }.
function bench(o = {}) {
  const page = {}, said = [], heard = new Map(), onPage = new Map();
  let clock = 1000, state = Object.assign({ tool: null, sheet: null, mode: null, full: null }, o.session);
  const on = (map) => (name, fn) => map.set(name, (map.get(name) || []).concat(fn));
  const fire = (map, name, e) => (map.get(name) || []).forEach((fn) => fn(e));
  const el = {
    tagName: 'DIV', style: {}, title: '', captured: [], classes: new Set(),
    classList: { add: (c) => el.classes.add(c), remove: (c) => el.classes.delete(c) },
    addEventListener: on(heard), getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 800 }),
    setPointerCapture: (id) => el.captured.push(id),
  };
  Object.assign(page, {
    console, setTimeout: () => 0, clearTimeout: () => 0, addEventListener: on(onPage),
    performance: { now: () => clock }, document: { activeElement: null, body: {}, addEventListener() {} },
  });
  page.window = page;
  vm.createContext(page);
  for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8'), page, { filename: f });
  const V = page.VL;
  const sheets = {
    a: V.sheets.make({ id: 'a', kind: 'detail', x: 100, y: 100, w: 400, h: 300 }),
    b: V.sheets.make({ id: 'b', kind: 'detail', x: 600, y: 100, w: 300, h: 300 }),
  };
  let camera = { x: 0, y: 0, zoom: 1 };
  const app = {
    session: { get: () => state, heard: new Map(), on: (n, fn) => on(app.session.heard)(n, fn), set(more) { const was = state; state = Object.assign({}, state, more); fire(app.session.heard, 'change', { now: state, was }); } },
    doc: { on: on(new Map()), sheet: (id) => sheets[id] || null },
    board: { camera: () => camera, toSheet: (s, x, y) => [x / 10, y / 10], px: () => 0.1, look: (c) => { camera = c; said.push(['look']); }, zoomBy: (k, p) => { camera = Object.assign({}, camera, { zoom: camera.zoom * k }); said.push(['zoomBy', k, p]); } },
    usage: { touch: () => {}, clicked: () => {} },
    toast: (t) => said.push(['toast', t]),
    run: (id) => said.push(['run', id]),
  };
  const inside = (p, s) => p[0] >= s.x && p[0] <= s.x + s.w && p[1] >= s.y - 20 && p[1] <= s.y + s.h;
  const hands = Object.assign({
    hit: (p) => { const s = Object.values(sheets).find((q) => inside(p, q)); return s ? { sheet: s, part: p[1] < s.y ? 'bar' : 'body' } : null; },
    corner: () => null, phone: () => !!o.phone, fingerDraws: () => !!o.finger, touch() {}, live: () => false, canWindow: () => false,
    moving() {}, settle: () => said.push(['settle']), limits: () => null,
    choose: (s) => said.push(['choose', s && s.id]), close: (s, part, at) => said.push(['close', s.id, part, at]), fold: (s) => said.push(['fold', s.id]),
    carry: { move: (s, dx, dy) => said.push(['carry', s.id, dx, dy]), stretch() {}, end: () => said.push(['carried']) },
    window: { begin() {}, end() {}, one() {}, two() {}, wheel() {} }, orbit: { one() {}, two() {}, end() {}, zoom() {}, later() {} },
  }, o.hands);
  const pointers = V.createPointers(app, el, hands);
  // A made-up pointer event. at: [x, y]. Anything else in more goes on the event (pressure, width, buttons...).
  let stamp = 0;
  const event = (type, id, kind, at, more = {}) => Object.assign({
    type, pointerId: id, pointerType: kind, clientX: at[0], clientY: at[1], button: 0, buttons: type === 'pointerup' ? 0 : 1,
    pressure: kind === 'mouse' ? (type === 'pointerup' ? 0 : 0.5) : 0.5, width: 1, height: 1, target: el, timeStamp: (stamp += 8),
    shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, preventDefault() {},
  }, more);
  const send = (type, id, kind, at, more) => { const e = event(type, id, kind, at, more); fire(heard, type, e); return e; };
  const b = {
    V, app, el, hands, pointers, said, sheets, page,
    camera: () => camera, later: (ms) => { clock += ms; }, tool: (id) => app.session.set({ tool: id }),
    down: (id, kind, at, more) => send('pointerdown', id, kind, at, more),
    move: (id, kind, at, more) => send('pointermove', id, kind, at, more),
    up: (id, kind, at, more) => send('pointerup', id, kind, at, more),
    cancel: (id, kind, at) => send('pointercancel', id, kind, at, { buttons: 0 }),
    lost: (id, kind, at) => send('lostpointercapture', id, kind, at, { buttons: 0 }),
    wheel: (at, more) => send('wheel', 0, 'mouse', at, Object.assign({ deltaX: 0, deltaY: 0, deltaMode: 0 }, more)),
    key: (type, key) => fire(onPage, type, { key, target: { tagName: 'BODY' }, preventDefault() {} }),
    // down, moves through the points, up. kind: 'pen', 'mouse' or 'touch'
    stroke(id, kind, points, more) { b.down(id, kind, points[0], more); for (const p of points.slice(1)) b.move(id, kind, p, more); return b.up(id, kind, points[points.length - 1], more); },
    tap: (id, kind, at) => { b.down(id, kind, at); return b.up(id, kind, at); },
    told: (what) => said.filter((q) => q[0] === what),
  };
  return b;
}
// A tool that writes down what the board hands it. more: anything else the tool has (on, tap, many...)
function recorder(V, id, more = {}) {
  const heard = [], copy = (g) => ({ p: g.p.slice(), raw: g.raw.slice(), first: g.first.slice(), points: g.points.map((q) => q.slice()), pen: g.pen, touch: g.touch, moved: g.moved, sheet: g.sheet && g.sheet.id, from: g.from.slice(), at: g.at.slice(), px: g.px });
  const one = (name) => (g) => heard.push([name, copy(g), g]);
  V.tool(Object.assign({ id, name: id, help: 'test', group: 'draw', down: one('down'), move: one('move'), up: one('up'), cancel: one('cancel') }, more));
  return Object.assign(heard, { names: () => heard.map((q) => q[0]), last: (name) => [...heard].reverse().find((q) => q[0] === name) });
}

// ---------- tap and tap twice ------------------------------------------------------------------------------------
test('a tap on a sheet chooses it; a second tap within 380 ms comes close', () => {
  const b = bench();
  b.tap(1, 'mouse', [200, 200]);
  same(b.told('choose'), [['choose', 'a']]);
  same(b.told('close'), []);
  b.later(300);
  b.tap(1, 'mouse', [210, 205]);
  same(b.told('close'), [['close', 'a', 'body', [210, 205]]]);
});
test('two taps further apart in time than 380 ms are two taps, not a tap twice', () => {
  const b = bench();
  b.tap(1, 'touch', [200, 200]);
  b.later(400);
  b.tap(2, 'touch', [200, 200]);
  same(b.told('choose').length, 2);
  same(b.told('close'), []);
});
test('a quick tap on one sheet and then on another is not a tap twice', () => {
  const b = bench();
  b.tap(1, 'mouse', [200, 200]);
  b.later(100);
  b.tap(1, 'mouse', [700, 200]);
  same(b.told('choose'), [['choose', 'a'], ['choose', 'b']]);
  same(b.told('close'), []);
});
test('three quick taps come close once: the third starts again', () => {
  const b = bench();
  for (let i = 0; i < 3; i++) { b.tap(1, 'mouse', [200, 200]); b.later(100); }
  assert.strictEqual(b.told('close').length, 1);
  b.tap(1, 'mouse', [200, 200]);
  assert.strictEqual(b.told('close').length, 2, 'the fourth tap is the second of a new pair');
});
test('a tap may wander 6 px; further, it is a drag that slides the table and chooses nothing', () => {
  const b = bench();
  b.stroke(1, 'touch', [[200, 200], [204, 203], [205, 203]]);
  same(b.told('choose'), [['choose', 'a']], '5 px is still a tap');
  same(b.camera(), { x: 0, y: 0, zoom: 1 }, 'and moves nothing');
  b.later(1000);
  b.stroke(2, 'touch', [[200, 200], [230, 200], [250, 220]]);
  assert.strictEqual(b.told('choose').length, 1, 'a drag is no tap');
  // the slide starts from where the tap ended, 6 px along the way, so nothing jumps
  near(b.camera().x, -(50 - 6 * (30 / 30)), 1e-9);
  near(b.camera().y, -20, 1e-9);
});
test('a feature may take a tap twice; then nothing comes close', () => {
  const b = bench(), took = [];
  b.V.feature({ id: 't-twice', twice: (app, s, at) => (took.push([s.id, at]), true) });
  b.tap(1, 'pen', [200, 200]);
  b.later(50);
  b.tap(1, 'pen', [201, 200]);
  same(took, [['a', [201, 200]]]);
  same(b.told('close'), []);
});
test('a tap on a sheet bar chooses it, and on its fold arrow folds it', () => {
  const b = bench({ hands: { hit: (p) => (p[1] < 100 ? { sheet: { id: 'a', kind: 'detail' }, part: p[0] > 450 ? 'fold' : 'bar' } : null) } });
  b.tap(1, 'mouse', [480, 90]);
  same(b.told('fold'), [['fold', 'a']]);
  b.later(1000);
  b.tap(1, 'mouse', [200, 90]);
  same(b.told('choose'), [['choose', 'a']]);
  same(b.told('carried').length, 2, 'a press on a bar is a carry that did not move');
  same(b.told('carry'), [], 'and moved nothing');
});

// ---------- the bare table ---------------------------------------------------------------------------------------
test('a tap on the bare table chooses nothing', () => {
  const b = bench();
  b.tap(1, 'touch', [50, 600]);
  same(b.told('choose'), [['choose', null]]);
});
test('a tap on the bare table takes what a feature has lying there instead', () => {
  const b = bench(), took = [];
  b.V.feature({ id: 't-bare', bare: (app, p) => (p[0] < 80 ? () => took.push(p) : null) });
  b.tap(1, 'mouse', [50, 600]);
  same(took, [[50, 600]]);
  same(b.told('choose'), []);
  b.tap(1, 'mouse', [90, 600]);
  same(b.told('choose'), [['choose', null]], 'where it has nothing the tap chooses nothing');
});
test('a Pencil line begun on the bare table says once that there is no sheet, and draws nothing', () => {
  const b = bench({ session: { tool: 't-pen' } }), heard = recorder(b.V, 't-pen');
  b.stroke(1, 'pen', [[50, 600], [80, 620], [120, 640]]);
  b.stroke(1, 'pen', [[50, 600], [80, 620], [120, 640]]);
  same(heard.names(), []);
  assert.strictEqual(b.told('toast').length, 1, 'said once, not at every line');
  assert.match(b.told('toast')[0][1], /no sheet here/);
});

// ---------- who is offered the gesture first ---------------------------------------------------------------------
test('a feature that grabs takes the gesture before the tool in hand', () => {
  const b = bench({ session: { tool: 't-pen' } }), pen = recorder(b.V, 't-pen'), asked = [], got = [];
  b.V.feature({ id: 't-first', grab: (app, p, what) => (asked.push(['first', what]), null) });
  b.V.feature({ id: 't-grab', grab: (app, p, what) => (asked.push(['grab', what]), { sheet: b.sheets.a, tool: { down: (g) => got.push(['down', g.pen]), move: () => got.push(['move']), up: () => got.push(['up']) } }) });
  b.V.feature({ id: 't-late', grab: () => { asked.push(['late']); return null; } });
  b.stroke(1, 'pen', [[200, 200], [240, 240]]);
  same(asked.map((q) => q[0]), ['first', 'grab'], 'in the order they registered, and none after the one that took it');
  same(asked[0][1], { sheet: b.sheets.a, part: 'body', touch: false, pen: true, tool: 't-pen' });
  same(got, [['down', true], ['move'], ['up']]);
  same(pen.names(), [], 'the pencil never saw it');
});
test('a right button or the space bar is never grabbed: it slides the table', () => {
  const b = bench({ session: { tool: 't-pen' } }), pen = recorder(b.V, 't-pen'), asked = [];
  b.V.feature({ id: 't-grab', grab: () => { asked.push(1); return null; } });
  b.stroke(1, 'mouse', [[200, 200], [260, 200]], { button: 2, buttons: 2 });
  same(asked, []);
  near(b.camera().x, -54);
  b.key('keydown', ' ');
  b.stroke(1, 'mouse', [[200, 200], [200, 260]]);
  b.key('keyup', ' ');
  same(asked, []);
  same(pen.names(), [], 'nothing drawn with the space bar held');
  b.stroke(1, 'mouse', [[200, 200], [260, 200]]);
  same(asked, [1], 'once it is let go the features are asked again');
  same(pen.names(), ['down', 'move', 'up']);
});

// ---------- what a gesture carries -------------------------------------------------------------------------------
test('a gesture carries p, raw, first, points, pen and from, in the sheet\'s inches with the pressure', () => {
  const b = bench({ session: { tool: 't-pen' } }), heard = recorder(b.V, 't-pen');
  b.down(1, 'pen', [200, 150], { pressure: 0.8 });
  const [, d] = heard.last('down');
  same(d.p, [20, 15, 0.8]);
  same(d.raw, d.p);
  same(d.first, d.p);
  same(d.points, [[20, 15, 0.8]]);
  same(d.from, [200, 150]);
  assert.strictEqual(d.pen, true);
  assert.strictEqual(d.touch, false);
  assert.strictEqual(d.sheet, 'a');
  assert.strictEqual(d.px, 0.1);
  assert.strictEqual(b.app.session.get().sheet, 'a', 'the sheet drawn on is the one in use');
  assert.ok(b.el.classes.has('drawing'));
  b.move(1, 'pen', [230, 150], { pressure: 0.2 });
  const [, m] = heard.last('move');
  near(m.p[2], 0.8 * 0.45 + 0.2 * 0.55, 0.01); // the pressure is smoothed
  same(m.first, [20, 15, 0.8], 'first stays where it began');
  assert.strictEqual(m.points.length, 2);
  assert.strictEqual(m.moved, true);
  b.up(1, 'pen', [230, 150]);
  same(heard.names(), ['down', 'move', 'up']);
  assert.ok(!b.el.classes.has('drawing'));
  assert.strictEqual(b.pointers.drawing(), false);
});
test('a Pencil that reads no pressure at first draws light; a mouse always draws at one half', () => {
  const b = bench({ session: { tool: 't-pen' } }), heard = recorder(b.V, 't-pen');
  b.down(1, 'pen', [200, 150], { pressure: 0 });
  assert.strictEqual(heard.last('down')[1].p[2], 0.3);
  b.up(1, 'pen', [200, 150]);
  b.stroke(2, 'mouse', [[200, 150], [240, 160]], { pressure: 0.9 });
  assert.ok(heard.filter((q) => q[0] === 'move' && q[1].pen === false).every((q) => q[1].points.every((p) => p[2] === 0.5)));
});
test('every move between two frames is kept (coalesced events), and the tool is told once', () => {
  const b = bench({ session: { tool: 't-pen' } }), heard = recorder(b.V, 't-pen');
  b.down(1, 'pen', [200, 150]);
  const many = Array.from({ length: 40 }, (n, i) => ({ clientX: 201 + i, clientY: 150 + i / 2, pressure: 0.5, pointerType: 'pen', timeStamp: i }));
  b.move(1, 'pen', [240, 170], { getCoalescedEvents: () => many });
  assert.strictEqual(heard.filter((q) => q[0] === 'move').length, 1);
  const { points } = heard.last('move')[1];
  assert.strictEqual(points.length, 41, 'the first touch and every coalesced move');
  same(points[40].slice(0, 2), [24, 16.95]);
  b.up(1, 'pen', [240, 170]);
  assert.strictEqual(heard.last('up')[1].points.length, 41);
});
test('a pen tap on a sheet is a tap for the tool, not a line', () => {
  const b = bench({ session: { tool: 't-pen' } }), heard = recorder(b.V, 't-pen', { tap: (g) => heard.push(['tap', { points: g.points.length }]) });
  b.tap(1, 'pen', [200, 200]);
  same(heard.names(), ['down', 'tap']);
});
test('a tool that only taps is handed its point, and the sheet is chosen only if the tool lets it', () => {
  const b = bench({ session: { tool: 't-tap' } }), got = [];
  b.V.tool({ id: 't-tap', name: 'Tap', help: 'test', group: 'look', tap: (g) => { got.push(g.points.map((q) => q.slice(0, 2))); return got.length > 1 ? false : undefined; } });
  b.tap(1, 'touch', [300, 200]);
  same(got, [[[30, 20]]]);
  same(b.told('choose'), [], 'the tool took it');
  b.later(1000);
  b.tap(1, 'touch', [300, 200]);
  same(b.told('choose'), [['choose', 'a']], 'a tool that says false lets the sheet be chosen');
});
test('a tool on the table gets table places: p in table units, px one over the zoom', () => {
  const b = bench({ session: { tool: 't-table' } }), heard = recorder(b.V, 't-table', { on: 'table' });
  b.app.board.look({ x: 100, y: 50, zoom: 2 });
  b.stroke(1, 'mouse', [[50, 600], [90, 600]]);
  const [, d] = heard.last('down');
  assert.strictEqual(d.sheet, null);
  same(d.p, [125, 350, 0.5]);
  assert.strictEqual(d.px, 0.5);
});

// ---------- Pencil, fingers and palms ----------------------------------------------------------------------------
test('a finger drag slides the table and draws nothing, unless the setting lets a finger draw', () => {
  const b = bench({ session: { tool: 't-pen' } }), heard = recorder(b.V, 't-pen');
  b.stroke(1, 'touch', [[200, 200], [260, 230]]);
  same(heard.names(), []);
  near(b.camera().x, -(60 - 6 * 60 / Math.hypot(60, 30)), 1e-9);
  const c = bench({ session: { tool: 't-pen' }, finger: true }), drew = recorder(c.V, 't-pen');
  c.stroke(1, 'touch', [[200, 200], [260, 230]]);
  same(drew.names(), ['down', 'move', 'up']);
  assert.strictEqual(drew.last('down')[1].touch, true);
});
test('once a Pencil has been seen, a finger slides even where the setting lets a finger draw', () => {
  const b = bench({ session: { tool: 't-pen' }, finger: true }), heard = recorder(b.V, 't-pen');
  b.stroke(1, 'pen', [[200, 200], [240, 210]]);
  b.later(2000);
  b.stroke(2, 'touch', [[200, 300], [260, 330]]);
  same(heard.names(), ['down', 'move', 'up'], 'only the Pencil line');
  assert.ok(b.told('look').length > 0, 'the finger slid the table');
});
test('the first Pencil on the page is told to the board once, so the device remembers it (ui.pref finger)', () => {
  const saw = [], b = bench({ session: { tool: 't-pen' }, hands: { sawPencil: () => saw.push(1) } }), heard = recorder(b.V, 't-pen');
  b.stroke(3, 'touch', [[200, 300], [260, 330]]);
  assert.strictEqual(saw.length, 0, 'a finger is not a Pencil');
  b.stroke(1, 'pen', [[200, 200], [240, 210]]);
  b.stroke(4, 'pen', [[200, 220], [240, 230]]);
  assert.strictEqual(saw.length, 1, 'told once');
  same(heard.names(), ['down', 'move', 'up', 'down', 'move', 'up']);
});
test('a palm on the glass while the Pencil draws is left out, and so is a wide palm just after', () => {
  const b = bench({ session: { tool: 't-pen' } }), heard = recorder(b.V, 't-pen');
  b.down(1, 'pen', [200, 200]);
  b.down(2, 'touch', [300, 300], { width: 60, height: 60 });
  b.move(2, 'touch', [340, 340]);
  b.move(1, 'pen', [240, 210]);
  b.up(2, 'touch', [340, 340]);
  b.up(1, 'pen', [240, 210]);
  same(heard.names(), ['down', 'move', 'up'], 'the palm did not end the line');
  assert.strictEqual(b.told('look').length, 0, 'nor slide the table');
  b.later(100);
  b.stroke(3, 'touch', [[300, 300], [360, 340]], { width: 50, height: 50 });
  assert.strictEqual(b.told('look').length, 0, 'a palm just after the Pencil');
  b.later(400);
  b.stroke(4, 'touch', [[300, 300], [360, 340]], { width: 20, height: 20 });
  assert.ok(b.told('look').length > 0, 'a finger a moment later slides');
});
test('a palm that came down first is put aside when the Pencil lands', () => {
  const b = bench({ session: { tool: 't-pen' } }), heard = recorder(b.V, 't-pen');
  b.down(2, 'touch', [300, 300]);
  b.move(2, 'touch', [320, 320]);
  b.stroke(1, 'pen', [[200, 200], [240, 210]]);
  const looks = b.told('look').length;
  b.move(2, 'touch', [380, 380]);
  b.up(2, 'touch', [380, 380]);
  assert.strictEqual(b.told('look').length, looks, 'the palm moves nothing afterwards');
  same(heard.names(), ['down', 'move', 'up']);
});
test('a second pen while one draws does nothing', () => {
  const b = bench({ session: { tool: 't-pen' } }), heard = recorder(b.V, 't-pen');
  b.down(1, 'pen', [200, 200]);
  b.stroke(9, 'pen', [[300, 300], [350, 350]]);
  b.move(1, 'pen', [250, 200]);
  b.up(1, 'pen', [250, 200]);
  same(heard.names(), ['down', 'move', 'up']);
  same(heard.last('up')[1].points.map((q) => q.slice(0, 2)), [[20, 20], [25, 20]]);
});

// ---------- lines that do not end well ---------------------------------------------------------------------------
test('a pointercancel in the middle of a line drops it: cancel, no up, nothing left drawing', () => {
  const b = bench({ session: { tool: 't-pen' } }), heard = recorder(b.V, 't-pen');
  b.down(1, 'pen', [200, 200]);
  b.move(1, 'pen', [250, 220]);
  b.cancel(1, 'pen', [250, 220]);
  same(heard.names(), ['down', 'move', 'cancel']);
  assert.strictEqual(b.pointers.busy(), false);
  assert.ok(!b.el.classes.has('drawing'));
  b.move(1, 'pen', [300, 240]);
  b.up(1, 'pen', [300, 240]);
  same(heard.names(), ['down', 'move', 'cancel'], 'what comes after the cancel does nothing');
  b.stroke(2, 'pen', [[200, 200], [260, 200]]);
  same(heard.names().slice(3), ['down', 'move', 'up'], 'and the next line draws');
});
test('a line taken off the board goes on where the pointer is, and ends where it is let go', () => {
  const b = bench({ session: { tool: 't-pen' } }), heard = recorder(b.V, 't-pen');
  b.stroke(1, 'mouse', [[400, 300], [700, 300], [1200, 300], [1300, 900]]);
  same(heard.names(), ['down', 'move', 'move', 'move', 'up']);
  const { points, sheet } = heard.last('up')[1];
  assert.strictEqual(sheet, 'a', 'on the sheet it began on');
  same(points[points.length - 1].slice(0, 2), [130, 90]);
  assert.strictEqual(b.pointers.busy(), false);
});
test('a lost capture leaves a line in hand alone, but ends a slide', () => {
  const b = bench({ session: { tool: 't-pen' } }), heard = recorder(b.V, 't-pen');
  b.down(1, 'pen', [200, 200]);
  same(b.el.captured, [1], 'the pointer is captured, so it is heard off the board');
  b.move(1, 'pen', [240, 200]);
  b.lost(1, 'pen', [240, 200]);
  assert.strictEqual(b.pointers.drawing(), true, 'the line goes on');
  b.up(1, 'pen', [240, 200]);
  same(heard.names(), ['down', 'move', 'up']);
  b.down(2, 'touch', [200, 300]);
  b.move(2, 'touch', [260, 300]);
  b.lost(2, 'touch', [260, 300]);
  assert.strictEqual(b.pointers.busy(), false, 'the slide ended');
  assert.strictEqual(b.told('settle').length, 1);
});
test('picking up another tool in the middle of a line keeps the line as far as it went', () => {
  const b = bench({ session: { tool: 't-pen' } }), heard = recorder(b.V, 't-pen'), other = recorder(b.V, 't-other');
  b.down(1, 'pen', [200, 200]);
  b.move(1, 'pen', [260, 200]);
  b.tool('t-other');
  same(heard.names(), ['down', 'move', 'up']);
  b.up(1, 'pen', [260, 200]);
  same(heard.names(), ['down', 'move', 'up'], 'letting go afterwards does nothing more');
  b.down(1, 'pen', [200, 300]);
  b.tool('t-pen');
  same(other.names(), ['down', 'cancel'], 'a line not begun is dropped');
});
test('a mouse line is dropped, not left half drawn, when a finger comes down on a touch screen', () => {
  const b = bench({ session: { tool: 't-pen' } }), heard = recorder(b.V, 't-pen');
  b.down(1, 'mouse', [200, 200]);
  b.move(1, 'mouse', [260, 200]);
  b.down(2, 'touch', [300, 300]);
  same(heard.names(), ['down', 'move', 'cancel']);
  assert.ok(!b.el.classes.has('drawing'));
  b.up(1, 'mouse', [270, 200]);
  same(heard.names(), ['down', 'move', 'cancel']);
});

// ---------- two fingers ------------------------------------------------------------------------------------------
test('two fingers pinch: what is under their middle stays there, and the zoom follows their spread', () => {
  const b = bench();
  b.down(1, 'touch', [300, 300]);
  b.down(2, 'touch', [400, 300]);
  const at = b.V.camera.toTable(b.camera(), 350, 300);
  b.move(1, 'touch', [250, 320]);
  b.move(2, 'touch', [450, 320]);
  near(b.camera().zoom, 2);
  b.V.camera.toTable(b.camera(), 350, 320).forEach((n, i) => near(n, at[i]));
  b.up(1, 'touch', [250, 320]);
  const still = b.camera();
  b.move(2, 'touch', [600, 600]);
  b.up(2, 'touch', [600, 600]);
  same(b.camera(), still, 'the finger left behind does not slide');
  same(b.told('choose'), [], 'nor tap');
});
test('a second finger drops the line the first had begun, and pinches', () => {
  const b = bench({ session: { tool: 't-pen' }, finger: true }), heard = recorder(b.V, 't-pen');
  b.down(1, 'touch', [200, 200]);
  b.move(1, 'touch', [220, 200]);
  b.down(2, 'touch', [300, 200]);
  same(heard.names(), ['down', 'move', 'cancel']);
  assert.strictEqual(b.pointers.kind(), 'pinch');
});
test('lifting one of two pinching fingers while a third is down does not make the table jump', () => {
  const b = bench();
  b.down(1, 'touch', [300, 300]);
  b.down(2, 'touch', [400, 300]);
  b.down(3, 'touch', [700, 700]);
  b.move(1, 'touch', [290, 300]);
  b.move(2, 'touch', [410, 300]);
  const was = b.camera();
  b.up(1, 'touch', [290, 300]);
  b.move(2, 'touch', [411, 300]);
  near(b.camera().zoom, was.zoom, 0.02);
  near(b.camera().x, was.x, 2);
  near(b.camera().y, was.y, 2);
});

// ---------- a phone ----------------------------------------------------------------------------------------------
test('on a phone the Pencil slides the table: there are no drawing tools', () => {
  const b = bench({ session: { tool: 't-pen' }, phone: true }), heard = recorder(b.V, 't-pen');
  b.stroke(1, 'pen', [[200, 200], [260, 200]]);
  same(heard.names(), []);
  assert.ok(b.told('look').length > 0);
  same(b.told('toast'), []);
});

// ---------- with nothing pressed ---------------------------------------------------------------------------------
test('a pen over the board shows what a press would do, and a tool may show where it would land', () => {
  const b = bench({ session: { tool: 't-pen' } }), seen = [];
  b.V.tool({ id: 't-pen', name: 'Pen', help: 'test', group: 'draw', down() {}, hover: (g) => seen.push(g.p.slice(0, 2)) });
  b.move(1, 'pen', [200, 200], { buttons: 0 });
  assert.strictEqual(b.el.style.cursor, 'crosshair');
  same(seen, [[20, 20]]);
  b.move(1, 'pen', [200, 90], { buttons: 0 });
  assert.strictEqual(b.el.style.cursor, 'move', 'a bar carries');
  b.move(1, 'pen', [50, 600], { buttons: 0 });
  assert.strictEqual(b.el.style.cursor, 'grab', 'the table slides');
  b.key('keydown', ' ');
  b.move(1, 'pen', [200, 200], { buttons: 0 });
  assert.strictEqual(b.el.style.cursor, 'grab', 'the space bar slides');
  assert.strictEqual(seen.length, 1);
  b.key('keyup', ' ');
  b.move(1, 'touch', [200, 200], { buttons: 0 });
  assert.strictEqual(seen.length, 1, 'a finger does not hover');
});

// ---------- the wheel --------------------------------------------------------------------------------------------
test('a mouse wheel zooms about the pointer; two fingers on a trackpad slide; Ctrl zooms', () => {
  const b = bench();
  b.wheel([300, 300], { deltaY: 100 });
  assert.strictEqual(b.told('zoomBy').length, 1);
  assert.ok(b.told('zoomBy')[0][1] < 1, 'down is further away');
  same(b.told('zoomBy')[0][2], [300, 300]);
  const c = b.camera();
  b.wheel([300, 300], { deltaX: 12.5, deltaY: 7.5 });
  near(b.camera().x, c.x + 12.5 / c.zoom);
  near(b.camera().y, c.y + 7.5 / c.zoom);
  b.wheel([300, 300], { deltaY: 3, ctrlKey: true });
  assert.strictEqual(b.told('zoomBy').length, 2, 'a pinch on a trackpad comes as Ctrl');
  b.wheel([300, 300], { deltaY: 3, deltaMode: 1 });
  assert.strictEqual(b.told('zoomBy').length, 3, 'lines are whole steps');
});
