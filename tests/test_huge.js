// Very large drawings: a line of 50,000 points, 10,000 items on a sheet, 1,000 sheets, 100,000 letters, a mile of inches
// many times over. The pure parts finish within loose limits (seconds, so a slow machine does not fail them) and never run
// out of stack. Made-up data. Run: node tests/test_huge.js
'use strict';
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/drafting.js');
for (const f of ['select', 'snap', 'dxf', 'units', 'region', 'import_17', 'records', 'sheets', 'views', 'model', 'package', 'definition']) require(`../js/core/${f}.js`);
require('../js/state/example.js'); require('../js/data/vellumfile.js');
const I = V.items, G = V.geo;
// fn within `most` seconds; what it gave.
function within(most, what, fn) {
  const t = Date.now(), out = fn(), took = (Date.now() - t) / 1000;
  assert.ok(took < most, `${what} took ${took} s, more than ${most} s`);
  return out;
}
const finite = (list) => list.every(Number.isFinite);
const numbersIn = (text) => { const l = text.split('\r\n'), out = []; for (let i = 0; i + 1 < l.length; i += 2) if (+l[i] >= 10 && +l[i] <= 59) out.push(Number(l[i + 1])); return out; };
const dxf = (items, version) => V.dxf.write({ sheets: [{ sheet: { number: 'A' }, items }], version }).text;

const long = { id: 'ink', kind: 'ink', pen: 'hb', pts: Array.from({ length: 50000 }, (_, i) => [i / 100, Math.sin(i / 300) * 20, 0.5]) };
test('a line of 50,000 points: its box, nearness, picking, snapping and moving', () => {
  const b = within(5, 'box', () => I.box(long));
  assert.deepStrictEqual([b[0], b[2]], [0, 499.99]);
  assert.ok(within(5, 'near', () => I.near(long, [250, 30])) > 0);
  assert.strictEqual(within(5, 'pick', () => V.select.at([long], [250, Math.sin(25000 / 300) * 20], 0.5)), long);
  assert.strictEqual(within(5, 'box drag', () => V.select.inBox([long], [300, 30], [100, -30])).length, 1);
  within(5, 'snap', () => V.snap.find(V.snap.set([long]), [0.1, 0.1], { r: 1 }));
  assert.strictEqual(within(5, 'move', () => I.transform(long, { du: 1, turn: 0.2, k: 1.5 })).pts.length, 50000);
});
test('a line of 50,000 points: thinned, in even steps, rubbed out, and round as an area', () => {
  assert.ok(within(5, 'thin', () => G.thin(long.pts, 0.01)).length < 50000);
  assert.ok(within(5, 'thin ring', () => G.thinRing(long.pts, 0.01)).length < 50000);
  assert.strictEqual(within(5, 'even', () => G.even(long.pts, 10000)).length, 10001);
  const left = within(5, 'rub', () => G.rub(long.pts, [250, Math.sin(25000 / 300) * 20], 3));
  assert.strictEqual(left.length, 2, 'rubbed through the middle: two pieces');
  within(5, 'area round a point', () => V.region.around([long.pts], [250, 0], { u0: 0, v0: -30, w: 500, h: 60 }));
  within(5, 'loop round a point', () => V.region.loop([long.pts], [250, 0]));
});
test('a line of 50,000 points as a DXF file, both versions, without running out of stack', () => {
  for (const version of ['2000', '12']) {
    const text = within(10, `DXF ${version}`, () => dxf([long], version));
    assert.ok(finite(numbersIn(text)) && text.endsWith('EOF\r\n'));
    assert.ok(numbersIn(text).length > 100000, 'every point is written');
  }
  const ring = Array.from({ length: 50000 }, (_, i) => [10 * Math.cos(i / 50000 * G.TAU), 10 * Math.sin(i / 50000 * G.TAU)]);
  within(10, 'a solid area of 50,000 corners', () => dxf([{ id: 'h', kind: 'hatch', pattern: 'solid', pts: ring }]));
});
test('an area of 200,000 corners: a pattern in it, and a tone', () => {
  const ring = Array.from({ length: 200000 }, (_, i) => [100 * Math.cos(i / 200000 * G.TAU), 100 * Math.sin(i / 200000 * G.TAU)]);
  assert.ok(within(10, 'diagonal lines', () => V.hatches.prims({ id: 'h', kind: 'hatch', pattern: 'gypsum', pts: ring, bare: true }, 0)).length > 10);
  assert.strictEqual(within(10, 'solid', () => V.hatches.prims({ id: 'h', kind: 'hatch', pattern: 'solid', pts: ring, bare: true }, 0)).length, 1);
});

