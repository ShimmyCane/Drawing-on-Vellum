// Print sets at their edges, in the page: a set with no pages (and a trace of a page it no longer has) does not break
// the table, and the trace over a page goes with it when the set is moved and the page turned. Sets are made with
// doc.change, as tests/smoke_checked.js does, so no PDF is read. Run: node tests/smoke_prints_more.js [screenshot dir]
const assert = require('assert'), P = require('./page.js');
const shown = (d) => d.app(() => window.vellum.doc.shown().map((s) => s.id));
const sheet = (d, id) => d.app((q) => JSON.parse(JSON.stringify(window.vellum.doc.sheet(q))), id);
const run = (d, id) => d.app((q) => window.vellum.run(q), id);
const wait = (d, ms) => d.page.waitForTimeout(ms || 400);

P.run('prints_more', async ({ open, shot }) => {
  const d = await open({ size: 'ipad' });

  // 1. A set with no pages, and a trace whose page is gone: the table, the Sheets list and Undo carry on.
  const before = await shown(d);
  await d.app(() => {
    const a = window.vellum, S = window.VL.sheets;
    a.doc.change('Empty set', (tx) => {
      tx.put('sheets', S.make({ id: 'none', number: 'P', kind: 'prints', name: 'Empty set', x: 1400, y: 0, w: 900, h: 600, set: { name: 'Empty set', at: 0, pages: [] } }));
      tx.put('sheets', S.make({ id: 'lost', number: 'P1', kind: 'sketch', paper: 'trace', opacity: 0.35, x: 1400, y: 0, w: 900, h: 600, liesOn: 'none', page: 'gone' }));
    });
    a.board.fit(null);
  });
  await wait(d, 600);
  const now = await shown(d);
  assert.ok(now.includes('none') && !now.includes('lost'), `the set shows and the lost trace does not: ${now}`);
  await shot(d, '1_empty_set');
  // The empty set as the sheet in use: its bar is painted, and nothing that needs a page is offered.
  // Import a PDF (prints.import, in prints_import.js) needs no page and stays offered.
  await d.app(() => window.vellum.session.set({ sheet: 'none', items: [] }));
  await wait(d, 600);
  const offered = await d.app(() => window.VL.commands.list().filter((c) => c.id.startsWith('prints.') && c.id !== 'prints.import' && window.VL.commands.can(window.vellum, c.id)).map((c) => c.id));
  assert.deepStrictEqual(offered, [], `no page, nothing to turn, trace, snip, pull or scale: ${offered}`);
  await shot(d, '1_empty_set_in_use');
  await d.app(() => window.vellum.session.set({ sheet: null, items: [] }));
  await d.app(() => window.vellum.ui.open('sheets'));
  await d.page.waitForFunction(() => /0 pages/.test((document.querySelector('#panel') || {}).textContent || ''), null, { timeout: 15000 });
  await d.app(() => window.vellum.ui.open(null));
  await run(d, 'app.undo');
  await d.page.waitForFunction(() => !window.vellum.doc.sheet('none') || window.vellum.doc.sheet('none').deleted, null, { timeout: 15000 });
  assert.deepStrictEqual(await shown(d), before, 'one step of Undo takes both away');

  // 2. A set of two pages of different shapes and scales, with a trace over each.
  await d.app(async () => {
    const a = window.vellum, S = window.VL.sheets, W = window.VL.pages;
    const c = document.createElement('canvas');
    c.width = 110; c.height = 85;
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 110, 85); g.strokeRect(20, 20, 60, 40);
    const png = await new Promise((r) => c.toBlob(r, 'image/png'));
    const pages = [{ id: 'pg1', w: 11, h: 8.5 }, { id: 'pg2', w: 8.5, h: 11, k: 48 }];
    const set = S.make({ id: 'set', number: 'Q', kind: 'prints', name: 'Two pages', x: 0, y: 1400, w: 900, h: 696, placed: true,
      window: W.windowOf(pages[0], 900 / 696), set: { name: 'Two pages', at: 0, pages } });
    a.doc.change('Prints', (tx) => {
      tx.put('sheets', set);
      for (const p of pages) window.VL.prints.store(a, tx, 'set', p.id, [['-t', png], ['-s', png], ['', png]]);
      pages.forEach((p, i) => tx.put('sheets', S.make({ id: `t${i + 1}`, number: `Q${i + 1}`, name: `Trace over page ${i + 1}`, kind: 'sketch', paper: 'trace',
        opacity: 0.35, x: set.x, y: set.y, w: set.w, h: set.h, z: 5 + i, liesOn: 'set', page: p.id, placed: true, window: W.windowOf(p, set.w / set.h) })));
      tx.put('items', { id: 'line1', sheet: 't1', kind: 'line', a: [2, 2], b: [6, 4] });
      tx.put('items', { id: 'line2', sheet: 't2', kind: 'line', a: [48, 48], b: [200, 300] });
    });
    a.session.set({ sheet: 't1', items: [] });
    a.board.fit([a.doc.sheet('set')]);
  });
  await wait(d, 600);
  let ids = await shown(d);
  assert.ok(ids.includes('t1') && !ids.includes('t2'), `only the trace of page 1 shows: ${ids}`);
  await shot(d, '2_page_one');

  // moved on page 1: both traces go with the set, the hidden one too
  await d.app(() => { const a = window.vellum; a.setSheet('Move the set', a.doc.sheet('t1'), { x: 300, y: 1500 }); });
  for (const id of ['set', 't1', 't2']) { const s = await sheet(d, id); assert.deepStrictEqual([s.x, s.y], [300, 1500], id); }

  // turned: the trace of page 2 comes up in the set's place and window, and is the sheet in use
  await run(d, 'prints.next');
  await d.page.waitForFunction(() => window.vellum.doc.sheet('set').set.at === 1, null, { timeout: 15000 });
  await d.page.waitForFunction(() => window.vellum.session.get().sheet === 't2', null, { timeout: 15000 });
  let [set, t2] = [await sheet(d, 'set'), await sheet(d, 't2')];
  assert.deepStrictEqual([t2.x, t2.y, t2.w, t2.h], [set.x, set.y, set.w, set.h], 'the trace lies on the set');
  assert.deepStrictEqual(t2.window, set.window, 'and shows the same inches');
  assert.ok(Math.abs(set.window.h - 11 * 48) < 1e-6, `the window is page 2 at its scale: ${JSON.stringify(set.window)}`);
  ids = await shown(d);
  assert.ok(ids.includes('t2') && !ids.includes('t1'), `now only the trace of page 2 shows: ${ids}`);
  await d.app(() => window.vellum.board.fit([window.vellum.doc.sheet('set')]));
  await wait(d, 600);
  const [onTrace] = await d.at('t2', [[48, 48]]), [onSet] = await d.at('set', [[48, 48]]);
  assert.ok(Math.hypot(onTrace[0] - onSet[0], onTrace[1] - onSet[1]) < 0.5, `a point of the trace is over the same point of the page: ${onTrace} ${onSet}`);
  await shot(d, '3_page_two');

  // turned back: the trace of page 1 is where the set is now, with page 1's window
  await run(d, 'prints.back');
  await d.page.waitForFunction(() => window.vellum.doc.sheet('set').set.at === 0, null, { timeout: 15000 });
  await d.page.waitForFunction(() => window.vellum.session.get().sheet === 't1', null, { timeout: 15000 });
  const t1 = await sheet(d, 't1');
  set = await sheet(d, 'set');
  assert.deepStrictEqual([t1.x, t1.y], [300, 1500]);
  assert.deepStrictEqual(t1.window, set.window);
  assert.ok(Math.abs(set.window.w - Math.max(11, 8.5 * 900 / 696)) < 1e-6, `page 1 is at paper size: ${JSON.stringify(set.window)}`);
  assert.deepStrictEqual(await d.app(() => window.vellum.doc.items('t1').map((i) => [i.id, i.a, i.b])), [['line1', [2, 2], [6, 4]]], 'its line is as it was');
  ids = await shown(d);
  assert.ok(ids.includes('t1') && !ids.includes('t2'), `${ids}`);
  await wait(d, 400);
  await shot(d, '4_back');
  await d.done();
});
