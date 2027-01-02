// The section cube on a 3-D view: a tap on a face cuts, a drag slides the cut, it fades and the view turns again, a
// tap brings the choices (Adjust, Reset, Additional, Custom), and Custom's rings turn the cut. node tests/smoke_section_cube.js [dir]
const assert = require('assert');
const P = require('./page.js');
const wait = (d, ms) => d.page.waitForTimeout(ms || 400);
// A made-up block: a white box at the back and a red one in front of it, seen from the front.
const parts = [
  { id: 't-back', shape: 'box', color: 'white', center: [200, 225, 100], size: [300, 150, 200] },
  { id: 't-front', shape: 'box', color: 'red', center: [200, 60, 100], size: [300, 100, 200] },
];
const view = (d) => d.app(() => JSON.parse(JSON.stringify(window.vellum.sheet())));
// Where things of the cube are on the page: its middle, and the rows of choices under it.
const places = (d) => d.app(() => {
  const v = window.vellum, r = v.board.el.getBoundingClientRect(), b = v.board.frame(v.sheet()).body,
    at = [r.left + b.x + b.w - 16 - 48, r.top + b.y + 16 + 48], row = (i) => [r.left + b.x + b.w - 16 - 62, at[1] + 54 + i * 44];
  return { at, rows: [0, 1, 2, 3].map(row), middle: [r.left + b.x + b.w / 2, r.top + b.y + b.h / 2], radius: Math.min(b.w, b.h) * 0.26 };
});
const red = (d) => d.app(() => {
  const v = window.vellum, f = v.board.frame(v.sheet()).body, k = devicePixelRatio, w = Math.round(f.w * k), h = Math.round(f.h * k),
    c = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
  c.drawImage(v.board.el.querySelector('canvas'), -f.x * k, -f.y * k);
  const q = c.getImageData(0, 0, w, h).data; let n = 0;
  for (let i = 0; i < q.length; i += 16) if (q[i] > 120 && q[i] - q[i + 1] > 60 && q[i] - q[i + 2] > 60) n++;
  return n;
});
const click = async (d, p) => { await d.page.mouse.click(...p); await wait(d, 500); };
async function dragBy(d, p, dx, dy) {
  await d.page.mouse.move(...p); await d.page.mouse.down(); await d.page.mouse.move(p[0] + dx, p[1] + dy, { steps: 10 }); await d.page.mouse.up(); await wait(d, 500);
}

P.run('section_cube', async ({ open, shot }) => {
  const d = await open({ size: 'pc' });
  await d.app((list) => {
    const { VL: V, vellum: v } = window, p = v.doc.project().id;
    v.doc.change('Parts', (tx) => {
      for (const o of v.doc.all('ops')) tx.put('ops', Object.assign({}, o, { deleted: true }));
      list.forEach((part, i) => tx.put('ops', { id: V.uid('o'), project: p, seq: 900 + i, status: 'accepted', rev: 1, batch: 't', author: 'user', op: Object.assign({ op: 'add' }, part) }));
    });
    const s = v.doc.sheets().find((q) => q.kind === 'view');
    v.doc.change('Front', (tx) => tx.patch('sheets', s.id, { camera: { theta: 0, phi: Math.PI / 2 }, shot: null, cut: null }));
    v.board.choose(v.doc.sheet(s.id));
    v.board.fit([v.doc.sheet(s.id)]);
  }, parts);
  await d.page.waitForFunction(() => window.THREE); await wait(d, 1200);
  assert.ok(!(await d.app(() => window.VL.commands.can(window.vellum, 'section.height'))), 'no Height of the cut on a 3-D view');
  assert.ok(await d.app(() => window.VL.commands.can(window.vellum, 'slice.cube')), 'Section cut instead');
  const before = await red(d);
  assert.ok(before > 100, `the red front shows (${before})`);
  await shot(d, '1_cube');

  // a tap on the Front face cuts through the middle, taking away the front: the red box goes
  let at = await places(d);
  await click(d, at.at);
  let cut = (await view(d)).cut;
  assert.deepStrictEqual(cut.planes.map((p) => p.n), [[0, -1, 0]]);
  await wait(d, 600);
  assert.ok((await red(d)) < before / 10, 'the front is cut away');
  await shot(d, '2_cut_front');

  // a drag slides it back and forth (Adjust for 3 seconds): here up the screen
  const d0 = cut.planes[0].d;
  await dragBy(d, at.middle, 0, -60);
  cut = (await view(d)).cut;
  assert.ok(Math.abs(cut.planes[0].d - d0) > 5, `the cut slid (${d0} to ${cut.planes[0].d})`);
  assert.deepStrictEqual((await view(d)).camera, { theta: 0, phi: Math.PI / 2 }, 'the view did not turn');

  // after 3 seconds it fades and a drag turns the view again
  await wait(d, 3300);
  await dragBy(d, at.middle, 60, 0);
  assert.ok(Math.abs((await view(d)).camera.theta) > 0.1, 'the view turns');
  assert.strictEqual((await view(d)).cut.planes[0].d, cut.planes[0].d, 'the cut stays');

  // back to the front; a tap on the cube brings the choices; Additional, then Top: two cuts
  await d.app(() => { const v = window.vellum; v.doc.change('Front', (tx) => tx.patch('sheets', v.sheet().id, { camera: { theta: 0, phi: Math.PI / 2 } })); });
  await wait(d, 500); at = await places(d);
  await click(d, at.at);
  await shot(d, '3_choices');
  await click(d, at.rows[2]);
  await d.app(() => { const v = window.vellum; v.doc.change('Corner', (tx) => tx.patch('sheets', v.sheet().id, { camera: { theta: -0.75, phi: 1.12 } })); });
  await wait(d, 500); at = await places(d);
  await click(d, [at.at[0], at.at[1] - 24]); // the top face, seen from the corner
  cut = (await view(d)).cut;
  assert.deepStrictEqual(cut.planes.map((p) => p.n), [[0, -1, 0], [0, 0, 1]], 'a second cut, from the top');
  await shot(d, '4_two_cuts');

  // Custom: rings over the view; a drag on one turns the last cut
  await click(d, at.at);
  await click(d, at.rows[3]);
  await shot(d, '5_custom');
  const ring = await d.app(([m, r]) => {
    const v = window.vellum, L = window.VL.slice, b = L.basis(v.sheet().camera), rect = v.board.el.getBoundingClientRect();
    const local = [m[0] - rect.left, m[1] - rect.top], x = L.rings(b, local, r).find((q) => q.id === 'x');
    const p = x.pts[6];
    return [p[0] + rect.left, p[1] + rect.top];
  }, [at.middle, at.radius]);
  await dragBy(d, ring, 0, 40);
  const turned = (await view(d)).cut.planes[1];
  assert.ok(Math.abs(turned.n[2]) < 0.999, `the top cut is tipped (${turned.n})`);
  assert.ok(Math.abs(Math.hypot(...turned.n) - 1) < 1e-3);

  // Reset: no cut, and Undo brings it back
  await click(d, at.at);
  await click(d, at.rows[1]);
  assert.strictEqual((await view(d)).cut, null);
  await d.app(() => window.vellum.run('app.undo')); await wait(d);
  assert.strictEqual((await view(d)).cut.planes.length, 2, 'Undo brings the cuts back');
  await d.done();
});
