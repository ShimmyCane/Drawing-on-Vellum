// Undo and Redo on the real document: the limit, Redo after a new change, many records in one step, a project opened,
// drags, changes left out of Undo, and work that arrives from another device in between. Run: node tests/test_undo.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/state/document.js');
require('../js/core/sheets.js');
function made(id) {
  let t = Date.parse('2026-01-01T00:00:00Z');
  const doc = V.createDocument({ now: () => new Date(t += 1000).toISOString() });
  open(doc, id || 'p1');
  return doc;
}
const open = (doc, id) => doc.open({ id, name: 'Test' }, { sheets: [Object.assign(V.sheets.make({ number: 'A' }), { id: 's1', project: id, updated: '2025-01-01T00:00:00Z' })] });
const line = (id, more) => Object.assign({ id, sheet: 's1', kind: 'ink', pts: [[0, 0]] }, more);
const ids = (doc) => doc.items('s1').map((i) => i.id).sort();
const theirs = (doc, table, id, fields) => Object.assign({}, doc.raw(table, id), fields, { updated: '2030-01-01T00:00:00Z' });

test('200 steps at most: the oldest goes first', () => {
  const doc = made();
  for (let i = 0; i < 205; i++) doc.change(`Line ${i}`, (tx) => tx.put('items', line(`i${i}`)));
  const names = [];
  for (let n; (n = doc.undo());) names.push(n);
  assert.strictEqual(names.length, 200);
  assert.deepStrictEqual([names[0], names[199]], ['Line 204', 'Line 5']);
  assert.deepStrictEqual(ids(doc), ['i0', 'i1', 'i2', 'i3', 'i4'], 'the five oldest lines cannot be taken back, and stay');
  for (let i = 0; i < 200; i++) doc.redo();
  assert.strictEqual(doc.items('s1').length, 205);
  assert.strictEqual(doc.canRedo(), '');
});
test('a new change after Undo: Redo has nothing left', () => {
  const doc = made();
  doc.change('One', (tx) => tx.put('items', line('a')));
  doc.change('Two', (tx) => tx.put('items', line('b')));
  doc.undo(); doc.undo();
  assert.strictEqual(doc.canRedo(), 'One');
  doc.change('Three', (tx) => tx.put('items', line('c')));
  assert.strictEqual(doc.canRedo(), ''); assert.strictEqual(doc.redo(), null);
  assert.deepStrictEqual(ids(doc), ['c']);
  doc.change('Quiet', (tx) => tx.patch('sheets', 's1', { folded: true }), { undo: false });
  doc.undo();
  assert.strictEqual(doc.canRedo(), 'Three');
  doc.change('Quiet', (tx) => tx.patch('sheets', 's1', { folded: false }), { undo: false });
  assert.strictEqual(doc.canRedo(), 'Three', 'a change left out of Undo leaves Redo as it is');
});
test('one step of put, patch and remove on many records: taken back and done again whole', () => {
  const doc = made(), n = 500;
  doc.change('Add', (tx) => { for (let i = 0; i < n; i++) tx.put('items', line(`i${i}`, { z: i })); });
  doc.change('Many', (tx) => {
    for (let i = 0; i < n; i++) if (i % 3 === 0) tx.remove('items', `i${i}`); else tx.patch('items', `i${i}`, { z: -i, pen: 'hb' });
    for (let i = 0; i < 100; i++) tx.put('items', line(`new${i}`));
    tx.patch('sheets', 's1', { name: 'Porch' });
  });
  const after = JSON.stringify(doc.items('s1').map((r) => [r.id, r.z, r.pen]));
  assert.strictEqual(doc.undo(), 'Many');
  assert.strictEqual(doc.items('s1').length, n);
  assert.ok(doc.items('s1').every((r, i) => r.z === i && r.pen === undefined), 'every record as it was');
  assert.strictEqual(doc.raw('items', 'new5').deleted, true, 'what the step made is gone, as a deletion to send');
  assert.strictEqual(doc.sheet('s1').name, '');
  assert.strictEqual(doc.redo(), 'Many');
  assert.strictEqual(JSON.stringify(doc.items('s1').map((r) => [r.id, r.z, r.pen])), after);
  assert.strictEqual(doc.sheet('s1').name, 'Porch');
});
test('each Undo and Redo is told, with what it changed, and a later time than before', () => {
  const doc = made(), heard = [];
  doc.change('Add', (tx) => tx.put('items', line('a')));
  doc.on('change', (e) => heard.push([e.source, e.changes.length, e.changes[0].after.updated > e.changes[0].before.updated]));
  doc.undo(); doc.redo();
  assert.deepStrictEqual(heard, [['undo', 1, true], ['redo', 1, true]]);
});
test('a project opened: nothing of the last one can be undone or redone', () => {
  const doc = made();
  doc.change('One', (tx) => tx.put('items', line('a')));
  doc.change('Two', (tx) => tx.put('items', line('b')));
  doc.undo();
  open(doc, 'p2');
  assert.deepStrictEqual([doc.canUndo(), doc.canRedo(), doc.undo(), doc.redo()], ['', '', null, null]);
  assert.deepStrictEqual(ids(doc), []);
  doc.change('There', (tx) => tx.put('items', line('c')));
  open(doc, 'p1');
  assert.strictEqual(doc.canUndo(), '', 'coming back brings no steps either');
});
test('drags: the same key joins, another key or any change between starts a new step', () => {
  const doc = made();
  doc.change('Add', (tx) => tx.put('items', line('a', { z: 0 })));
  for (const z of [1, 2, 3]) doc.change('Move', (tx) => tx.patch('items', 'a', { z }), { join: 'd1' });
  for (const z of [4, 5]) doc.change('Move', (tx) => tx.patch('items', 'a', { z }), { join: 'd2' });
  doc.change('Move', (tx) => tx.patch('items', 'a', { z: 6 }), { join: 'd2' });
  doc.change('Name', (tx) => tx.patch('sheets', 's1', { name: 'Porch' }));
  doc.change('Move', (tx) => tx.patch('items', 'a', { z: 7 }), { join: 'd2' });
  const back = [];
  for (let i = 0; i < 4; i++) { doc.undo(); back.push(doc.item('a').z); }
  assert.deepStrictEqual(back, [6, 6, 3, 0]);
  doc.change('Move', (tx) => tx.patch('items', 'b-none', { z: 1 }), { join: 'd3' });
  assert.strictEqual(doc.canUndo(), 'Add', 'a drag that changed nothing is no step');
});
test('a join step keeps what came first and what came last, over several records', () => {
  const doc = made();
  doc.change('Add', (tx) => { tx.put('items', line('a', { z: 0 })); tx.put('items', line('b', { z: 0 })); });
  doc.change('Move', (tx) => tx.patch('items', 'a', { z: 1 }), { join: 'k' });
  doc.change('Move', (tx) => { tx.patch('items', 'a', { z: 2 }); tx.patch('items', 'b', { z: 2 }); }, { join: 'k' });
  doc.change('Move', (tx) => tx.put('items', line('c')), { join: 'k' });
  doc.undo();
  assert.deepStrictEqual([doc.item('a').z, doc.item('b').z, doc.item('c')], [0, 0, null]);
  doc.redo();
  assert.deepStrictEqual([doc.item('a').z, doc.item('b').z, !!doc.item('c')], [2, 2, true]);
});
test('a change left out of Undo, between two that are in it: Undo steps over it', () => {
  const doc = made();
  doc.change('Add', (tx) => tx.put('items', line('a')));
  doc.change('Fold', (tx) => tx.patch('sheets', 's1', { folded: true }), { undo: false });
  doc.change('Add', (tx) => tx.put('items', line('b')));
  assert.strictEqual(doc.undo(), 'Add'); assert.strictEqual(doc.undo(), 'Add'); assert.strictEqual(doc.undo(), null);
  assert.deepStrictEqual([ids(doc), doc.sheet('s1').folded], [[], true], 'the fold stays');
});
test('a change left out of Undo on the same record: Undo takes back only what its step changed', () => {
  const doc = made();
  doc.change('Name', (tx) => tx.patch('sheets', 's1', { name: 'Porch' }));
  doc.change('Fold', (tx) => tx.patch('sheets', 's1', { folded: true }), { undo: false });
  doc.change('Turn the view', (tx) => tx.patch('sheets', 's1', { camera: { theta: 1 } }), { undo: false });
  assert.strictEqual(doc.undo(), 'Name');
  assert.deepStrictEqual([doc.sheet('s1').name, doc.sheet('s1').folded, doc.sheet('s1').camera], ['', true, { theta: 1 }]);
  assert.strictEqual(doc.redo(), 'Name');
  assert.deepStrictEqual([doc.sheet('s1').name, doc.sheet('s1').folded, doc.sheet('s1').camera], ['Porch', true, { theta: 1 }]);
  doc.change('Clear', (tx) => tx.patch('sheets', 's1', { name: null }));
  doc.change('Fold', (tx) => tx.patch('sheets', 's1', { folded: false }), { undo: false });
  doc.undo();
  assert.deepStrictEqual([doc.sheet('s1').name, doc.sheet('s1').folded], ['Porch', false], 'a field taken away comes back');
  doc.redo();
  assert.ok(!('name' in doc.sheet('s1')), 'and goes again');
});
test('work from another device between a change and its Undo: Undo does not take it back', () => {
  const doc = made();
  doc.change('Add', (tx) => tx.put('items', line('a', { z: 0 })));
  doc.change('Both', (tx) => { tx.patch('items', 'a', { z: 1 }); tx.patch('sheets', 's1', { name: 'Porch' }); });
  assert.strictEqual(doc.receive('items', [theirs(doc, 'items', 'a', { z: 9 })]).length, 1);
  assert.strictEqual(doc.undo(), 'Both', 'what is left of the step');
  assert.deepStrictEqual([doc.item('a').z, doc.sheet('s1').name], [9, ''], 'their line stays; the name goes back');
  assert.strictEqual(doc.redo(), 'Both');
  assert.deepStrictEqual([doc.item('a').z, doc.sheet('s1').name], [9, 'Porch']);
});
test('a step all of whose records were changed elsewhere is no step: Undo goes to the one before', () => {
  // What happens today: the step is emptied, and Undo (and its name) moves to the last step that still has something.
  const doc = made();
  doc.change('Line', (tx) => tx.put('items', line('mine')));
  doc.change('Name', (tx) => tx.patch('sheets', 's1', { name: 'Porch' }));
  doc.receive('sheets', [theirs(doc, 'sheets', 's1', { name: 'Theirs' })]);
  assert.strictEqual(doc.canUndo(), 'Line');
  assert.strictEqual(doc.undo(), 'Line');
  assert.deepStrictEqual([doc.item('mine'), doc.sheet('s1').name], [null, 'Theirs']);
  assert.strictEqual(doc.redo(), 'Line'); assert.strictEqual(doc.canRedo(), '');
});
test('a deletion from another device, then Undo of a line drawn here: the deletion stands', () => {
  const doc = made();
  doc.change('Line', (tx) => tx.put('items', line('a')));
  doc.change('Move', (tx) => tx.patch('items', 'a', { z: 4 }));
  doc.undo();
  doc.receive('items', [Object.assign(V.records.tombstone('items', doc.raw('items', 'a'), '2030-01-01T00:00:00Z'))]);
  assert.strictEqual(doc.redo(), null, 'Redo has nothing of it');
  assert.strictEqual(doc.undo(), null, 'nor Undo');
  assert.strictEqual(doc.item('a'), null);
});
test('an older copy from elsewhere is not taken, and leaves the steps as they are', () => {
  const doc = made();
  doc.change('Name', (tx) => tx.patch('sheets', 's1', { name: 'Porch' }));
  doc.receive('sheets', [Object.assign({}, doc.sheet('s1'), { name: 'Old', updated: '2020-01-01T00:00:00Z' })]);
  assert.strictEqual(doc.undo(), 'Name'); assert.strictEqual(doc.sheet('s1').name, '');
});
