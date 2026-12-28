// The records tools/make_project.js writes, and its list of sheets. Run: node tests/test_make_project.js
const test = require('node:test'),
  assert = require('assert');
const M = require('../tools/make_project.js');
const V = require('../js/data/vellumfile.js');

test('the list: a number and a name on each line', () => {
  const list = M.readList('\uFEFFnumber,name\n# a note\n\na-101, Floor plan\r\nA102,"Roof, upper"\nS1.2\tFraming\nG1\n');
  assert.deepStrictEqual(list, [
    { number: 'A101', name: 'Floor plan' },
    { number: 'A102', name: 'Roof, upper' },
    { number: 'S1.2', name: 'Framing' },
    { number: 'G1', name: '' },
  ]);
  assert.throws(() => M.readList('12,Plan'), /Line 1.*not a sheet number/);
  assert.throws(() => M.readList('A1,Plan\nA-1,Roof'), /Line 2.*A1 is there twice/);
});

test('one print sheet for each page, with its three pictures, read back whole', async () => {
  const leaf = (number, w, h) => ({
    number,
    name: number === 'A2' ? '' : 'Plan',
    w,
    h,
    files: ['-t', '-s', ''].map((end) => [end, new Blob([number + end], { type: 'image/jpeg' })]),
  });
  const made = M.build('  Shed  ', [leaf('A1', 36, 24), leaf('A2', 8.5, 11), leaf('A3', 36, 24), leaf('A4', 36, 24), leaf('A5', 36, 24)]);
  const got = await V.vellumFile.read(await V.vellumFile.write(made.project, made.records, made.files));
  assert.strictEqual(got.project.name, 'Shed');
  const { sheets, media } = got.records;
  assert.deepStrictEqual(
    sheets.map((s) => [s.number, s.kind, s.set.name, s.set.pages.length]),
    [
      ['A1', 'prints', 'Plan', 1],
      ['A2', 'prints', 'A2', 1],
      ['A3', 'prints', 'Plan', 1],
      ['A4', 'prints', 'Plan', 1],
      ['A5', 'prints', 'Plan', 1],
    ],
  );
  assert.deepStrictEqual([sheets[0].w, sheets[0].h, sheets[1].w, sheets[1].h], [900, 600, 695, 900]);
  assert.ok(
    sheets.every((a) => sheets.every((b) => a === b || !V.sheets.overlaps(a, b))),
    'no sheet lies on another',
  );
  for (const s of sheets) {
    const id = s.set.pages[0].id;
    for (const end of ['-t', '-s', '']) {
      const m = media.find((q) => q.id === id + end);
      assert.deepStrictEqual([m.sheet, m.kind, m.path, got.files.get(m.id).size], [s.id, 'page', `2/${got.project.id}/${m.id}`, m.bytes]);
    }
  }
  assert.strictEqual(got.files.size, 15);
  const again = V.vellumFile.renew(got.project, got.records, { id: 'p9', updated: 'y' });
  assert.deepStrictEqual(
    again.records.media.slice(0, 3).map((m) => m.id),
    ['-t', '-s', ''].map((end) => again.records.sheets[0].set.pages[0].id + end),
  );
});
