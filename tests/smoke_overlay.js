// An overlay over a sheet: numbered from it, drawn on, and a hidden overlay shows the sheet under it. node tests/smoke_overlay.js
const { run } = require('./page.js'), assert = require('assert');
run('overlay', async ({ open }) => {
  const d = await open({});
  const base = await d.app(() => window.vellum.doc.sheets().find((s) => s.kind !== 'view' && !s.set && !s.liesOn).id);
  await d.app((i) => { const a = window.vellum; a.session.set({ sheet: i, items: [] }); window.VL.sheetWork.setNumber(a, a.doc.sheet(i), 'A1', 'Base'); }, base);
  await d.app(() => window.vellum.run('sheet.overlay'));
  const first = await d.app(() => window.vellum.session.get().sheet);
  const made = await d.app((i) => { const s = window.vellum.doc.sheet(i); return { number: s.number, over: s.liesOn }; }, first);
  assert.strictEqual(made.number, 'A1.1');
  assert.strictEqual(made.over, base);
  await d.app(() => window.vellum.session.set({ sheet: window.vellum.session.get().sheet, items: [] }));
  await d.app((i) => window.vellum.session.set({ sheet: i, items: [] }), base);
  await d.app(() => window.vellum.run('sheet.overlay'));
  const second = await d.app(() => window.vellum.session.get().sheet);
  assert.strictEqual(await d.app((i) => window.vellum.doc.sheet(i).number, second), 'A1.2', 'the next overlay under A1 is A1.2');
  // A hidden overlay paints nothing: its picture is clear, and the sheet under it still has its lines.
  await d.app((i) => window.vellum.run('sheet.hide', i), first);
  const clear = await d.app((i) => {
    const c = window.vellum.board.picture(window.vellum.doc.sheet(i), 200), px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let ink = 0;
    for (let k = 3; k < px.length; k += 4) if (px[k] > 0) ink++;
    return ink;
  }, first);
  assert.strictEqual(clear, 0, 'a hidden overlay leaves nothing painted');
  const under = await d.app((i) => {
    const c = window.vellum.board.picture(window.vellum.doc.sheet(i), 200), px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let ink = 0;
    for (let k = 0; k < px.length; k += 4) if (px[k + 3] > 0 && px[k] + px[k + 1] + px[k + 2] < 600) ink++;
    return ink;
  }, base);
  assert.ok(under > 0, 'the sheet under a hidden overlay still shows its lines');
  await d.done();
});
