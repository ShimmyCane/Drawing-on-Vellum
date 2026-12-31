// A view from a camera standing in the model: level, so uprights stay upright; dragged to look round, wheeled to walk.
// Run: node tests/smoke_camera_view.js [screenshot dir]
const assert = require('assert');
const P = require('./page.js');
const wait = (d, ms) => d.page.waitForTimeout(ms || 500);
// A made-up hall: a floor, a far wall, a red post off to the left and a green one near the right.
const parts = [
  { id: 't-floor', shape: 'box', color: 'wood', center: [180, 0, -2], size: [420, 300, 4] },
  { id: 't-wall', shape: 'box', color: 'white', center: [330, 0, 80], size: [6, 300, 160] },
  { id: 't-post', shape: 'box', color: 'red', center: [160, 50, 90], size: [8, 8, 180] },
  { id: 't-bar', shape: 'box', color: 'green', center: [200, -55, 66], size: [4, 30, 4] },
];
const start = { eye: [0, 0, 66], aim: [120, 0, 66], lens: 24, from: 'none' };
// Where one colour is in the view, as parts of its width and height: for each row the first such pixel.
const find = (d, colour) => d.app((which) => {
  const v = window.vellum, f = v.board.frame(v.sheet()).body, k = devicePixelRatio,
    w = Math.round(f.w * k), h = Math.round(f.h * k),
    c = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
  c.drawImage(v.board.el.querySelector('canvas'), -f.x * k, -f.y * k);
  const q = c.getImageData(0, 0, w, h).data, rows = [];
  for (let y = 2; y < h - 2; y++)
    for (let x = 2; x < w - 2; x++) {
      const i = (y * w + x) * 4, [r, g, b] = [q[i], q[i + 1], q[i + 2]];
      if (which === 'red' ? r > 90 && r - g > 45 && r - b > 45 : g > 90 && g - r > 25 && g - b > 15) { rows.push([x, y]); break; }
    }
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  return { count: rows.length, w, h, xs: rows.map((p) => p[0]), x: mean(rows.map((p) => p[0])) / w, y: mean(rows.map((p) => p[1])) / h };
}, colour);
const sheet = (d) => d.app(() => JSON.parse(JSON.stringify(window.vellum.sheet())));
const put = async (d, fields) => {
  await d.app((f) => { const v = window.vellum; v.doc.change('Shot', (tx) => tx.patch('sheets', v.sheet().id, f)); }, fields);
  await wait(d, 700);
};
const offered = (d, id) => d.app((q) => !!window.VL.commands.get(q).when(window.vellum), id);
// The horizon (eye height) should be where the lens shift puts it: the green bar is at eye height.
const horizon = (d) => d.app(() => {
  const v = window.vellum, f = v.board.frame(v.sheet()).body;
  return (1 + window.VL.camshot.frame(v.sheet().shot, f.w / f.h).shift) / 2;
});

