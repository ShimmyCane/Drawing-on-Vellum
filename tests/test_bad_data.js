// Broken records: every kind of item with a field missing or of the wrong sort, 1.7.0 rows that are half there, and .vellum
// files that are cut short or strange. Nothing throws, and nothing that is worked out from them says NaN. Made-up data.
// Run: node tests/test_bad_data.js
'use strict';
const test = require('node:test'), assert = require('assert');
const V = require('../js/core/drafting.js');
for (const f of ['select', 'snap', 'dxf', 'units', 'sheets', 'views', 'model', 'import_17', 'records', 'package', 'definition']) require(`../js/core/${f}.js`);
require('../js/state/example.js'); require('../js/data/vellumfile.js');
const I = V.items;

// ---------- the items ----------------------------------------------------------------------------------
const WRONG = [undefined, null, NaN, '3', 'x', -5, 0, Infinity, -Infinity, [], [NaN, 1], [1], ['1', '2'], {}, true];
const WHOLE = {
  ink: { pts: [[0, 0, 0.5], [1, 1, 0.5], [2, 0, 0.5]], pen: 'hb' }, picture: { u: 0, v: 0, w: 2, h: 2, media: 'm' },
  line: { a: [0, 0], b: [1, 1], dash: [0.2, 0.1], color: 'red', weight: 'w2' }, poly: { pts: [[0, 0], [1, 0], [1, 1]], closed: true, dash: [0.2, 0.1] },
  rect: { at: [0, 0], w: 2, h: 1, angle: 30, dash: [0.2, 0.1] }, circle: { c: [0, 0], r: 1 }, arc: { c: [0, 0], r: 1, from: 0, to: 1 },
  text: { at: [0, 0], text: 'HI there', h: 1, width: 4, align: 'end', leader: [[-3, -3]], bold: true, caps: true },
  dim: { mode: 'ortho', orient: 'h', a: [0, 0], b: [4, 0], at: [2, 2], h: 1, text: '<> CLR' },
  angular: { kind: 'dim', mode: 'angular', vertex: [0, 0], a: [1, 0], b: [0, 1], at: [2, 2], h: 1 },
  hatch: { pts: [[0, 0], [4, 0], [4, 4]], pattern: 'brick', angle: 15, spacing: 0.5, h: 0.5, bare: false },
  measure: { a: [0, 0], b: [3, 0], h: 0.3 }, cutline: { a: [0, 0], b: [5, 0], h: 0.5, flip: true, label: 'A' },
};
const tags = new WeakMap();
const record = (name, field, value) => {
  const it = Object.assign({ id: `${name}.${field}`, kind: name }, WHOLE[name], { [field]: value });
  if (value === undefined) delete it[field];
  tags.set(it, `${name}.${field} = ${value === undefined || typeof value === 'number' ? String(value) : JSON.stringify(value)}`);
  return it;
};
// Each broken record, made new each time: what is worked out from an item is kept with it.
function* broken() {
  for (const name of Object.keys(WHOLE)) for (const field of Object.keys(WHOLE[name]).concat('kind' in WHOLE[name] ? [] : ['id'])) {
    for (const value of WRONG) yield () => record(name, field, value);
  }
}
// The first number that is not a number, or Infinity, with where it is; null when there is none.
function bad(x, at = '', seen = new Set()) {
  if (typeof x === 'number') return Number.isFinite(x) ? null : `${at} = ${x}`;
  if (!x || typeof x !== 'object' || seen.has(x)) return null;
  seen.add(x);
  for (const [k, v] of Object.entries(x)) { const b = bad(v, `${at}.${k}`, seen); if (b) return b; }
  return null;
}
const same = (a, b) => Object.is(a, b) || JSON.stringify(a) === JSON.stringify(b);
const label = (it) => tags.get(it);