const KINDS = ['line', 'rect', 'circle', 'text', 'poly', 'ink', 'arc', 'dim'];
const sheetful = Array.from({ length: 10000 }, (_, i) => {
  const u = i % 100, v = Math.floor(i / 100);
  return { id: `i${i}`, sheet: 's', kind: KINDS[i % KINDS.length], a: [u, v], b: [u + 0.5, v + 0.5], at: [u, v], w: 0.4, h: 0.4, c: [u, v], r: 0.2, from: 0, to: 2, mode: 'aligned',
    text: `NOTE ${i}`, pts: [[u, v], [u + 0.6, v], [u + 0.6, v + 0.6]] };
});
test('10,000 items on one sheet: their box, a tap, a box drag and snapping', () => {
  assert.ok(finite(within(5, 'bounds', () => I.bounds(sheetful))));
  assert.ok(within(5, 'a tap', () => V.select.at(sheetful, [50.2, 50.2], 0.3)));
  assert.ok(within(5, 'a box drag', () => V.select.inBox(sheetful, [60, 60], [40, 40])).length > 100);
  const set = within(5, 'what can be snapped to', () => V.snap.set(sheetful));
  for (const o of [{ r: 0.5 }, { r: 0.5, last: [40, 40], grid: 1 }, { r: 2, last: [40, 40], ortho: true }]) within(5, 'a snap', () => V.snap.find(set, [50.1, 50.1], o));
});
test('10,000 items on one sheet: as a DXF file, and as words for the AI', () => {
  assert.ok(finite(numbersIn(within(10, 'DXF', () => dxf(sheetful)))));
  const { records } = V.example('birdfeeder'), A = records.sheets.find((s) => s.number === 'A'), list = sheetful.map((it) => Object.assign({}, it, { sheet: A.id }));
  const p = { sheets: records.sheets, items: (id) => (id === A.id ? list : []), words: [], model: V.replay(records.ops), name: 'Big' };
  assert.ok(within(10, 'the package', () => V.package.sheet(p, A)).strokes.length > 5000);
  assert.ok(within(10, 'the whole package', () => JSON.stringify(V.package.whole(p))).length > 100000);
});

// 1.7.0's rows for one project of many sheets, each laid on the one before it, with a line on each.
const T = '2026-05-01T10:00:00.000Z';
const thousand = Array.from({ length: 1000 }, (_, i) => ({ id: `s${i}`, board_id: 'p', letter: `A${i}`, kind: 'front', rect: { x: i, y: 0, on: i ? `s${i - 1}` : undefined },
  strokes: [{ id: 'k', pts: [[0, 0, 0.5], [1, 1, 0.5]], t: i }], speech: [{ t: i, take: 't', text: `sheet ${i}` }], takes: [], updated_at: T }));
test('a project of 1,000 sheets: brought over from 1.7.0, once each', () => {
  const [p] = within(5, 'convert', () => V.import17.convert({ boards: [{ id: 'p', name: 'Big' }], sheets: thousand }));
  assert.deepStrictEqual([p.records.sheets.length, p.records.items.length, new Set(p.records.items.map((i) => i.id)).size], [1000, 1000, 1000]);
  const device = within(5, 'from the device', () => V.import17.fromDevice({ projects: [{ id: 'p' }] }, { p: { sheets: thousand.map((s) => Object.assign({ updated: T }, s)), entries: [] } }, null));
  assert.strictEqual(device.rows.sheets.length, 1000);
});
test('a project of 1,000 sheets: as database rows, under new ids, and as a .vellum file', async () => {
  const [{ project, records }] = V.import17.convert({ boards: [{ id: 'p', name: 'Big' }], sheets: thousand });
  within(5, 'rows', () => { for (const t of V.records.IN_PROJECT) for (const r of records[t]) assert.deepStrictEqual(V.records.fromRow(t, V.records.toRow(t, r)), r); });
  const copy = within(5, 'new ids', () => V.vellumFile.renew(project, records, { id: 'q', updated: T }));
  assert.strictEqual(new Set(copy.records.sheets.map((s) => s.id)).size, 1000);
  assert.ok(copy.records.sheets.slice(1).every((s) => copy.ids.get(`s${Number(s.number.slice(1)) - 1}`) === s.liesOn || s.liesOn === undefined));
  const t = Date.now(), back = await V.vellumFile.read(await V.vellumFile.write(project, records, new Map([['m', new Blob([new Uint8Array(1 << 20)])]])));
  assert.ok((Date.now() - t) / 1000 < 10, 'out and in within 10 s');
  assert.deepStrictEqual([back.records.sheets.length, back.files.get('m').size], [1000, 1 << 20]);
});

