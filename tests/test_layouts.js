// Saved layouts: what is kept, and where the sheets go back to. node tests/test_layouts.js
const assert = require('assert');
const V = require('../js/core/layouts.js');
const t = (name, fn) => { fn(); console.log('ok', name); };
const sheet = (id, x, more) => Object.assign({ id, x, y: 0, w: 640, h: 460, z: 1, window: { u0: 0, v0: 0, w: 64, h: 46 } }, more);
const apply = (list, changes) => list.map((s) => Object.assign({}, s, Object.fromEntries(changes).hasOwnProperty(s.id) ? Object.fromEntries(changes)[s.id] : null));

t('a layout puts moved sheets back and lifts what was not stacked then', () => {
  const list = [sheet('a', 0), sheet('b', 700)], layout = V.layouts.snapshot(list, 'now');
  const moved = [sheet('a', 90), sheet('b', 90, { liesOn: 'a', opacity: 0.35, z: 3 })];
  const back = apply(moved, V.layouts.restore(moved, layout));
  assert.deepStrictEqual(back.map((s) => [s.x, s.liesOn || null, s.opacity || null]), [[0, null, null], [700, null, null]]);
  assert.deepStrictEqual(V.layouts.restore(back, layout), []);
});
t('sheets made since float underneath, and overlays stay on their sheet', () => {
  const layout = V.layouts.snapshot([sheet('a', 100)], 'now');
  const list = [sheet('a', 500), sheet('new', 0), sheet('over', 500, { liesOn: 'a' })];
  const back = apply(list, V.layouts.restore(list, layout));
  assert.ok(back[1].y >= 460 && back[1].x === 100, 'under the layout');
  assert.deepStrictEqual([back[2].x, back[2].y, back[2].liesOn], [100, 0, 'a']);
});
t('archived sheets stay away, and there are three slots', () => {
  const layout = V.layouts.snapshot([sheet('a', 0), sheet('b', 700)], 'now');
  assert.deepStrictEqual(V.layouts.restore([sheet('a', 0), sheet('b', 9, { archived: true })], layout), []);
  assert.strictEqual(V.layouts.slots({}).length, 3);
});
t('a layout with no sheets list moves nothing', () => {
  const list = [sheet('a', 0)];
  for (const layout of [null, {}, { at: 'now' }]) assert.deepStrictEqual(V.layouts.restore(list, layout), []);
  assert.deepStrictEqual(V.layouts.restore([], V.layouts.snapshot([], 'now')), []);
});
