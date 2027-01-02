// The pictures in the Sheets panel: a sheet hidden or folded on the table still shows what is on it, with no words for
// that, and a 3-D view's picture is made again once the 3-D has opened. Run: node tests/smoke_sheet_pictures.js [dir]
const { run } = require('./page.js'), assert = require('assert');
// How many pixels of a row's picture are not paper: ink, or the colours of the model.
const ink = (d, id) => d.app((i) => {
  const c = document.querySelector(`.sheetlist button[data-go="${i}"] .pic canvas`);
  if (!c) return -1;
  const q = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let n = 0;
  for (let k = 0; k < q.length; k += 4) if (q[k + 3] > 100 && Math.max(Math.abs(q[k] - 253), Math.abs(q[k + 1] - 251), Math.abs(q[k + 2] - 244)) > 40) n++;
  return n;
}, id);
run('sheet_pictures', async ({ open, shot }) => {
  const d = await open({});
  const { a, view } = await d.app(() => {
    const list = window.vellum.doc.sheets();
    return { a: list.find((s) => s.kind !== 'view' && !s.set && !s.liesOn && window.vellum.doc.items(s.id).length).id, view: (list.find((s) => s.kind === 'view') || {}).id };
  });
  assert.ok(a && view, 'the example has a drawing with lines and a 3-D view');
  await d.app(() => window.vellum.ui.open('sheets'));
  await d.page.waitForFunction((i) => !!document.querySelector(`.sheetlist button[data-go="${i}"] .pic canvas`), a, { timeout: 15000 });
  const before = await ink(d, a);
  assert.ok(before > 50, `the drawing's picture has lines (${before})`);

  // hidden and folded on the table: the picture still shows the lines, and the words do not say so
  await d.app((i) => { const v = window.vellum; v.doc.change('Both', (tx) => tx.patch('sheets', i, { hidden: true, folded: true })); }, a);
  await d.page.locator(`.line:has(button[data-go="${a}"]) button.eye[aria-pressed="true"]`).waitFor();
  await d.page.waitForTimeout(600);
  const hidden = await ink(d, a);
  assert.ok(hidden > before * 0.8, `still its lines, not a placeholder (${hidden} of ${before})`);
  const words = await d.page.locator(`.line:has(button[data-go="${a}"]) small`).textContent();
  assert.ok(!/hidden|folded/i.test(words), words);

  // the 3-D view: made again once the 3-D has opened, not left at "Opening the 3-D view"
  await d.page.locator(`.sheetlist button[data-go="${view}"]`).scrollIntoViewIfNeeded();
  await d.page.waitForFunction(() => window.THREE, null, { timeout: 20000 });
  await d.page.waitForFunction((i) => {
    const c = document.querySelector(`.sheetlist button[data-go="${i}"] .pic canvas`);
    if (!c) return false;
    const q = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let k = 0; k < q.length; k += 4) if (q[k + 3] > 100 && Math.max(Math.abs(q[k] - 253), Math.abs(q[k + 1] - 251), Math.abs(q[k + 2] - 244)) > 40) n++;
    return n > 200;
  }, view, { timeout: 20000 });
  await shot(d, 'sheets_panel');
  await d.done();
});
