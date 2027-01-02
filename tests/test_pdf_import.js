// Big print sets: how large a page is read, and the import loop (features/prints_import.js) run on a made-up PDF of 200
// big sheets, with pdf.js and the pictures stubbed. Only one page canvas is ever held, the reader tidies after each stack,
// Cancel keeps what was laid, and past 300 pages the rest are left. Run: node --test tests/test_pdf_import.js
'use strict';
const { test } = require('node:test'), assert = require('node:assert');
const V = {};
for (const f of ['core/records', 'core/numbers', 'core/sheets', 'core/budget', 'board/pages']) Object.assign(V, require(`../js/${f}.js`));
const P = V.pages, MB = V.budget.MB, LONG = 4500;
const px = (wIn, hIn) => {
  const k = P.readScale(wIn * 72, hIn * 72, LONG);
  return [Math.round(wIn * 72 * k), Math.round(hIn * 72 * k)];
};

test('a page is read at 200 dpi, no more than 4500 px long and 16 million px in all', () => {
  assert.deepStrictEqual(px(8.5, 11), [1700, 2200], 'a letter page at 200 dpi');
  assert.deepStrictEqual(px(36, 24), [4500, 3000], 'a 36 x 24 sheet is held to 4500 px, 125 dpi');
  const [w, h] = px(30, 30);
  assert.ok(w * h <= P.AREA && w === h && w < LONG, `a square sheet is held under the area an iPad can draw: ${w} x ${h}`);
  for (const [a, b] of [[42, 30], [11, 17], [48, 36], [100, 1]]) {
    const [x, y] = px(a, b);
    assert.ok(x * y <= P.AREA + 2 * (x + y) && Math.max(x, y) <= LONG, `${a} x ${b} is ${x} x ${y}`);
  }
  assert.deepStrictEqual([P.readScale(0, 0, LONG), P.readScale(NaN, 10, LONG), P.readScale(Infinity, 10, LONG)], [1, 1, 1], 'no NaN');
});

// ---------- the import loop, with everything round it stubbed --------------------------------------------------------
function world(pages, o = {}) {
  const sheets = [], media = [], seen = { live: 0, peak: 0, tidy: 0, closed: 0, read: 0 };
  const el = () => ({ remove() {}, append() {}, textContent: '' });
  globalThis.window = { VL: Object.assign(V, { command() {}, feature() {} }) };
  globalThis.document = { querySelector: () => ({ append() {} }) };
  V.prints = { store: (app, tx, sheet, id, files) => files.forEach(([end, blob]) => media.push({ id: id + end, sheet, bytes: blob.size })), topOf: () => 1, numbers: () => sheets.map((s) => s.number) };
  V.pdf = {
    async open() {
      return {
        count: pages,
        async page(n) {
          if (o.stopAt && n === o.stopAt) reading.stop();
          const [w, h] = px(36, 24), bytes = V.budget.bytes(w, h);
          seen.live += bytes;
          seen.peak = Math.max(seen.peak, seen.live);
          seen.read++;
          return { canvas: { width: w, height: h, bytes }, w: 36, h: 24 };
        },
        tidy: async () => seen.tidy++,
        close: () => seen.closed++,
      };
    },
    async three(c) {
      seen.live -= c.bytes; // the page canvas is let go
      return [['-t', { size: 1 }], ['-s', { size: 1 }], ['', { size: 1 }]]; // made-up sizes; real ones are not measured
    },
  };
  let cancel = null;
  const reading = { stop: () => cancel && cancel.click() };
  const app = {
    toasts: [],
    toast: (t) => app.toasts.push(t),
    fail: (e) => { throw e; },
    ui: { el: (tag, attrs, ...kids) => { const e = el(); if (attrs && attrs.click) cancel = { click: attrs.click }; return e; } },
    session: { set() {} },
    board: { fit() {} },
    doc: {
      project: () => ({ id: 'p1' }),
      shown: () => sheets,
      sheets: () => sheets,
      sheet: (id) => sheets.find((s) => s.id === id),
      change: (name, fn) => fn({ put: (table, r) => table === 'sheets' && sheets.push(r) }),
    },
  };
  delete require.cache[require.resolve('../js/features/prints_import.js')];
  require('../js/features/prints_import.js');
  return { app, sheets, media, seen, bring: V.prints.bring };
}
const file = { size: 150 * MB, name: 'Set.pdf', type: 'application/pdf' };
Object.setPrototypeOf(file, Blob.prototype);

test('200 pages of 36 x 24: 20 stacks, one page canvas at a time, tidied after each stack', async () => {
  const w = world(200), t = Date.now();
  const made = await w.bring(w.app, file);
  assert.ok(Date.now() - t < 5000, 'the loop itself adds next to nothing');
  assert.strictEqual(made.length, 20);
  assert.strictEqual(w.sheets.length, 20);
  assert.deepStrictEqual(w.sheets.map((s) => s.set.pages.length), Array(20).fill(10));
  assert.strictEqual(w.sheets[19].set.name, 'Set, pages 191 to 200');
  assert.strictEqual(w.media.length, 600, 'three pictures for each page');
  assert.strictEqual(w.seen.peak, V.budget.bytes(4500, 3000), 'never more than one page canvas, 54 MB');
  assert.ok(w.seen.peak <= 60 * MB, 'within what core/budget.js keeps room for');
  assert.deepStrictEqual([w.seen.tidy, w.seen.closed], [20, 1]);
  assert.match(w.app.toasts[0], /200 pages are on the table, in 20 stacks/);
});
test('Cancel part way: the stacks already laid stay, and no more pages are read', async () => {
  const w = world(80, { stopAt: 35 });
  const made = await w.bring(w.app, file);
  assert.strictEqual(made.length, 3);
  assert.strictEqual(w.seen.read, 35);
  assert.match(w.app.toasts[0], /The 3 stacks already read are on the table/);
  assert.strictEqual(w.seen.closed, 1);
});
test('a PDF of 400 pages: the first 300 are read, and it says so', async () => {
  const w = world(400);
  await w.bring(w.app, file);
  assert.strictEqual(w.seen.read, P.MOST);
  assert.match(w.app.toasts[0], /This PDF has 400 pages. The first 300 were read, in 30 stacks/);
});
