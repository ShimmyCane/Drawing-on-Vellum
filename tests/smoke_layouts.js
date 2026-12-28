// Sheets panel: save where the sheets are, move them, restore. node tests/smoke_layouts.js
const { run } = require('./page.js'), assert = require('assert');
run('layouts', async ({ open, shot }) => {
  const d = await open({});
  await d.app(async () => { const a = window.vellum; await a.data.newProject('Porch'); a.run('sheet.new'); a.ui.open('sheets'); });
  const where = () => d.app(() => window.vellum.doc.sheets().map((s) => [s.id, s.x, s.y]).sort());
  const press = (id) => d.page.locator(`#panel [data-command="${id}"]`).click();
  for (const id of ['sheet.newplan', 'sheet.stagger', 'sheet.foldothers']) assert.strictEqual(await d.page.locator(`#panel [data-command="${id}"]`).count(), 0, id);
  const before = await where();
  await press('sheet.savelayout');
  await d.page.locator('[data-slot="1"]').click();
  await d.page.getByText('saved in slot 1').waitFor();
  await press('sheet.spread');
  await d.app(() => { const a = window.vellum; a.doc.change('x', (tx) => tx.patch('sheets', a.doc.sheets()[0].id, { x: -900 })); });
  await press('sheet.restorelayout');                  // one slot: straight back
  assert.deepStrictEqual(await where(), before);
  await press('sheet.savelayout');
  await d.page.locator('[data-slot="2"]').click();
  await d.page.getByText('saved in slot 2').waitFor();
  await press('sheet.restorelayout');                  // two: asks which
  assert.strictEqual(await d.page.locator('.slot').count(), 2);
  await shot(d, 'slots');
  await d.page.locator('[data-slot="2"]').click();
  await d.page.reload();
  await d.ready();
  assert.strictEqual(await d.app(() => window.vellum.doc.project().layouts.filter(Boolean).length), 2, 'kept with the project');
  await d.done();
});