test('the whole records draw: the list of broken ones starts from good ones', () => {
  for (const [name, fields] of Object.entries(WHOLE)) {
    const it = Object.assign({ id: name, kind: name }, fields);
    assert.ok(I.box(it) && !bad(I.box(it)), name);
    assert.ok(name === 'picture' || I.prims(it, 0).length, name);
  }
});
test('a broken item: its box is null or numbers, and its shape, primitives, snaps and grips hold only numbers', () => {
  for (const make of broken()) {
    const it = make(), b = I.box(make());
    assert.ok(b === null || (b.length === 4 && !bad(b)), `${label(it)}: box ${b}`);
    for (const [what, got] of [['shape', I.shape(make())], ['prims', I.prims(make(), 0.01)], ['prims, no px', I.prims(make())], ['snaps', I.snaps(make())],
      ['grips', I.grips(make()).map((g) => g.p)], ['points', I.of(it).points(make())]]) {
      const b2 = bad(got);
      assert.ok(!b2, `${label(it)}: ${what}${b2}`);
    }
    const near = I.near(make(), [0.5, 0.5]);
    assert.ok(near >= 0, `${label(it)}: near is ${near}`);
  }
});
test('a broken item moved, turned, scaled or mirrored keeps its fields, and adds no NaN', () => {
  for (const make of broken()) for (const o of [{ du: 1, dv: 2 }, { turn: 0.5, about: [1, 1] }, { k: 3 }, { flip: 'u' }, { flip: 'v', k: 0.5 }]) {
    const it = make(), out = I.transform(it, o);
    for (const [k, v] of Object.entries(out)) if (!same(v, it[k])) assert.ok(!bad(v), `${label(it)} ${JSON.stringify(o)}: ${k}${bad(v)}`);
    assert.strictEqual(out.id, it.id);
  }
});
test('a record that lacks what it needs has no box: null, not NaN', () => {
  const none = [{ kind: 'ink' }, { kind: 'ink', pts: null }, { kind: 'ink', pts: [] }, { kind: 'ink', pts: 'x' }, { kind: 'ink', pts: [[0, 0], [NaN, 1]] },
    { kind: 'picture', u: 0, v: 0, w: 2 }, { kind: 'picture', u: '1', v: 0, w: 2, h: 2 }, { kind: 'line', a: [0, 0] }, { kind: 'poly', pts: [[0, 0]] },
    { kind: 'rect', at: [0, 0], w: -2, h: 1 }, { kind: 'rect', at: [0, 0], w: Infinity, h: 1 }, { kind: 'circle', c: [0, 0], r: '3' }, { kind: 'circle', c: [0, 0], r: 0 },
    { kind: 'arc', c: [0, 0], r: 1, from: 0 }, { kind: 'text', at: [0, 0], text: 5 }, { kind: 'text', at: [0, 0], text: 'x', leader: 'x' },
    { kind: 'text', at: [0, 0], text: 'x', leader: [[0, 'y']] }, { kind: 'dim', mode: 'angular', a: [0, 0], b: [1, 1], at: [2, 2] },
    { kind: 'hatch', pts: [[0, 0], [1, 1]] }, { kind: 'measure', b: [1, 1] }, { kind: 'cutline', a: [0, 0], b: 'x' }, { kind: 'from-a-later-version', a: [0, 0] }];
  for (const it of none) {
    assert.strictEqual(I.box(Object.assign({ id: 'x' }, it)), null, JSON.stringify(it));
    assert.deepStrictEqual(I.shape(Object.assign({ id: 'x' }, it)).paths.flat().concat(I.shape(Object.assign({ id: 'x' }, it)).areas.flat()), [], JSON.stringify(it));
  }
});
test('one point, no length, a picture drawn backwards: a box that is a point or still the right way round', () => {
  assert.deepStrictEqual([...I.box({ id: 'a', kind: 'ink', pts: [[3, 4, 0.5]] })], [3, 4, 3, 4]);
  assert.deepStrictEqual(I.snaps({ id: 'a', kind: 'ink', pts: [[3, 4, 0.5]] }), [], 'one point has no ends');
  assert.deepStrictEqual([...I.box({ id: 'b', kind: 'line', a: [2, 2], b: [2, 2] })], [2, 2, 2, 2]);
  assert.deepStrictEqual([...I.box({ id: 'c', kind: 'picture', u: 5, v: 5, w: -2, h: -3 })], [3, 2, 5, 5]);
  assert.strictEqual(I.near({ id: 'd', kind: 'ink', pts: [] }, [0, 0]), Infinity, 'nothing is never near');
  const words = I.box({ id: 'e', kind: 'text', at: [0, 0], text: '' });
  assert.ok(words && !bad(words), 'no words still has a place');
  assert.strictEqual(I.bounds([{ id: 'f', kind: 'ink', pts: [] }, { id: 'g', kind: 'rect', at: [0, 0], w: NaN, h: 1 }]), null);
});
test('a height, width, dash or angle that is not a number reads as none', () => {
  const words = (o) => I.prims(Object.assign({ id: 'w', kind: 'text', at: [0, 0], text: 'ab' }, o), 0).find((q) => q.k === 'text');
  for (const h of [NaN, '3', -1, 0, {}, Infinity]) assert.strictEqual(words({ h }).h, 1, `h ${h}`);
  for (const width of [NaN, 'x', -4, {}, Infinity]) assert.deepStrictEqual(I.box({ id: 'w', kind: 'text', at: [0, 0], text: 'ab', width }), I.box({ id: 'w', kind: 'text', at: [0, 0], text: 'ab' }));
  for (const dash of [NaN, 'x', [1, NaN], [], [-1, 1], {}]) assert.strictEqual(I.prims({ id: 'l', kind: 'line', a: [0, 0], b: [1, 0], dash }, 0)[0].dash, undefined, `dash ${dash}`);
  assert.deepStrictEqual(I.prims({ id: 'l', kind: 'line', a: [0, 0], b: [1, 0], dash: [0.2, 0.1] }, 0)[0].dash, [0.2, 0.1], 'a real dash stays');
  const rect = (angle) => [...I.box({ id: 'r', kind: 'rect', at: [0, 0], w: 2, h: 1, angle })];
  for (const angle of [NaN, 'x', {}, Infinity]) assert.deepStrictEqual(rect(angle), rect(0), `angle ${angle}`);
  assert.strictEqual(I.prims({ id: 'c', kind: 'cutline', a: [0, 0], b: [9, 0], label: 7 }, 0).filter((q) => q.k === 'text')[0].text, '7', 'a number as the label is its words');
});