test('100,000 letters: many words, one word, many lines, as a box, drawn and in a DXF file', () => {
  const texts = [{ text: 'word '.repeat(20000), width: 30 }, { text: 'w'.repeat(100000), width: 5 }, { text: `${'a\n'.repeat(50000)}` }, { text: `${'\n'.repeat(100000)}x` },
    { text: '図'.repeat(100000) }, { text: '👍'.repeat(50000), width: 10 }].map((o, i) => Object.assign({ id: `t${i}`, kind: 'text', at: [0, 0], h: 0.1 }, o));
  for (const it of texts) {
    assert.ok(finite(within(5, `box of ${it.id}`, () => I.box(it))), it.id);
    assert.ok(within(5, `drawn ${it.id}`, () => I.prims(it, 0)).length > 0, it.id);
    assert.ok(finite(numbersIn(within(10, `DXF of ${it.id}`, () => dxf([it])))), it.id);
  }
  const cut = V.annotate.wrap('w'.repeat(100000), 5, 0.1);
  assert.ok(cut.length > 1000 && cut.join('') === 'w'.repeat(100000), 'one long word is cut between letters, and none is lost');
  assert.ok(cut.slice(0, -1).every((l) => V.annotate.wide(l, 0.1) <= 5) && new Set(cut.slice(0, -1).map((l) => l.length)).size === 1);
});
test('the long word is cut as before: at the last letter that fits, and the rest kept whole when it fits', () => {
  // The rule before it was made quick: cut, then look again at all that is left.
  const before = (word, width, h) => {
    const out = [], k = h * 1.06;
    let line = word;
    while (Array.from(line).length > 1 && V.annotate.wide(line, h) > width) {
      const cs = Array.from(line);
      let n = 1, sum = 0.78;
      while (n < cs.length - 1 && (sum + 0.78) * k <= width) { sum += 0.78; n++; }
      out.push(cs.slice(0, n).join('')); line = cs.slice(n).join('');
    }
    return out.concat(line);
  };
  for (const [n, width] of [[1, 1], [2, 0.01], [7, 3.3], [60, 2], [61, 2], [500, 9.9], [12, 100]]) {
    assert.deepStrictEqual(V.annotate.wrap('a'.repeat(n), width, 0.5), before('a'.repeat(n), width, 0.5), `${n} letters in ${width}`);
  }
});

const far = 1e9;
const distant = [{ id: 'a', kind: 'line', a: [-far, -far], b: [far, far] }, { id: 'b', kind: 'rect', at: [far, far], w: far, h: far, angle: 10 }, { id: 'c', kind: 'circle', c: [far, 0], r: far },
  { id: 'd', kind: 'arc', c: [0, far], r: far, from: 0, to: 3 }, { id: 'e', kind: 'hatch', pattern: 'brick', pts: [[0, 0], [far, 0], [far, far]] },
  { id: 'f', kind: 'cutline', a: [0, 0], b: [far, 0], label: 'A' }, { id: 'g', kind: 'dim', mode: 'aligned', a: [0, 0], b: [far, 0], at: [0, far / 10] },
  { id: 'h', kind: 'measure', a: [0, 0], b: [far, 0] }, { id: 'i', kind: 'text', at: [far, far], text: 'FAR' }, { id: 'j', kind: 'ink', pts: [[far, far, 0.5], [-far, far, 0.5]] },
  { id: 'k', kind: 'poly', pts: [[far, 0], [0, far], [-far, 0]], closed: true }, { id: 'l', kind: 'picture', u: -far, v: -far, w: 2 * far, h: far }];
test('a billion inches away: boxes, drawing, moving and snapping stay numbers, and soon', () => {
  for (const it of distant) {
    assert.ok(finite(within(5, `box ${it.id}`, () => I.box(it))), it.id);
    for (const px of [0, 1, 1e6]) assert.ok(finite(within(5, `drawn ${it.id}`, () => I.prims(it, px)).flatMap((q) => (q.pts || [q.c || q.at]).flat())), it.id);
    const moved = within(5, `moved ${it.id}`, () => I.transform(it, { du: far, turn: 1, k: 2 }));
    assert.ok(finite(I.box(moved)), `moved ${it.id}`);
  }
  assert.ok(within(5, 'a pattern a billion inches across is a tone', () => V.hatches.prims(distant[4], 0)).length <= 2);
  const got = within(5, 'snap', () => V.snap.find(V.snap.set(distant), [far, far], { r: 10, grid: 1 }));
  assert.ok(finite(got.p));
});
test('a billion inches away: a DXF file and the closed area round a point', () => {
  assert.ok(finite(numbersIn(within(10, 'DXF', () => dxf(distant)))));
  const square = [[-far, -far], [far, -far], [far, far], [-far, far], [-far, -far]];
  const area = within(10, 'area', () => V.region.around([square], [0, 0], { u0: -2 * far, v0: -2 * far, w: 4 * far, h: 4 * far }));
  assert.ok(area && area.length === 4 && finite(area.flat()), 'the square, found on a grid of a billion inches a cell');
  assert.strictEqual(within(5, 'a window too tall', () => V.region.around([square], [0, 0], { u0: 0, v0: 0, w: 1, h: far })), null);
});
