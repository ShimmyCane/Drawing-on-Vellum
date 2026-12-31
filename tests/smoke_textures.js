// Textures on a 3-D view: the switch, the stripes, and rope lights that move. Run: node tests/smoke_textures.js [screenshot dir]
const assert = require('assert');
const P = require('./page.js');
const wait = (d, ms) => d.page.waitForTimeout(ms || 500);
// A made-up wall with a glass pane, and one rope light.
const skin = { axis: 'y', out: -1, seeds: [[-30, 0, 40, 6], [50, 0, 70, 5]] };
const parts = [
  { id: 't-wall', shape: 'box', color: 'white', center: [-30, 0, 50], size: [120, 6, 100], skin: Object.assign({ lines: [[[-60, 0, 20], [-20, 0, 60], [10, 0, 30]]] }, skin) },
  { id: 't-glass', shape: 'box', color: 'glass', center: [60, 0, 50], size: [60, 2, 100], skin },
  { id: 't-rope', shape: 'rod', color: 'white', from: [-90, -20, 104], to: [90, -20, 104], d: 4, light: 'rgb' },
];
// The view's pixels, and how many of them are near black.
const seen = (d) => d.app(() => {
  const v = window.vellum, f = v.board.frame(v.sheet()).body, k = devicePixelRatio,
    c = Object.assign(document.createElement('canvas'), { width: f.w * k, height: f.h * k }).getContext('2d', { willReadFrequently: true });
  c.drawImage(v.board.el.querySelector('canvas'), -f.x * k, -f.y * k);
  const q = c.getImageData(0, 0, f.w * k, f.h * k).data;
  let dark = 0, sum = 0;
  for (let i = 0; i < q.length; i += 4) { if (q[i] + q[i + 1] + q[i + 2] < 90) dark++; sum = (sum * 31 + q[i] + q[i + 1] * 7 + q[i + 2] * 13) % 1000003; }
  return { dark, sum };
});

P.run('textures', async ({ open, shot, sizes }) => {
  const d = await open({ size: Object.keys(sizes)[0] });
  await d.app((list) => {
    const { VL: V, vellum: v } = window, p = v.doc.project().id;
    v.doc.change('Parts', (tx) => {
      for (const o of v.doc.all('ops')) tx.put('ops', Object.assign({}, o, { deleted: true }));
      list.forEach((part, i) => tx.put('ops', { id: V.uid('o'), project: p, seq: 900 + i, status: 'accepted', rev: 1, batch: 't', author: 'user', op: Object.assign({ op: 'add' }, part) }));
    });
    const s = v.doc.sheets().find((q) => q.kind === 'view');
    v.doc.change('Turn', (tx) => tx.patch('sheets', s.id, { camera: { theta: 0.3, phi: 1.3, radius: 330, pan: [0, 0, 0] } }));
    v.board.choose(v.doc.sheet(s.id));
    v.board.fit([v.doc.sheet(s.id)]);
  }, parts);
  await d.page.waitForFunction(() => window.THREE); await wait(d, 1200);
  const plain = await seen(d);
  await d.app(() => window.vellum.run('view.textures')); await wait(d, 900);
  await shot(d, 'textures_on');
  const on = await seen(d);
  assert.strictEqual(await d.app(() => window.vellum.sheet().skins), true);
  assert.ok(on.dark > plain.dark + 2000, `black stripes show (${plain.dark} -> ${on.dark})`);
  await wait(d, 700);
  assert.notStrictEqual((await seen(d)).sum, on.sum, 'the rope light moves');
  await d.app(() => window.vellum.run('view.textures')); await wait(d, 900);
  const off = await seen(d);
  assert.ok(off.dark < plain.dark + 500, 'off again');
  await wait(d, 500);
  assert.strictEqual((await seen(d)).sum, off.sum, 'and still');
  await d.done();
});