// ---------- what reads the items --------------------------------------------------------------------------
const many = () => [...broken()].map((make) => make());
test('picking, a box drag and snapping pass over broken records', () => {
  const list = many().concat({ id: 'good', kind: 'line', a: [10, 10], b: [20, 10] });
  assert.strictEqual(V.select.at(list, [15, 10.2], 0.5).id, 'good');
  for (const it of many()) { V.select.at([it], [0.5, 0.5], 1); V.select.at([it], [0, 0], 5); }
  const touched = V.select.inBox(list, [30, 30], [-30, -30]), inside = V.select.inBox(list, [-30, -30], [30, 30]);
  assert.ok(touched.some((it) => it.id === 'good') && inside.some((it) => it.id === 'good'));
  assert.ok(touched.every((it) => I.box(it)), 'what has no box is never picked');
  const set = V.snap.set(list), where = set.points.map((q) => q.p).concat(set.segs.map((s) => [s.a, s.b]), set.rounds.map((r) => r.q));
  assert.ok(!bad(where), `snap points ${bad(where)}`);
  for (const [p, o] of [[[0.5, 0.5], { r: 1 }], [[0.1, 0.1], { r: 2, last: [0, 3] }], [[3, 3], { r: 1, last: [0, 0], ortho: true, grid: 1 }], [[10.2, 10.1], { r: 1 }]]) {
    const got = V.snap.find(set, p, o);
    assert.ok(!bad(got), `snap at ${p}: ${bad(got)}`);
  }
  assert.strictEqual(V.select.intoView(null, { u0: 0, v0: 0, w: 1, h: 1 }).join(), '0,0');
});
test('a DXF file of broken records has a number wherever a number goes', () => {
  for (const version of ['2000', '12']) {
    const { text } = V.dxf.write({ sheets: [{ sheet: { number: 'A' }, items: many() }], version }), lines = text.split('\r\n');
    for (let i = 0; i + 1 < lines.length; i += 2) {
      const code = Number(lines[i]);
      if ((code >= 10 && code <= 59) || (code >= 370 && code <= 379)) assert.ok(Number.isFinite(Number(lines[i + 1])), `code ${code}: ${lines[i + 1]}`);
    }
    assert.ok(text.endsWith('EOF\r\n'));
  }
  for (const it of many()) V.dxf.write({ sheets: [{ sheet: { number: 'A' }, items: [it] }] });
});
test('materials: a pattern, angle or spacing of the wrong sort still draws from the area, or nothing', () => {
  const area = [[0, 0], [10, 0], [10, 6], [0, 6]];
  for (const pattern of [undefined, null, 5, 'from-2030', {}]) for (const angle of [undefined, NaN, 'x', 1e12]) for (const spacing of [undefined, NaN, -1, 0, 'x', 1e-9, 1e9]) {
    const it = { id: 'h', kind: 'hatch', pts: area, pattern, angle, spacing }, out = I.prims(it, 0.01);
    assert.ok(out.length && !bad(out), `${pattern} ${angle} ${spacing}: ${bad(out)}`);
  }
  assert.deepStrictEqual(V.hatches.fill({ pts: [] }), []);
  assert.deepStrictEqual(V.hatches.fill({ pts: [[0, 0], [1, 1]] }), []);
  assert.deepStrictEqual(V.hatches.fill({ pts: [[0, 0], [1, 0], [2, 0]], pattern: 'gypsum' }), [], 'an area with no size');
  assert.ok(V.hatches.spacingFor('from-2030', undefined, undefined) > 0);
});
test('the AI package: a line with no points, one point, and kinds it does not know', () => {
  const { records } = V.example('birdfeeder'), A = records.sheets.find((s) => s.number === 'A');
  const list = [{ id: 'a', kind: 'ink' }, { id: 'b', kind: 'ink', pts: null }, { id: 'c', kind: 'ink', pts: [] }, { id: 'd', kind: 'ink', pts: [[1, -1, 0.5]] },
    { id: 'e', kind: 'from-a-later-version', a: 'x' }, { id: 'f', kind: 'measure' }, { id: 'g', kind: 'cutline', a: null }, { id: 'h', kind: 'line', a: [0, 0], b: [1, 1], back: true }]
    .map((it) => Object.assign({ sheet: A.id }, it));
  const p = { sheets: records.sheets, items: (id) => (id === A.id ? list : []), words: [{ id: 'w', sheet: A.id, text: 'hi' }], model: V.replay(records.ops), name: 'F' };
  const out = V.package.sheet(p, A);
  assert.deepStrictEqual(out.strokes.map((s) => s.stroke), ['d']);
  assert.ok(!bad(out), bad(out));
  assert.ok(!bad(V.package.whole(p)));
});

