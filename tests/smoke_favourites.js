// The favourites on the bar of the sheet in use: drawn there, pressed, learned from clicks, and fixed when counting is off.
const assert = require('assert');
const { run } = require('./page.js');
run('favourites', async ({ open, shot, sizes }) => {
  for (const size of Object.keys(sizes)) {
    const d = await open({ size }), { page } = d;
    const id = await d.app(() => {
      const s = vellum.doc.shown().find((q) => q.kind !== 'view' && !q.set && !q.liesOn);
      vellum.session.set({ sheet: s.id, items: [], tool: 'move' });
      return s.id;
    });
    // the sheet close, so that its bar has room
    const near = () => d.app((i) => {
      const s = vellum.doc.sheet(i), w = vellum.board.el.clientWidth;
      const zoom = Math.min(1, (w - 16) / s.w);
      vellum.board.look({ zoom, x: s.x - 8 / zoom, y: s.y - 200 / zoom });
    }, id);
    const names = () => d.app(() => vellum.favourites().map((f) => f.id));
    // the middle of a place on the bar, or of the bar's left end, on the page
    const place = (what) => d.app(([i, w]) => {
      const a = vellum, f = a.board.frame(a.doc.sheet(i)), b = a.board.el.getBoundingClientRect();
      const q = w === 'bar' ? { x: f.x + 20, w: 0 } : VL.camera.quickSlots(f, a.favourites().length)[a.favourites().findIndex((c) => c.id === w)];
      return q ? [b.left + q.x + q.w / 2, b.top + f.y + f.bar / 2] : null;
    }, [id, what]);
    await near();
    const first = await names();
    assert.strictEqual(first[0], size === 'phone' ? 'look.full' : 'sheet.hide', first.join());
    await shot(d, size);
    if (size !== 'phone') {
      await page.mouse.click(...await place('sheet.hide'));
      assert.strictEqual(await d.app((i) => !!vellum.doc.sheet(i).hidden, id), true, 'the button on the bar hides the sheet');
      await page.mouse.click(...await place('sheet.show'));
      assert.strictEqual(await d.app((i) => !!vellum.doc.sheet(i).hidden, id), false);

      // click the sheet, then run a command: it moves to the front when a sheet is next chosen
      for (let i = 0; i < 3; i++) {
        await page.mouse.click(...await place('bar'));
        await d.app(() => vellum.run('look.sheet'));
        await page.waitForTimeout(450); // not a double tap
        await near();
      }
      assert.deepStrictEqual(await d.app(() => vellum.usage.after(60)), ['look.sheet']);
      assert.deepStrictEqual(await names(), first, 'the order holds while the sheet is in use');
      await d.app((i) => { vellum.session.set({ sheet: null }); vellum.session.set({ sheet: i }); }, id);
      assert.strictEqual((await names())[0], 'look.sheet');

      // counting off: the fixed ones again
      await d.app(() => vellum.ui.keep('usage', false));
      assert.deepStrictEqual(await names(), first);
      // Fold is still at the right end
      const arrow = await d.app((i) => {
        const a = vellum, f = a.board.frame(a.doc.sheet(i)), b = a.board.el.getBoundingClientRect();
        return [b.left + f.x + f.w - 10, b.top + f.y + f.bar / 2];
      }, id);
      await page.mouse.click(...arrow);
      assert.strictEqual(await d.app((i) => !!vellum.doc.sheet(i).folded, id), true);
    }
    await d.done();
  }
});
