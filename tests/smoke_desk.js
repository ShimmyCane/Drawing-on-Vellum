// The drafting table of V1.7.0: chosen in Settings, a tool picked up and put back, the chest opened. node tests/smoke_desk.js
const { run } = require('./page.js'), assert = require('assert');
run('desk', async ({ open, shot }) => {
  const d = await open({});
  await d.app(() => window.vellum.ui.open('settings'));
  await d.page.locator('[data-table-choice="desk"]').click();
  await d.page.getByText('Table cover').waitFor();
  await d.app(() => { const a = window.vellum; a.session.set({ panel: null }); a.board.fitTable(); });
  await d.page.waitForTimeout(600);
  await shot(d, 'desk');

  // where a tool lies, on the page
  const spot = (id) => d.app((tool) => {
    const a = window.vellum, V = window.VL, el = a.board.el.getBoundingClientRect();
    const t = a.board.edges(), c = V.desk.chestAt(t), s = V.desk.spots(t).find((q) => q[0] === tool);
    const p = s ? [s[1] + 40 * Math.cos(s[3]), s[2] + 40 * Math.sin(s[3])] : [c.x + c.w / 2, c.y + c.h / 2];
    const q = V.camera.toScreen(a.board.camera(), p[0], p[1]);
    return [q[0] + el.left, q[1] + el.top];
  }, id);
  const held = () => d.app(() => window.vellum.session.get().tool);
  await d.page.mouse.click(...(await spot('b2')));
  assert.strictEqual(await held(), 'b2', 'a tap picks the tool up');
  await d.page.waitForTimeout(500);
  await d.page.mouse.click(...(await spot('b2')));
  assert.strictEqual(await held(), 'pencil', 'a tap on its place puts it back');
  await d.page.waitForTimeout(500);
  await d.page.mouse.click(...(await spot('rubber')));
  assert.strictEqual(await held(), 'erase');
  await d.page.waitForTimeout(500);
  await d.page.mouse.click(...(await spot('chest')));
  await d.page.getByRole('searchbox', { name: 'Look for a tool' }).waitFor();
});
