// The 3-D panel: the model's layers for the view in use; an eye leaves one out, a tap shows the model up to it.
// Run: node tests/smoke_layers.js [screenshot dir]
const assert = require('assert');
const P = require('./page.js');
const wait = (d, ms) => d.page.waitForTimeout(ms || 500);
// Two made-up layers: a white base (version 1), then a red block on it (version 2).
const layers = [
  ['Layer 1: Base', { id: 't-base', shape: 'box', color: 'white', center: [0, 0, 20], size: [200, 200, 40] }],
  ['Layer 2: Red block', { id: 't-red', shape: 'box', color: 'red', center: [0, 0, 80], size: [120, 120, 80] }],
];
const view = (d) => d.app(() => JSON.parse(JSON.stringify(window.vellum.sheet())));
const red = (d) => d.app(() => {
  const v = window.vellum, f = v.board.frame(v.sheet()).body, k = devicePixelRatio, w = Math.round(f.w * k), h = Math.round(f.h * k),
    c = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
  c.drawImage(v.board.el.querySelector('canvas'), -f.x * k, -f.y * k);
  const q = c.getImageData(0, 0, w, h).data; let n = 0;
  for (let i = 0; i < q.length; i += 16) if (q[i] > 120 && q[i] - q[i + 1] > 60 && q[i] - q[i + 2] > 60) n++;
  return n;
});
P.run('layers', async ({ open, shot }) => {
  const d = await open({ size: 'pc' });
  await d.app((list) => {
    const { VL: V, vellum: v } = window, p = v.doc.project().id;
    v.doc.change('Parts', (tx) => {
      for (const o of v.doc.all('ops')) tx.put('ops', Object.assign({}, o, { deleted: true }));
      list.forEach(([note, part], i) => tx.put('ops', { id: V.uid('o'), project: p, seq: 900 + i, status: 'accepted', rev: i + 1, batch: `b${i}`, author: 'ai', note, op: Object.assign({ op: 'add' }, part) }));
    });
    const s = v.doc.sheets().find((q) => q.kind === 'view');
    v.board.choose(v.doc.sheet(s.id));
    v.board.fit([v.doc.sheet(s.id)]);
  }, layers);
  await d.page.waitForFunction(() => window.THREE); await wait(d, 1200);
  const before = await red(d);
  assert.ok(before > 100, `the red block shows (${before})`);

  await d.app(() => window.vellum.run('app.layers'));
  const rows = d.page.locator('#panel button[data-layer]');
  await rows.first().waitFor();
  assert.deepStrictEqual(await rows.allTextContents(), ['1. Base1 part', '2. Red block1 part']);
  await shot(d, '1_panel');

  // the eye leaves the red layer out of this view; the model is not changed
  await d.page.locator('#panel .line:has(button[data-layer="2"]) button.eye').click(); await wait(d, 700);
  assert.deepStrictEqual((await view(d)).layersOff, [2]);
  assert.ok((await red(d)) < before / 10, 'the red block is left out');
  assert.strictEqual(await d.app(() => window.vellum.model().model.parts.length), 2, 'the model still has both');
  await d.page.locator('#panel .line:has(button[data-layer="2"]) button.eye').click(); await wait(d, 700);
  assert.ok(!(await view(d)).layersOff, 'back in');

  // a tap on the base shows the model up to it; Every layer follows the latest again
  await rows.first().click(); await wait(d, 700);
  assert.strictEqual((await view(d)).version, 1);
  assert.ok((await red(d)) < before / 10, 'up to the base: no red block yet');
  await shot(d, '2_up_to_base');
  await d.app(() => window.vellum.run('layer.all')); await wait(d, 700);
  assert.ok((await view(d)).version == null && (await red(d)) > before / 2, 'every layer again');
  await d.done();
});