// ---------- 1.7.0's rows -----------------------------------------------------------------------------
const C = (rows) => V.import17.convert(rows);
const T = '2026-05-01T10:00:00.000Z', sheet = (id, more) => Object.assign({ id, board_id: 'p', letter: 'A', kind: 'front', updated_at: T }, more);
// Every record the import gives: one id in each table, the same through a database row, and no NaN.
function sound(out) {
  for (const p of out) {
    assert.ok(typeof p.project.id === 'string', 'a project has an id');
    for (const [t, list] of Object.entries(p.records)) {
      assert.strictEqual(new Set(list.map((r) => r.id)).size, list.length, `${t}: ${list.map((r) => r.id)}`);
      for (const r of list) {
        assert.ok(r.id !== undefined && r.project === p.project.id, `${t} ${r.id}`);
        assert.deepStrictEqual(V.records.fromRow(t, V.records.toRow(t, r)), r);
        if (t === 'items') { const b = I.box(r); assert.ok(b === null || !bad(b), r.id); }
        if (t === 'sheets') assert.ok(r.window.w > 0 && r.window.h > 0 && !bad(r.window), `${r.id} window`);
      }
    }
  }
  return out;
}
test('1.7.0: no tables, empty tables, and tables that are not lists give nothing', () => {
  for (const rows of [{}, { boards: null, sheets: null }, { boards: 'x', sheets: '[', ops: '{', notes: 5 }, { boards: [null, 5, 'x'] }, { boards: [{ name: 'no id' }] }]) {
    assert.deepStrictEqual(C(rows), [], JSON.stringify(rows));
  }
  assert.deepStrictEqual(V.import17.profiles(null, {}), []);
  assert.deepStrictEqual(V.import17.fromDevice(null, null, null).rows, { boards: [], sheets: [], ops: [], notes: [], keys: [] });
});
test('1.7.0: a sheet with nothing but its id, and fields held as broken JSON words', () => {
  const [p] = sound(C({ boards: [{ id: 'p', view: '{"deleted":' }], sheets: [sheet('s'), sheet('t', { rect: '{"x": 1', strokes: '[{"id"', speech: 'x', takes: 7, win: 'w', def: '{' })],
    ops: [{ id: 'o', model_id: 'p', op: '{"op": "add"' }] }));
  assert.deepStrictEqual(p.records.sheets.map((s) => [s.id, s.kind, s.x, s.window.w]), [['s', 'front', 0, 40], ['t', 'front', 0, 40]]);
  assert.deepStrictEqual([p.records.ops[0].op, p.records.ops[0].from17.op], [{}, '{"op": "add"'], 'an operation that is words is kept whole, aside');
  assert.deepStrictEqual(p.records.items, []);
});
test('1.7.0: lines that are not lines, and tools it does not know', () => {
  const strokes = [null, 5, 'x', {}, { id: 'a' }, { id: 'b', pts: 'xx' }, { id: 'c', tool: 'note', pts: [[0, 0], [1]] }, { id: 'd', tool: 'dim', pts: [[0, 0], [1, 1], null] },
    { id: 'e', tool: 'hatch', pts: [1, 2, 3] }, { id: 'f', tool: 'dim', mode: 'angular', pts: [[0, 0], [1, 1], [2, 2]] }, { id: 'g', tool: 'scale', pts: [[NaN, 0], [1, 'x']] },
    { id: 'h', tool: 'laser', pts: [[0, 0]] }, { id: 'i', tool: 'note', pts: [[0, 0], [1, 1]], h: 'big', box: -3 }];
  const [p] = sound(C({ boards: [{ id: 'p' }], sheets: [sheet('s', { strokes })] })), of = (id) => p.records.items.find((i) => i.id === `s.${id}`);
  assert.strictEqual(p.records.items.length, strokes.length - 3, 'a number or a word in the list is no line');
  for (const id of ['c', 'e', 'f', 'g']) assert.deepStrictEqual([of(id).kind, of(id).from17.stroke.id], ['ink', id], `${id} is kept whole, as a line`);
  assert.deepStrictEqual([of('h').kind, of('h').pen], ['ink', 'laser']);
  assert.ok(I.box(of('d')), 'a dimension short of points is the line it was drawn as');
});
test('1.7.0: one id twice, in boards, sheets, lines and pictures, arrives once each', () => {
  const two = [{ id: 'a', pts: [[0, 0], [1, 1]] }, { id: 'a', pts: [[2, 2], [3, 3]] }];
  const out = sound(C({ boards: [{ id: 'p', name: 'One' }, { id: 'p', name: 'Two' }],
    sheets: [sheet('s', { strokes: two, rect: { back: [{ id: 'a', pts: [[0, 0], [1, 0]] }], pics: [{ id: 'a', u: 0, v: 0, w: 1, h: 1 }] } }), sheet('s', { letter: 'B' })],
    ops: [{ id: 'o', model_id: 'p' }, { id: 'o', model_id: 'p' }, { model_id: 'p' }], notes: [{ id: 'n' }, { id: 'n' }] }));
  assert.deepStrictEqual(out.map((p) => p.project.name), ['One']);
  const r = out[0].records;
  assert.deepStrictEqual([r.sheets.length, r.sheets[0].number, r.items.length, r.ops.length, r.notes.length], [1, 'A', 4, 1, 1]);
  assert.deepStrictEqual(r.items.filter((i) => i.kind === 'ink' && !i.back).map((i) => i.pts[0]), [[0, 0], [2, 2]], 'both lines are kept');
});
test('1.7.0: sheets that lie on, copy or look into sheets that are not there, or on each other', () => {
  const [p] = sound(C({ boards: [{ id: 'p' }], sheets: [
    sheet('a', { rect: { on: 'gone', ref: 'gone', lenses: [{ on: 'gone' }, null, 5, { on: 'b', u: 0, v: 0, rx: 1, ry: 1 }] } }), sheet('b', { rect: { on: 'b' } }),
    sheet('c', { rect: { on: 'd' } }), sheet('d', { rect: { on: 'c' } }), sheet('e', { board_id: 'no-such-project' })] }));
  const of = (id) => p.records.sheets.find((s) => s.id === id);
  assert.deepStrictEqual(p.records.sheets.map((s) => s.id), ['a', 'b', 'c', 'd'], 'a sheet of a project that is not there stays behind');
  assert.deepStrictEqual([of('a').liesOn, of('a').copyOf, of('a').from17.ref, of('a').lenses.map((l) => l.on)], [undefined, undefined, 'gone', ['b']]);
  assert.deepStrictEqual([of('b').liesOn, of('c').liesOn, of('d').liesOn], [undefined, undefined, undefined], 'on itself, or round in a ring, it lies on nothing');
});
test('1.7.0: pictures, pages, words and notes with fields missing', () => {
  const [p] = sound(C({ boards: [{ id: 'p' }], sheets: [sheet('s', {
    rect: { pics: [null, {}, { id: 'm' }, 'x'], back: [{}, null], set: { pages: [null, {}, 4] }, snip: {}, wear: {}, cut: {} },
    speech: [{}, { t: 'x', take: 5, text: null }, null, 7], takes: [{}, null, 'x'] })], notes: [{ id: 'n1' }, { id: 'n2', sheet_id: 'x', status: 'odd' }, null] }));
  const r = p.records;
  assert.ok(r.items.some((i) => i.kind === 'picture' && i.media === 'm'));
  assert.strictEqual(I.box(r.items.find((i) => i.media === 'm')), null, 'a picture with no place is kept and not shown');
  assert.deepStrictEqual(r.notes.map((n) => [n.status, (n.from17 || {}).status]), [['new', undefined], ['new', 'odd']]);
  assert.strictEqual(r.words.length, 2);
});
test('1.7.0 on this device: broken states and lists', () => {
  const got = V.import17.fromDevice({ projects: 'x', notes: 5 }, { p: null, q: { sheets: 'x' }, r: { sheets: [null, {}, { id: 's', rect: 'x', updated: T }], entries: [null, {}] } }, { boards: 5 });
  assert.deepStrictEqual(got.rows.boards.map((b) => b.id), ['p', 'q', 'r']);
  sound(C(got.rows));
});

