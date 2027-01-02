// "Keep what I leave": proposals still open when the sheets go out again are accepted first. Run: node tests/test_accept_parts.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/state/app.js');
for (const f of ['state/document', 'state/session', 'state/usage', 'state/commands', 'core/sheets', 'core/model', 'core/package', 'core/ask']) require(`../js/${f}.js`);
require('../js/features/ai.js');

const box = (id, z) => ({ op: 'add', id, shape: 'box', name: id, color: 'wood', center: [0, 0, z], size: [16, 6, 1], strokes: ['i1'] });
const entry = (id, seq, op, status, rev) => ({ id, seq, status, rev: rev === undefined ? null : rev, batch: 'b1', author: 'ai', op });
function made(ops) {
  let t = Date.parse('2026-01-01T00:00:00Z');
  const app = V.createApp({ now: () => new Date(t += 1000).toISOString() }), prefs = {}, said = [];
  app.ui = { pref: (k, other) => (k in prefs ? prefs[k] : other), keep: (k, v) => { prefs[k] = v; }, toast: (x) => said.push(x), refresh() {}, fail: (e) => { throw e; } };
  app.usage.open('dev', []);
  app.doc.open({ id: 'p1', name: 'Test' }, {
    sheets: [Object.assign(V.sheets.make({ number: 'A', kind: 'plan' }), { id: 's1', project: 'p1' })],
    items: [{ id: 'i1', sheet: 's1', kind: 'ink', pts: [[0, 0], [10, 0], [20, 0]] }],
    ops: ops || [entry('e1', 1, box('shelf-a', 30), 'proposed'), entry('e2', 2, box('shelf-b', 40), 'proposed'), entry('e3', 3, box('shelf-c', 50), 'rejected')],
  });
  let copied = null;
  Object.defineProperty(globalThis, 'navigator', { value: { clipboard: { writeText: async (x) => { copied = x; } } }, configurable: true });
  return { app, prefs, said, copied: () => copied, status: () => app.doc.all('ops').map((e) => [e.id, e.status, e.rev]) };
}
const copy = async (app) => { app.run('ai.copy'); await new Promise((r) => setTimeout(r, 0)); };

test('off at first: copying leaves the proposals as they are', async () => {
  const { app, status, said } = made();
  await copy(app);
  assert.deepStrictEqual(status(), [['e1', 'proposed', null], ['e2', 'proposed', null], ['e3', 'rejected', null]]);
  assert.ok(/^Copied A/.test(said.pop()));
});

test('on: copying accepts what was left, as one version, and fades its lines; turned down stays down', async () => {
  const { app, status, said, copied } = made();
  app.run('ai.keep');
  assert.strictEqual(app.ui.pref('keepLeft'), true);
  await copy(app);
  assert.deepStrictEqual(status(), [['e1', 'accepted', 1], ['e2', 'accepted', 1], ['e3', 'rejected', null]]);
  assert.strictEqual(app.doc.item('i1').built, true, 'the line they came from fades');
  assert.ok(/^Kept 2 proposals as version 1\. Copied A/.test(said.pop()), 'it says so');
  assert.ok(copied().includes('shelf-a'), 'the copy still holds the parts');
  app.doc.undo();
  assert.deepStrictEqual(status().slice(0, 2), [['e1', 'proposed', null], ['e2', 'proposed', null]], 'one Undo takes it back');
});

test('on, with nothing open: copying only copies', async () => {
  const { app, status, said } = made([entry('e1', 1, box('shelf-a', 30), 'accepted', 1)]);
  app.run('ai.keep');
  await copy(app);
  assert.deepStrictEqual(status(), [['e1', 'accepted', 1]]);
  assert.ok(/^Copied A/.test(said.pop()));
});

test('a proposal that no longer builds stays a proposal', async () => {
  const { app, status } = made([entry('e1', 1, box('shelf-a', 30), 'proposed'), entry('e2', 2, { op: 'modify', id: 'nothing-here', set: { color: 'blue' } }, 'proposed')]);
  app.run('ai.keep');
  await copy(app);
  assert.deepStrictEqual(status(), [['e1', 'accepted', 1], ['e2', 'proposed', null]]);
});

test('the setting can be turned off again, and has help words', () => {
  const { app } = made(), c = V.commands.get('ai.keep');
  assert.ok(c.help.length > 20 && c.name);
  app.run('ai.keep'); assert.strictEqual(c.active(app), true);
  app.run('ai.keep'); assert.strictEqual(c.active(app), false);
});
