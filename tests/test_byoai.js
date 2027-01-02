// Bring your own AI: links, the prompt, the changes file, and the tool an AI runs. node tests/test_byoai.js
const test = require('node:test'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const V = require('../js/data/byoai.js');
require('../js/data/vellumfile.js');
const tool = require('../tools/vellum_ai.js'), sample = require('../tools/byoai_sample.js');

test('a share link becomes the address of the file', () => {
  const d = V.byoai.direct;
  assert.strictEqual(d('https://www.dropbox.com/scl/fi/abc/Bench.vellum?rlkey=x&dl=0'), 'https://dl.dropboxusercontent.com/scl/fi/abc/Bench.vellum?rlkey=x');
  assert.strictEqual(d('https://github.com/me/things/blob/main/bench.vellum'), 'https://raw.githubusercontent.com/me/things/main/bench.vellum');
  assert.strictEqual(d('https://drive.google.com/file/d/1AbC_d-9/view?usp=sharing'), 'https://drive.google.com/uc?export=download&id=1AbC_d-9');
  assert.strictEqual(d('https://app.box.com/s/k3y9'), 'https://app.box.com/shared/static/k3y9');
  assert.strictEqual(d(' https://example.com/changes.json '), 'https://example.com/changes.json');
  for (const bad of ['', 'not a link', 'file:///etc/passwd', 'javascript:alert(1)']) assert.strictEqual(d(bad), null, bad);
});

test('the prompt names the guide, the copy and the project, and carries small drawings', () => {
  const drawings = { project: 'Bench', sheets: [{ sheet: 'A' }], model: { parts: [] } };
  const p = V.byoai.prompt({ name: 'Bench', id: 'p-1', link: 'https://example.com/b.vellum', drawings });
  assert.ok(p.includes(V.byoai.GUIDE) && p.includes(V.byoai.REPO) && p.includes('https://example.com/b.vellum') && p.includes('p-1'));
  assert.ok(p.includes(JSON.stringify(drawings)), 'small drawings go in the prompt');
  assert.ok(/do not share it/.test(p) && /What I would like:/.test(p));
  const big = { sheets: [{ note: 'x'.repeat(V.byoai.INLINE) }] };
  const q = V.byoai.prompt({ name: 'Bench', id: 'p-1', link: '', drawings: big });
  assert.ok(!q.includes('xxxx') && /read them with the tool/.test(q) && /I will attach my copy/.test(q));
});

test('a changes file is checked against the model, in any of its forms', () => {
  const model = V.replay(sample.records().ops.map((e) => Object.assign({}, e)));
  const leg = { op: 'add', id: 'leg-1', shape: 'box', color: 'wood', center: [0, 0, 8], size: [3.5, 3.5, 16], sheet: 'B' };
  const file = V.byoai.file('p-bench-sample', 'Legs.', [leg, { op: 'add', id: 'seat', shape: 'ball', color: 'red', center: [0, 0, 0], d: 1 }]);
  const r = V.byoai.changes(model, JSON.stringify(file));
  assert.deepStrictEqual([r.project, r.reply, r.ops.map((o) => o.id)], ['p-bench-sample', 'Legs.', ['leg-1']]);
  assert.ok(/seat.*already exists/.test(r.refused[0]));
  assert.deepStrictEqual(V.byoai.changes(model, `Here you are:\n\`\`\`json\n${JSON.stringify({ operations: [leg] })}\n\`\`\``).ops.length, 1);
  assert.strictEqual(V.byoai.changes(model, JSON.stringify([leg])).project, null);
  assert.throws(() => V.byoai.changes(model, 'Sure! I added legs.'), /not a changes file/);
});

test('from a copy, only the AI’s new proposals come back', () => {
  const here = [{ id: 'e1', seq: 1, status: 'accepted', op: { op: 'add', id: 'a' } }];
  const theirs = here.concat([{ id: 'x2', seq: 3, status: 'proposed', op: { op: 'add', id: 'c' } }, { id: 'x1', seq: 2, status: 'proposed', op: { op: 'add', id: 'b' } },
    { id: 'x3', seq: 4, status: 'accepted', op: { op: 'add', id: 'd' } }, { id: 'x4', seq: 5, status: 'proposed', deleted: true, op: { op: 'add', id: 'e' } }]);
  theirs[2].reply = 'Two parts.';
  assert.deepStrictEqual(V.byoai.fromCopy(here, theirs), { reply: 'Two parts.', operations: [theirs[2].op, theirs[1].op] });
});

test('the tool reads a copy, checks changes and writes a copy with proposals', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'byoai-')), copy = path.join(dir, 'bench.vellum');
  fs.writeFileSync(copy, Buffer.from(await (await sample.make()).arrayBuffer()));
  const got = await tool.load(copy), read = tool.read(got, true);
  assert.deepStrictEqual([read.project_id, read.sheets.map((s) => s.sheet), read.model.parts.map((p) => p.id)], ['p-bench-sample', ['A', 'B'], ['seat']]);
  assert.ok(read.sheets[0].strokes.some((s) => s.stroke === 'i-seat' && s.exact));
  assert.strictEqual(tool.read(got, false).model.parts, 1);
  const legs = [-25.25, 25.25].flatMap((x) => [-7.25, 7.25].map((y) => ({ op: 'add', id: `leg-${x}-${y}`, shape: 'box', color: 'wood', center: [x, y, 8.25], size: [3.5, 3.5, 16.5], sheet: 'B' })));
  const out = tool.check(got, JSON.stringify({ reply: 'Four legs.', operations: legs.concat({ op: 'add', id: 'float', shape: 'ball', color: 'red', center: [0, 0, 90], d: 2 }) }));
  assert.deepStrictEqual([out.refused, out.changes.project, out.changes.operations.length], [[], 'p-bench-sample', 5]);
  assert.deepStrictEqual(out.warnings, ['nothing is holding up float']);
  const back = path.join(dir, 'back.vellum');
  await tool.propose(got, legs, back, 'Four legs.');
  const again = await tool.load(back), taken = V.byoai.fromCopy(got.records.ops, again.records.ops);
  assert.deepStrictEqual([taken.reply, taken.operations.map((o) => o.id)], ['Four legs.', legs.map((o) => o.id)]);
  assert.strictEqual(again.records.sheets.find((s) => s.number === 'B').reply, 'Four legs.');
  assert.ok(again.records.ops.slice(1).every((e) => e.status === 'proposed' && e.author === 'ai' && e.sheet === 's-b'));
  assert.deepStrictEqual(tool.read(again, true).open_proposals.length, 4);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('the tool reads a copy from a link', async () => {
  const bytes = Buffer.from(await (await sample.make()).arrayBuffer());
  const server = http.createServer((req, res) => { res.end(req.url === '/bench.vellum' ? bytes : ''); });
  await new Promise((yes) => server.listen(0, '127.0.0.1', yes));
  try {
    const got = await tool.load(`http://127.0.0.1:${server.address().port}/bench.vellum`);
    assert.strictEqual(got.project.id, sample.P);
    await assert.rejects(tool.load(`http://127.0.0.1:${server.address().port}/nothing`), /not a copy made by/);
  } finally { server.close(); }
});
