// The document: one way to change, Undo, and what arrives from another device. Run: node tests/test_document.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/state/document.js');
require('../js/core/sheets.js');
function made() {
  let t = Date.parse('2026-01-01T00:00:00Z');
  const doc = V.createDocument({ now: () => new Date(t += 1000).toISOString() });
  doc.open({ id: 'p1', name: 'Test' }, { sheets: [Object.assign(V.sheets.make({ number: 'A' }), { id: 's1', project: 'p1', updated: '2025-01-01T00:00:00Z' })] });
  return doc;
}
test('a change is one step, and Undo and Redo take it back and again', () => {
  const doc = made();
  doc.change('Add', (tx) => { tx.put('items', { id: 'a', sheet: 's1', kind: 'ink', pts: [[0, 0]] }); tx.put('items', { id: 'b', sheet: 's1', kind: 'ink', pts: [[1, 1]] }); });
  assert.strictEqual(doc.items('s1').length, 2);
  assert.strictEqual(doc.undo(), 'Add'); assert.strictEqual(doc.items('s1').length, 0); assert.ok(doc.raw('items', 'a').deleted);
  assert.strictEqual(doc.redo(), 'Add'); assert.deepStrictEqual(doc.items('s1').map((i) => i.id), ['a', 'b']);
  doc.undo(); doc.redo(); doc.undo();
  assert.strictEqual(doc.items('s1').length, 0); assert.strictEqual(doc.canUndo(), '');
});
test('a drag is one step', () => {
  const doc = made();
  for (const x of [1, 2, 3]) doc.change('Move', (tx) => tx.patch('sheets', 's1', { x }), { join: 'd1' });
  assert.strictEqual(doc.sheet('s1').x, 3); doc.undo(); assert.strictEqual(doc.sheet('s1').x, 0); assert.strictEqual(doc.undo(), null);
  doc.redo(); assert.strictEqual(doc.sheet('s1').x, 3);
});
test('a delete keeps no drawing behind, and can be undone', () => {
  const doc = made();
  doc.change('Add', (tx) => tx.put('items', { id: 'a', sheet: 's1', kind: 'text', text: 'private words' }));
  doc.change('Delete', (tx) => tx.remove('items', 'a'));
  assert.ok(!JSON.stringify(doc.raw('items', 'a')).includes('private'));
  doc.undo(); assert.strictEqual(doc.item('a').text, 'private words');
});
test('a change that fails leaves nothing half done', () => {
  const doc = made();
  assert.throws(() => doc.change('Bad', (tx) => { tx.patch('sheets', 's1', { x: 9 }); tx.put('items', { id: 'z', sheet: 's1', kind: 'ink' }); throw new Error('no'); }));
  assert.strictEqual(doc.sheet('s1').x, 0); assert.strictEqual(doc.item('z'), null); assert.strictEqual(doc.items('s1').length, 0); assert.strictEqual(doc.canUndo(), '');
});
test('the later change wins, and Undo leaves another device its work', () => {
  const doc = made();
  doc.change('Name', (tx) => tx.patch('sheets', 's1', { name: 'Mine' }));
  const old = Object.assign({}, doc.sheet('s1'), { name: 'Old', updated: '2025-06-01T00:00:00Z' });
  assert.strictEqual(doc.receive('sheets', [old]).length, 0); assert.strictEqual(doc.sheet('s1').name, 'Mine');
  doc.receive('sheets', [Object.assign({}, old, { name: 'Theirs', updated: '2027-01-01T00:00:00Z' })]);
  assert.strictEqual(doc.sheet('s1').name, 'Theirs'); assert.strictEqual(doc.undo(), null); assert.strictEqual(doc.sheet('s1').name, 'Theirs');
  doc.change('Name', (tx) => tx.patch('sheets', 's1', { name: 'Mine again' }));
  assert.ok(Date.parse(doc.sheet('s1').updated) > Date.parse('2027-01-01T00:00:00Z'), 'a change always wins over what it changed');
});
test('a record goes to a row and back, and keeps fields it does not know', () => {
  const s = Object.assign({}, made().sheet('s1'), { later: { any: 'thing' } }), row = V.records.toRow('sheets', s);
  assert.deepStrictEqual(Object.keys(row).sort(), ['data', 'deleted', 'id', 'kind', 'name', 'number', 'project_id', 'updated_at']);
  assert.deepStrictEqual(V.records.fromRow('sheets', JSON.parse(JSON.stringify(row))), s);
});
test('a listener that throws does not keep the change from the others', () => {
  const doc = made(), heard = [];
  doc.on('change', () => { throw new Error('painting broke'); }); doc.on('change', (c) => heard.push(c.name));
  const warn = console.warn; console.warn = () => {};
  try { assert.throws(() => doc.change('Name', (tx) => tx.patch('sheets', 's1', { name: 'Porch' })), /painting broke/); } finally { console.warn = warn; }
  assert.deepStrictEqual(heard, ['Name'], 'saving still hears of it');
  assert.strictEqual(doc.sheet('s1').name, 'Porch'); assert.strictEqual(doc.canUndo(), 'Name');
});
test('a patch keeps the record its id', () => {
  const doc = made();
  doc.change('Add', (tx) => tx.put('items', { id: 'i1', sheet: 's1', kind: 'ink', pts: [[0, 0]] }));
  assert.throws(() => doc.change('Move', (tx) => tx.patch('items', 'i1', { id: 'zz', z: 2 })), /id/);
  assert.strictEqual(doc.raw('items', 'zz'), null); assert.strictEqual(doc.item('i1').z, undefined);
  doc.change('Same', (tx) => tx.patch('items', 'i1', Object.assign({}, doc.item('i1'), { z: 3 })));
  assert.strictEqual(doc.item('i1').z, 3, 'its own id may be given');
  doc.undo(); doc.undo(); assert.strictEqual(doc.raw('items', 'zz'), null); assert.strictEqual(doc.items('s1').length, 0);
});
test('after Undo or Redo, a drag with the same key is a step of its own', () => {
  const doc = made();
  doc.change('Move', (tx) => tx.patch('sheets', 's1', { x: 5 }), { join: 'k' });
  doc.change('Name', (tx) => tx.patch('sheets', 's1', { name: 'Porch' }));
  doc.undo();
  doc.change('Move', (tx) => tx.patch('sheets', 's1', { y: 7 }), { join: 'k' });
  doc.undo(); assert.deepStrictEqual([doc.sheet('s1').x, doc.sheet('s1').y], [5, 0], 'one Undo takes back only the second drag');
  doc.redo(); doc.change('Move', (tx) => tx.patch('sheets', 's1', { y: 9 }), { join: 'k' });
  doc.undo(); assert.strictEqual(doc.sheet('s1').y, 7, 'and after Redo too');
  doc.change('Move', (tx) => tx.patch('sheets', 's1', { y: 1 }), { join: 'j' }); doc.change('Move', (tx) => tx.patch('sheets', 's1', { y: 2 }), { join: 'j' });
  doc.undo(); assert.strictEqual(doc.sheet('s1').y, 7, 'a drag with no Undo between is still one step');
});
test('a long drag of many records stays one step and is quick', () => {
  const doc = made(), n = 2000, list = Array.from({ length: n }, (_, i) => ({ id: `i${i}`, sheet: 's1', kind: 'ink', pts: [[0, 0]] }));
  doc.change('Add', (tx) => list.forEach((r) => tx.put('items', r)));
  const t = Date.now();
  for (let x = 1; x <= 30; x++) doc.change('Move', (tx) => list.forEach((r) => tx.patch('items', r.id, { z: x })), { join: 'many' });
  assert.ok(Date.now() - t < 3000, `took ${Date.now() - t} ms`);
  assert.strictEqual(doc.item('i5').z, 30); doc.undo(); assert.strictEqual(doc.item('i5').z, undefined); assert.strictEqual(doc.canUndo(), 'Add');
});
test('a change begun inside another is part of it: one step, one event, the outer name', () => {
  const doc = made(), heard = [];
  doc.on('change', (e) => heard.push([e.name, e.changes.length]));
  const v = doc.version();
  const got = doc.change('Outer', (tx) => {
    tx.patch('sheets', 's1', { name: 'Porch' });
    return doc.change('Inner', (t) => { t.put('items', { id: 'a', sheet: 's1', kind: 'ink', pts: [[0, 0]] }); return 'made'; }, { join: 'x' });
  });
  assert.strictEqual(got, 'made', 'the inner gives its answer to the outer run function');
  assert.deepStrictEqual(heard, [['Outer', 2]]); assert.strictEqual(doc.version(), v + 1);
  assert.strictEqual(doc.canUndo(), 'Outer'); assert.strictEqual(doc.undo(), 'Outer');
  assert.strictEqual(doc.sheet('s1').name, ''); assert.strictEqual(doc.item('a'), null); assert.strictEqual(doc.canUndo(), '');
});
test('when the outer change fails, what the inner one did is put back too', () => {
  const doc = made(), heard = [];
  doc.on('change', (e) => heard.push(e.name));
  assert.throws(() => doc.change('Outer', (tx) => {
    tx.patch('sheets', 's1', { name: 'Porch' });
    doc.change('Inner', (t) => { t.put('items', { id: 'a', sheet: 's1', kind: 'ink' }); t.patch('sheets', 's1', { x: 4 }); });
    doc.change('Quiet inner', (t) => t.put('items', { id: 'b', sheet: 's1', kind: 'ink' }), { undo: false });
    throw new Error('no');
  }), /no/);
  assert.strictEqual(doc.sheet('s1').name, ''); assert.strictEqual(doc.sheet('s1').x, 0);
  assert.strictEqual(doc.raw('items', 'a'), null); assert.strictEqual(doc.raw('items', 'b'), null); assert.strictEqual(doc.items('s1').length, 0);
  assert.strictEqual(doc.canUndo(), ''); assert.deepStrictEqual(heard, []);
  doc.change('After', (tx) => tx.patch('sheets', 's1', { x: 1 }));
  assert.deepStrictEqual(heard, ['After'], 'a change after it is its own again');
});
test('an inner change that fails and is caught leaves the outer edits and none of its own', () => {
  const doc = made(), heard = [];
  doc.on('change', (e) => heard.push(e.changes.map((c) => c.id).sort()));
  doc.change('Outer', (tx) => {
    tx.patch('sheets', 's1', { name: 'Porch' });
    try {
      doc.change('Inner', (t) => {
        t.patch('sheets', 's1', { name: 'Shed', x: 3 }); t.put('items', { id: 'a', sheet: 's1', kind: 'ink' });
        doc.change('Deeper', (d) => d.put('items', { id: 'c', sheet: 's1', kind: 'ink' }));
        throw new Error('inner broke');
      });
    } catch (err) { assert.strictEqual(err.message, 'inner broke', 'the inner error reaches the outer run function'); }
    tx.put('items', { id: 'b', sheet: 's1', kind: 'ink' });
  });
  assert.strictEqual(doc.sheet('s1').name, 'Porch'); assert.strictEqual(doc.sheet('s1').x, 0);
  assert.strictEqual(doc.raw('items', 'a'), null); assert.strictEqual(doc.raw('items', 'c'), null);
  assert.deepStrictEqual(doc.items('s1').map((i) => i.id), ['b']);
  assert.deepStrictEqual(heard, [['b', 's1']]);
  doc.undo(); assert.strictEqual(doc.sheet('s1').name, ''); assert.strictEqual(doc.items('s1').length, 0);
});
test('a listener that changes the document after a change makes a step of its own', () => {
  const doc = made(), heard = [];
  doc.on('change', (e) => { heard.push(e.name); if (e.name === 'Name') doc.change('Follow', (tx) => tx.patch('sheets', 's1', { x: 2 })); });
  doc.change('Name', (tx) => tx.patch('sheets', 's1', { name: 'Porch' }));
  assert.deepStrictEqual(heard, ['Name', 'Follow']);
  assert.strictEqual(doc.undo(), 'Follow'); assert.strictEqual(doc.sheet('s1').name, 'Porch'); assert.strictEqual(doc.sheet('s1').x, 0);
  assert.strictEqual(doc.undo(), 'Name'); assert.strictEqual(doc.sheet('s1').name, '');
});
