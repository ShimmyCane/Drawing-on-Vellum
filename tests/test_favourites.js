// The favourites on a sheet's bar: what is noted after a click, what is chosen, where it lies. Run: node --test tests/test_favourites.js
const { test } = require('node:test'), assert = require('node:assert');
const V = {};
for (const f of ['core/sheets', 'state/usage', 'state/commands', 'board/camera']) Object.assign(V, require(`../js/${f}.js`));
globalThis.VL = Object.assign(globalThis.VL || {}, V);
const F = require('../js/features/favourites.js').favouriteRules || globalThis.VL.favouriteRules;

const tracker = () => {
  const clock = { t: new Date(2026, 0, 5, 9).getTime() }, u = V.createUsage({ now: () => clock.t });
  u.open('dev1', []);
  return { u, clock, after: (command, wait) => { u.clicked(); clock.t += wait || 500; u.count(command); } };
};

test('the first command soon after a click is noted, and nothing else', () => {
  const { u, clock, after } = tracker();
  after('sheet.duplicate');
  u.count('sheet.name'); // the second command
  after('sheet.name', 11000); // too late
  after('sheet.fold'); // always on the bar
  after('app.undo');
  after('tool:rect'); // a tool, and it ends the wait
  u.count('sheet.archive');
  u.clicked(); u.count('tool:pencil', 'pick'); u.count('sheet.archive');
  clock.t += 1;
  after('look.full'); after('look.full');
  assert.deepStrictEqual(u.after(60), ['look.full', 'sheet.duplicate']);
  assert.ok(u.report(30).every((r) => !r.command.startsWith('after:')), 'not listed under What I use');
  u.clear();
  assert.deepStrictEqual(u.after(60), []);
});
test('with counting off nothing is noted', () => {
  const u = V.createUsage();
  u.open('', []); u.clicked(); u.count('sheet.duplicate');
  assert.deepStrictEqual(u.after(0), []);
});
test('favourites come first, the fixed ones fill up, and hide and show share a place', () => {
  const all = () => true;
  assert.deepStrictEqual(F.choose([], (id) => id !== 'sheet.show', F.MOST), ['sheet.hide', 'sheet.quickname', 'sheet.duplicate', 'look.full']);
  assert.deepStrictEqual(F.choose(['sheet.archive', 'look.full'], (id) => id !== 'sheet.show', 4), ['sheet.archive', 'look.full', 'sheet.hide', 'sheet.quickname']);
  assert.deepStrictEqual(F.choose(['sheet.hide'], (id) => id !== 'sheet.hide', 2), ['sheet.show', 'sheet.quickname']);
  assert.strictEqual(new Set(F.choose(['sheet.hide', 'sheet.show'], all, 4)).size, 4);
});
test('the places lie left of the arrow, fewer on a narrow sheet, and a finger finds them', () => {
  const C = V.camera, sheet = V.sheets.make({ id: 'a', kind: 'sketch', x: 0, y: 0, w: 640, h: 460 }), c = { x: 0, y: 0, zoom: 1 };
  const f = C.frame(c, sheet, 1, false), slots = C.quickSlots(f, 4);
  assert.strictEqual(slots.length, 4);
  assert.ok(slots.every((s) => s.w >= 44) && slots[3].x + slots[3].w <= f.x + f.w - C.foldWide(f));
  assert.strictEqual(C.quickSlots(C.frame({ x: 0, y: 0, zoom: 0.4 }, sheet, 1, false), 4).length, 1);
  assert.strictEqual(C.quickSlots(C.frame({ x: 0, y: 0, zoom: 0.2 }, sheet, 1, false), 4).length, 0);
  const at = (x, y, quick) => C.hit([sheet], [x, y], c, 1, false, quick).part, quick = { ids: new Set(['a']), n: 4 };
  assert.strictEqual(at(slots[1].x + 22, 10, quick), 'quick');
  assert.strictEqual(at(slots[1].x + 22, -5, quick), 'quick', 'as tall as a finger, above the bar');
  assert.strictEqual(at(slots[1].x + 22, 10), 'bar', 'only the sheet in use has them');
  assert.strictEqual(at(f.x + f.w - 10, 10, quick), 'fold');
  assert.strictEqual(at(20, 10, quick), 'bar');
});
