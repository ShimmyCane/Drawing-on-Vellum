// Sheets with an eye, a name to tap on the bar, an overlay in More, and eyes in a lifted stack. node tests/smoke_sheet_eye.js
const { run } = require('./page.js'), assert = require('assert');
const sheetOf = (d, id) => d.app((i) => window.vellum.doc.sheet(i), id);
run('sheet_eye', async ({ open }) => {
  const d = await open({});
  const [a, b] = await d.app(() => window.vellum.doc.sheets().filter((s) => s.kind !== 'view' && !s.set && !s.liesOn).slice(0, 2).map((s) => s.id));
  assert.ok(a && b, 'the example has two drawing sheets');
  // 1. The eye beside a sheet in the Sheets list hides its contents, and shows them again.
  await d.app(() => window.vellum.ui.open('sheets'));
  await d.page.locator(`.line:has(button[data-go="${a}"]) button.eye`).click();
  assert.strictEqual((await sheetOf(d, a)).hidden, true);
  await d.page.locator(`.line:has(button[data-go="${a}"]) button.eye[aria-pressed="true"]`).waitFor(); // the list is redrawn a frame later
  assert.ok(!/hidden|folded/.test(await d.page.locator(`.line:has(button[data-go="${a}"]) small`).textContent()), 'the eye says it, not the words');
  await d.page.locator(`.line:has(button[data-go="${a}"]) button.eye`).click();
  assert.ok(!(await sheetOf(d, a)).hidden);
  // 1b. The eyes work on any sheet, whichever one is in use, or none.
  for (const inUse of [a, null]) {
    await d.app((i) => window.vellum.session.set({ sheet: i, items: [] }), inUse);
    for (const hide of [true, false]) {
      await d.page.locator(`.line:has(button[data-go="${b}"]) button.eye[aria-pressed="${!hide}"]`).click();
      assert.strictEqual(!!(await sheetOf(d, b)).hidden, hide, `eye of another sheet, in use: ${inUse}`);
    }
    assert.strictEqual(await d.app(() => window.vellum.session.get().sheet), inUse, 'the sheet in use is not changed');
  }
  // 2. Tap the name on the bar to rename the sheet in use.
  await d.app((i) => window.vellum.session.set({ sheet: i, items: [] }), a);
  await d.page.locator('#picked b.of').first().click();
  await d.page.locator('input').first().fill('Renamed by tap');
  await d.page.getByRole('button', { name: 'Rename', exact: true }).click();
  await d.page.waitForFunction((i) => window.vellum.doc.sheet(i).name === 'Renamed by tap', a, { timeout: 15000 });
  // 3. This sheet: the bottom section is More, and it offers what the sheet lies over.
  await d.app(() => window.vellum.ui.open('sheet'));
  await d.page.waitForFunction(() => /More/.test(document.querySelector('#panel') ? document.querySelector('#panel').textContent : ''), null, { timeout: 15000 });
  const choices = await d.app((i) => window.VL.overlay.choices(window.vellum, window.vellum.doc.sheet(i)).map((c) => c.id), a);
  assert.strictEqual(choices[0], 'none');
  assert.ok(choices.includes(b), 'the other sheet can be chosen');
  await d.app(([i, j]) => window.VL.overlay.set(window.vellum, window.vellum.doc.sheet(i), j), [a, b]);
  assert.strictEqual((await sheetOf(d, a)).liesOn, b);
  await d.app(([i]) => window.VL.overlay.set(window.vellum, window.vellum.doc.sheet(i), 'none'), [a]);
  assert.strictEqual((await sheetOf(d, a)).liesOn, undefined);
  // 4. A lifted stack: an eye on each sheet hides it, the stack stays open, and the layer is painted again.
  await d.app(([ids]) => window.VL.lifted.open(window.vellum, { ids, name: 'Test stack', box: { x: 40, y: 40, w: 400, h: 300 }, go: () => {},
    reorder: () => {}, hide: (id, on) => window.vellum.run(on ? 'sheet.hide' : 'sheet.show', id) }), [[a, b]]);
  await d.page.locator('.layer-eye').first().click();
  assert.strictEqual((await sheetOf(d, a)).hidden, true);
  assert.ok(await d.app(() => window.VL.lifted.showing() !== null), 'the stack stays open after an eye');
  await d.page.locator('.layer-eye').first().click();
  assert.ok(!(await sheetOf(d, a)).hidden);
  await d.app(() => window.VL.lifted.close());
  await d.done();
});