P.run('camera_view', async ({ open, shot }) => {
  const d = await open({ size: 'pc' });
  await d.app(([list, s0]) => {
    const { VL: V, vellum: v } = window, p = v.doc.project().id;
    v.doc.change('Parts', (tx) => {
      for (const o of v.doc.all('ops')) tx.put('ops', Object.assign({}, o, { deleted: true }));
      list.forEach((part, i) => tx.put('ops', { id: V.uid('o'), project: p, seq: 900 + i, status: 'accepted', rev: 1, batch: 't', author: 'user', op: Object.assign({ op: 'add' }, part) }));
    });
    const s = v.doc.sheets().find((q) => q.kind === 'view');
    v.doc.change('Shot', (tx) => tx.patch('sheets', s.id, { shot: s0, camera: null }));
    v.board.choose(v.doc.sheet(s.id));
    v.board.fit([v.doc.sheet(s.id)]);
  }, [parts, start]);
  await d.page.waitForFunction(() => window.THREE); await wait(d, 1200);
  await shot(d, '1_level');
  const bar = await find(d, 'green');
  assert.ok(bar.count > 3 && Math.abs(bar.y - 0.5) < 0.02, `level: eye height is in the middle (${bar.y})`);
  assert.ok((await find(d, 'red')).x < 0.45, 'the post on the left of the eye shows on the left');
  assert.ok(!(await offered(d, 'view.angle')), 'no angles to look from');

  // a higher aim slides the picture and does not tilt it: the post's edge stays upright
  await put(d, { shot: Object.assign({}, start, { aim: [120, 0, 106] }) });
  await shot(d, '2_raised');
  const post = await find(d, 'red'), want = await horizon(d), up = await find(d, 'green');
  assert.ok(want > 0.7 && Math.abs(up.y - want) < 0.02, `the horizon slid down (${up.y}, ${want})`);
  assert.ok(post.count > post.h * 0.4, 'a long edge to measure');
  const spread = Math.max(...post.xs) - Math.min(...post.xs);
  assert.ok(spread <= 1, `the edge is upright (${spread} px over ${post.count} rows)`);
  // what is tapped is what is seen, with the picture slid
  const hit = await d.app(([x, y]) => window.vellum.board.partAt(window.vellum.sheet(), (() => { const f = window.vellum.board.frame(window.vellum.sheet()).body; return [f.x + x * f.w, f.y + y * f.h]; })()), [up.x + 0.01, up.y]);
  assert.strictEqual(hit, 't-bar');

  // a drag looks round: the picture follows the finger, the eye stays, the table stays
  await put(d, { shot: start });
  const f = await d.app(() => { const v = window.vellum, b = v.board.el.getBoundingClientRect(), g = v.board.frame(v.sheet()).body; return [b.left + g.x + g.w / 2, b.top + g.y + g.h / 2]; });
  const table = await d.app(() => Object.assign({}, window.vellum.board.camera())), before = await find(d, 'red');
  await d.page.mouse.move(...f); await d.page.mouse.down(); await d.page.mouse.move(f[0] + 80, f[1] + 40, { steps: 8 }); await d.page.mouse.up();
  await wait(d, 700);
  const turned = (await sheet(d)).shot, after = await find(d, 'red');
  assert.deepStrictEqual([turned.eye, turned.lens, turned.from], [start.eye, 24, 'none']);
  assert.ok(turned.aim[1] > 10 && turned.aim[2] > 70, `looks left and up (${turned.aim})`);
  assert.ok(after.x > before.x + 0.05, 'the post moved with the finger');
  assert.deepStrictEqual(await d.app(() => Object.assign({}, window.vellum.board.camera())), table);
  assert.ok(!(await d.app(() => /Turn/.test(window.vellum.doc.canUndo() || ''))), 'looking round is not a step of Undo');

  // the wheel walks: eye and aim go forward together
  await put(d, { shot: start });
  await d.page.mouse.move(...f); await d.page.mouse.wheel(0, -100); await wait(d, 800);
  const walked = (await sheet(d)).shot;
  assert.ok(walked.eye[0] > 20 && walked.eye[0] < 40, `walked forward (${walked.eye})`);
  assert.ok(Math.abs(walked.aim[0] - walked.eye[0] - 120) < 0.1 && walked.aim[2] === 66);
  assert.ok((await sheet(d)).camera === null || (await sheet(d)).camera === undefined);
  await shot(d, '3_walked');

  // locked, it does not move
  await put(d, { shot: start, locked: true });
  await d.page.mouse.move(...f); await d.page.mouse.down(); await d.page.mouse.move(f[0] + 80, f[1], { steps: 8 }); await d.page.mouse.up();
  await wait(d);
  assert.deepStrictEqual((await sheet(d)).shot, start);

  // an ordinary view after it: the one renderer is put back
  await put(d, { locked: false, shot: null });
  assert.ok(await offered(d, 'view.angle'), 'angles again');
  await shot(d, '4_round_again');
  assert.ok((await find(d, 'red')).count > 10);
  await d.done();
});
