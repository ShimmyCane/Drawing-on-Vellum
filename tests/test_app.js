// What every part is given: app.model and the sheet in use. Run: node tests/test_app.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/state/app.js');
require('../js/state/document.js'); require('../js/state/session.js'); require('../js/state/usage.js'); require('../js/state/commands.js');
require('../js/core/sheets.js'); require('../js/core/model.js');
const op = (id, seq, o) => ({ id, seq, status: 'accepted', rev: 1, author: 'me', op: Object.assign({ op: 'add', id: `part-${id}`, shape: 'box', center: [0, 0, 0], size: [1, 1, 1] }, o) });
function made() {
  let t = Date.parse('2026-01-01T00:00:00Z');
  const app = V.createApp({ now: () => new Date(t += 1000).toISOString() }), { doc } = app;
  doc.open({ id: 'p1', name: 'Test' }, { sheets: [Object.assign(V.sheets.make({ number: 'A' }), { id: 's1', project: 'p1' })], ops: [op('e1', 1)] });
  let reads = 0;
  const all = doc.all;
  doc.all = (table) => { if (table === 'ops') reads++; return all(table); };
  return { app, doc, reads: () => reads };
}
test('the model is worked out once until an op changes', () => {
  const { app, doc, reads } = made();
  const m = app.model();
  assert.strictEqual(m.model.parts.length, 1);
  const n = reads();
  for (let i = 0; i < 20; i++) assert.strictEqual(app.model(), m);
  assert.strictEqual(reads(), n, 'no change: the ops are not read again');
  doc.change('Add', (tx) => tx.put('items', { id: 'a', sheet: 's1', kind: 'ink', pts: [[0, 0]] }));
  assert.strictEqual(app.model(), m, 'an item alone gives the same model');
  assert.strictEqual(reads(), n + 1); app.model(); assert.strictEqual(reads(), n + 1);
  doc.change('Add a part', (tx) => tx.put('ops', op('e2', 2)));
  const m2 = app.model();
  assert.notStrictEqual(m2, m); assert.strictEqual(m2.model.parts.length, 2);
  assert.strictEqual(app.model(0).model.parts.length, 0, 'at a version');
  doc.undo(); assert.strictEqual(app.model().model.parts.length, 1, 'Undo of an op gives the model before');
});
test('opening another project starts the models again', () => {
  const { app, doc } = made();
  const m = app.model();
  doc.open({ id: 'p2' }, { ops: [] });
  assert.notStrictEqual(app.model(), m); assert.strictEqual(app.model().model.parts.length, 0);
});
test('the sheet in use, and what is picked', () => {
  const { app } = made();
  assert.strictEqual(app.sheet(), null); assert.strictEqual(app.picked().kind, null);
  app.session.set({ sheet: 's1' });
  assert.strictEqual(app.sheet().id, 's1'); assert.strictEqual(app.picked().kind, 'sheet');
});
