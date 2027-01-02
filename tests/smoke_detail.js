// Simpler walls far away (a trial under Settings, off at first): a plan with a stud wall, seen from far and from close.
// Run: node tests/smoke_detail.js [screenshot dir]
const assert = require('assert');
const { run } = require('./page.js'), { sheet } = require('./smoke_tools.js');

run('detail', async ({ open, shot }) => {
  const d = await open({ size: 'pc' });
  // a made-up 16 ft wall with one window, as core/wall.js lays it out; the levels asked for are noted
  await d.app(() => {
    const { VL: V, vellum: v } = window, p = v.doc.project().id,
      ops = V.wall.layout({ id: 'dw', length: 192, height: 97.125, openings: [{ from: 60, width: 36, sill: 44.5, head: 82.5 }] });
    v.doc.change('Parts', (tx) => {
      for (const o of v.doc.all('ops')) tx.put('ops', Object.assign({}, o, { deleted: true }));
      ops.forEach((op, i) => tx.put('ops', { id: V.uid('o'), project: p, seq: 900 + i, status: 'accepted', rev: 1, batch: 'd', author: 'user', op: Object.assign({ op: 'add' }, op) }));
    });
    const was = V.detail.simplify;
    window.levels = [];
    V.detail.simplify = (m, lvl, keep) => (window.levels.push(lvl), was(m, lvl, keep));
  });
  const id = await sheet(d, 'select', { kind: 'plan', number: 'A1', name: 'Plan', model: true, cut: { at: 48 }, placed: true, window: { u0: -1000, v0: -700, w: 2000, h: 1400 } });
  const seen = async (win) => {
    await d.app(([s, w]) => { const v = window.vellum; window.levels = []; v.doc.change('Window', (tx) => tx.patch('sheets', s, { window: w })); v.board.redraw(); }, [id, win]);
    await d.page.waitForTimeout(500);
    return d.app(() => window.levels.slice());
  };
  assert.deepStrictEqual(await seen({ u0: -1000, v0: -700, w: 2000, h: 1400 }), [], 'off at first: nothing is simplified');
  await d.app(() => window.vellum.ui.keep('zoomDetail', true));
  const far = await seen({ u0: -1001, v0: -700, w: 2000, h: 1400 });
  assert.ok(far.includes('far'), `far away the wall is a mass: ${far}`);
  await shot(d, 'far');
  const close = await seen({ u0: -60, v0: -42, w: 120, h: 84 });
  assert.ok(close.length && !close.includes('far') && !close.includes('middle'), `close up every stud: ${close}`);
  await shot(d, 'close');
  const mid = await d.app(() => VL.detail.simplify(window.vellum.model().model, 'middle').parts.filter((q) => q.mass).length);
  assert.strictEqual(mid, 4, 'in between, the wall is split round its window: each side, under it and over it');
  await d.app(() => window.vellum.ui.keep('zoomDetail', false));
  await d.done();
});
