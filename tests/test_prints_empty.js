// A print set with no pages: nothing in features/prints.js throws, and what needs a page is not offered.
// Run: node --test tests/test_prints_empty.js
const { test } = require('node:test'), assert = require('node:assert');
globalThis.window = globalThis;
for (const f of ['core/records', 'core/numbers', 'core/sheets', 'board/pages', 'state/commands']) require(`../js/${f}.js`);
require('../js/features/prints.js');
const V = globalThis.VL, S = V.sheets;

// Just enough of the app for prints.js: sheets, a change with put and patch, a session, a toast.
function fakeApp(sheets) {
  const all = new Map(sheets.map((s) => [s.id, s])), items = [], toasts = [], failed = [];
  let now = { sheet: sheets[0].id, items: [], mode: null };
  const tx = {
    put(table, r) { if (table === 'sheets') all.set(r.id, r); else items.push(r); },
    patch(table, id, f) { if (table === 'sheets') all.set(id, Object.assign({}, all.get(id), f)); },
    items: (id) => items.filter((i) => i.sheet === id),
  };
  const doc = {
    sheets: () => [...all.values()],
    shown: () => [...all.values()].filter((s) => !s.deleted && !s.archived),
    sheet: (id) => all.get(id),
    items: (id) => items.filter((i) => i.sheet === id),
    change: (name, fn) => fn(tx),
  };
  return {
    doc, toasts, failed, items,
    sheet: () => all.get(now.sheet) || null,
    session: { get: () => now, set: (f) => { now = Object.assign({}, now, f); }, on() {} },
    data: { media: { get: async () => null, put: (blob, o) => ({ id: o.id || V.uid('m') }) } },
    board: { mark() {}, fit() {} },
    toast: (t) => toasts.push(t),
    fail: (e) => failed.push(e),
  };
}
const emptySet = () => S.make({ id: 'e', kind: 'prints', number: 'C', w: 900, h: 600, set: { name: 'Empty', at: 0, pages: [] } });
const prints = () => V.commands.list().filter((c) => c.id.startsWith('prints.'));

test('an empty set in use: every when and every option answers without throwing', () => {
  const app = fakeApp([emptySet()]);
  for (const c of prints()) {
    assert.doesNotThrow(() => c.when && c.when(app), c.id);
    assert.doesNotThrow(() => c.options && c.options(app), `${c.id} options`);
  }
  const offered = prints().filter((c) => V.commands.can(app, c.id)).map((c) => c.id);
  assert.deepStrictEqual(offered, [], 'with no page, nothing to turn, trace, snip, pull or scale');
});
test('an empty set: running each command, drawing on it and snipping it throw nothing and change nothing', async () => {
  const app = fakeApp([emptySet()]), before = app.doc.sheets().length;
  for (const c of prints()) if (c.run) await Promise.resolve(c.run(app));
  assert.doesNotThrow(() => V.prints.flip(app, 1));
  assert.deepStrictEqual(V.pages.turn(app.doc.sheets(), app.sheet(), 1), [], 'nothing to turn to');
  assert.deepStrictEqual(V.pages.traced(app.doc.sheets(), app.sheet(), () => true), []);
  assert.doesNotThrow(() => V.prints.scale(app, 48));
  assert.strictEqual(V.prints.trace(app, app.sheet()), null);
  const feature = V.commands.features().find((f) => f.id === 'prints');
  const pencil = { group: 'draw' };
  assert.deepStrictEqual(feature.onto(app, app.sheet(), [1, 1], pencil, true), { sheet: app.sheet() }, 'draws on the set itself');
  assert.deepStrictEqual(feature.onto(app, app.sheet(), [1, 1], pencil, false), { sheet: app.sheet() });
  app.session.set({ mode: 'snip' });
  assert.strictEqual(feature.grab(app, [1, 1], { sheet: app.sheet(), part: 'body' }), null, 'no box to drag on no page');
  assert.strictEqual(app.doc.sheets().length, before);
  assert.deepStrictEqual(app.failed, []);
});
test('a trace over a set that lost its pages: the commands still answer', () => {
  const set = emptySet(), t = S.make({ id: 't', kind: 'sketch', liesOn: 'e', page: 'gone' });
  const app = fakeApp([t, set]);
  for (const c of prints()) assert.doesNotThrow(() => { if (V.commands.can(app, c.id) && c.options) c.options(app); }, c.id);
  assert.deepStrictEqual(prints().filter((c) => V.commands.can(app, c.id)).map((c) => c.id), []);
});
test('a set with one page still offers what needs a page', () => {
  const s = S.make({ id: 'o', kind: 'prints', number: 'C', w: 900, h: 600, set: { name: 'One', at: 0, pages: [{ id: 'p1', w: 36, h: 24 }] } });
  const app = fakeApp([s]);
  assert.deepStrictEqual(prints().filter((c) => V.commands.can(app, c.id)).map((c) => c.id).sort(), ['prints.pull', 'prints.scale', 'prints.snip', 'prints.trace']);
  const t = V.prints.trace(app, s);
  assert.strictEqual(t.page, 'p1');
});