// ---------- a .vellum file ----------------------------------------------------------------------------
const F = V.vellumFile, MARK = 'Drawing on Vellum copy 1\n';
const none = () => ({ sheets: [], items: [], ops: [], words: [], media: [], notes: [] });
// A file with a list that adds up: only what is in it can be wrong.
const made = (json, ...after) => { const text = new TextEncoder().encode(json); return new Blob([MARK, String(text.length).padStart(12, '0'), '\n', text, String(F.crc(text)).padStart(12, '0'), ...after]); };
const refused = async (blob, why) => assert.rejects(F.read(blob), (e) => e.constructor === Error && why.test(e.message) && / Nothing was changed\.$/.test(e.message));
test('.vellum: cut short anywhere, it is refused in plain words', async () => {
  const records = Object.assign(none(), { sheets: [{ id: 's', project: 'p' }], media: [{ id: 'm', project: 'p', sheet: 's' }] });
  const whole = await F.write({ id: 'p', name: 'Kite' }, records, new Map([['m', new Blob([new Uint8Array(500).fill(7)], { type: 'image/png' })]]));
  for (let at = 0; at < whole.size; at += 37) await refused(whole.slice(0, at), /not a copy|cut short/);
  await refused(whole.slice(0, whole.size - 1), /cut short/);
  await refused(new Blob([]), /not a copy made by/);
  await refused(new Blob([MARK]), /cut short/);
  assert.strictEqual((await F.read(whole)).files.get('m').size, 500);
});
test('.vellum: from a later version, or with a length that is not one, it is refused', async () => {
  await refused(new Blob(['Drawing on Vellum copy 2\n000000000002\n{}']), /later version/);
  await refused(new Blob([`${MARK}abcdefghijkl\n{}`]), /cut short/);
  await refused(new Blob([`${MARK}-00000000002\n{}000000000000`]), /cut short/);
  await refused(new Blob([`${MARK}000000000000\n000000000000`]), /cut short/);
});
test('.vellum: a list that adds up but is not JSON, or not a whole project, is refused', async () => {
  await refused(made('{"project":'), /damaged/);
  for (const json of ['null', '[]', '5', '"x"', JSON.stringify({ project: { id: 'p' }, records: none() }), JSON.stringify({ project: { id: 'p' }, records: none(), files: 5 }),
    JSON.stringify({ project: { id: 'p' }, records: none(), files: [null] }), JSON.stringify({ project: { id: 'p' }, records: none(), files: [{ id: 'm', size: -3, crc: 0 }] }),
    JSON.stringify({ project: { id: 'p' }, records: none(), files: [{ id: 'm', size: '3', crc: 0 }] }), JSON.stringify({ project: { id: 'p' }, records: { sheets: [] }, files: [] }),
    JSON.stringify({ project: {}, records: none(), files: [] }), JSON.stringify({ project: { id: 'p' }, records: Object.assign(none(), { items: [{ kind: 'ink' }] }), files: [] })]) {
    await refused(made(json, 'abc'), /whole project|cut short/);
  }
});
test('.vellum: fields and tables from a later version are kept when read; a copy under new ids keeps the fields', async () => {
  const records = Object.assign(none(), { sheets: [{ id: 's', project: 'p', odd: { x: 1 } }], later: [{ id: 'z' }] });
  const got = await F.read(made(JSON.stringify({ made: 'then', build: 'x', project: { id: 'p', future: 1 }, records, files: [], newthing: true })));
  assert.deepStrictEqual([got.project.future, got.records.later, got.records.sheets[0].odd], [1, [{ id: 'z' }], { x: 1 }]);
  const copy = F.renew(got.project, got.records, { id: 'q', updated: 'y' });
  assert.deepStrictEqual([copy.project.future, copy.records.sheets[0].odd, 'later' in copy.records], [1, { x: 1 }, false], 'a table it does not know is not copied');
});
