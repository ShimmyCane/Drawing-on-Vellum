// tools/coverage.js: V8's byte ranges as lines reached and missed, merged across runs and files. Run: node tests/test_coverage.js
'use strict';
const test = require('node:test'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const C = require('../tools/coverage.js');
const range = (startOffset, endOffset, count) => ({ startOffset, endOffset, count });
const at = (source, text) => source.indexOf(text);            // where a piece of the source starts

test('a function never called: its lines are missed, the rest reached', () => {
  const s = 'var a = 1;\nfunction f() {\n  return 2;\n}\nvar b = 3;';
  const fns = [{ ranges: [range(0, s.length, 1)] }, { ranges: [range(at(s, 'function'), at(s, '}') + 1, 0)] }];
  assert.deepStrictEqual(C.lineStates(s, fns), [true, false, false, null, true]);
});
test('the smallest range round a character decides, whatever order they come in', () => {
  const s = 'function g(x) {\n  if (x) {\n    x++;\n  }\n  return x;\n}';
  const inner = range(at(s, '{\n    x'), at(s, '  }') + 3, 0), outer = range(0, s.length, 4);
  assert.deepStrictEqual(C.lineStates(s, [{ ranges: [outer, inner] }]), [true, true, false, null, true, null]);
  assert.deepStrictEqual(C.lineStates(s, [{ ranges: [inner] }, { ranges: [outer] }]), [true, true, false, null, true, null], 'inner first');
  assert.deepStrictEqual(C.lineStates(s, [{ ranges: [range(0, s.length, 0), range(at(s, '    x'), at(s, '    x') + 9, 2)] }]), [false, false, true, null, false, null], 'a block that ran inside one that did not');
});
test('a line is reached if any of it ran: half a line in a block that never ran', () => {
  const s = 'if (ok) go(); else { stop(); }';
  assert.deepStrictEqual(C.lineStates(s, [{ ranges: [range(0, s.length, 1), range(at(s, 'else') + 5, s.length, 0)] }]), [true]);
  assert.deepStrictEqual(C.lineStates(s, [{ ranges: [range(at(s, 'else') + 5, s.length, 0)] }]), [false], 'only the part that never ran is in a range');
});
test('blank lines, comments, lone brackets and lines outside every range count as neither', () => {
  const s = '\n   \n// a note\n/* a\n * block */\n});\n];\nx();\r\ny();';
  assert.deepStrictEqual(C.lineStates(s, [{ ranges: [range(0, s.length, 0)] }]), [null, null, null, null, null, null, null, false, false]);
  assert.deepStrictEqual(C.lineStates(s, []), Array(9).fill(null), 'no ranges at all');
  assert.deepStrictEqual(C.lineStates('a();\nb();', [{ ranges: [range(0, 4, 1)] }]), [true, null]);
  assert.deepStrictEqual(C.lineStates('a();', [{ ranges: [range(-5, 99, 1)] }]), [true], 'a range past either end');
  assert.deepStrictEqual(C.lineStates('', [{ ranges: [range(0, 0, 1)] }]), [null], 'an empty file');
});
test('runs merge: reached in any, else missed in any', () => {
  assert.deepStrictEqual(C.merge(null, [true, false, null]), [true, false, null]);
  assert.deepStrictEqual(C.merge([false, false, null, null], [true, null, false, null]), [true, false, false, null]);
  assert.deepStrictEqual(C.merge([true, true], [false, null]), [true, true]);
});
test('which js/ file an address names', () => {
  const root = '/repo/vellum here';
  assert.strictEqual(C.fileKey('file:///repo/vellum%20here/js/core/units.js?b=2.2.15', root), 'js/core/units.js');
  assert.strictEqual(C.fileKey('file:///repo/vellum%20here/js/start.js#x', root), 'js/start.js');
  assert.strictEqual(C.fileKey('http://localhost:8080/js/board/board.js?b=1', root), 'js/board/board.js');
  assert.strictEqual(C.fileKey('http://localhost:8080/vellum/js/ui/ui.js', root), 'js/ui/ui.js', 'a site in a folder');
  assert.strictEqual(C.fileKey('/repo/vellum here/js/data/cloud.js', root), 'js/data/cloud.js', 'a path, as vm names it');
  assert.strictEqual(C.fileKey('js/features/find.js', root), 'js/features/find.js', 'a path from the root');
  for (const no of ['file:///elsewhere/js/core/units.js', 'file:///repo/vellum here/tests/page.js', 'file:///repo/vellum here/vendor/x.js',
    'node:internal/modules/cjs/loader', 'evalmachine.<anonymous>', '', undefined, 'js/../tools/look.js', 'js/core/units.css'])
    assert.strictEqual(C.fileKey(no, root), null, String(no));
});

// A repo of two files, with runs kept as the page tests and node keep them.
function repo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vl2-cover-')), cov = path.join(root, 'cov');
  const a = 'var a = 1;\nfunction f() {\n  return 2;\n}\nf();', b = 'var b = 1;\nvar c = 2;', z = 'z();';
  fs.mkdirSync(path.join(root, 'js', 'core'), { recursive: true }); fs.mkdirSync(path.join(root, 'js', 'ui')); fs.mkdirSync(path.join(cov, 'page'), { recursive: true }); fs.mkdirSync(path.join(cov, 'node'));
  fs.writeFileSync(path.join(root, 'js/core/a.js'), a); fs.writeFileSync(path.join(root, 'js/ui/b.js'), b); fs.writeFileSync(path.join(root, 'js/ui/z.js'), z);
  const url = (f) => `file://${encodeURI(root)}/${f}?b=9`, missedF = { ranges: [range(at(a, 'function'), at(a, '}') + 1, 0)] };
  fs.writeFileSync(path.join(cov, 'page', 'smoke_x-1-1.json'), JSON.stringify([
    { url: url('js/core/a.js'), length: a.length, functions: [{ ranges: [range(0, a.length, 1)] }, missedF] },
    { url: url('js/ui/b.js'), length: b.length + 3, functions: [{ ranges: [range(0, b.length, 1)] }] },   // b.js changed since
    { url: 'file:///elsewhere/js/core/a.js', functions: [{ ranges: [range(0, 5, 1)] }] }]));
  fs.writeFileSync(path.join(cov, 'node', 'coverage-1.json'), JSON.stringify({ result: [
    { url: url('js/ui/b.js'), functions: [{ ranges: [range(0, b.length, 1), range(at(b, 'var c'), b.length, 0)] }] },
    { url: 'node:fs', functions: [] }] }));
  fs.writeFileSync(path.join(cov, 'node', 'cut-short.json'), '{"result": [');
  return { root, cov };
}
test('the whole table: files merged by path, least reached first, stale runs and files no test loaded', () => {
  const { root, cov } = repo(), r = C.collect([path.join(cov, 'page'), path.join(cov, 'node'), path.join(cov, 'missing')], root);
  assert.deepStrictEqual(r.files, [
    { file: 'js/ui/z.js', reached: 0, lines: 1, loaded: false },
    { file: 'js/core/a.js', reached: 2, lines: 4, loaded: true },
    { file: 'js/ui/b.js', reached: 1, lines: 2, loaded: true }]);
  assert.deepStrictEqual([r.reached, r.lines, r.stale], [3, 7, 1]);
  const t = C.table(r).split('\n');
  assert.match(t[0], /^file\s+lines reached$/);
  assert.match(t[1], /^js\/ui\/z\.js\s+0\.0%\s+0\/1\s+not loaded by any test$/);
  assert.match(t[4], /^total\s+42\.9%\s+3\/7$/);
  assert.match(t[5], /1 entries left out/);
  const md = C.markdown(r);
  assert.match(md, /### Coverage: 42\.9% of 7 lines in js\//);
  assert.match(md, /\| js\/ui\/ \| 33\.3% of 3 \|/);
  assert.match(md, /\| js\/ui\/z\.js \| 0\.0% of 1 \(not loaded\) \|/);
  fs.rmSync(root, { recursive: true, force: true });
});
test('run as a script: a table of every js/ file here, and the summary', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vl2-cover-')), md = path.join(dir, 'summary.md');
  const out = execFileSync('node', [path.join(__dirname, '..', 'tools', 'coverage.js'), dir, '--md', md], { encoding: 'utf8' });
  assert.match(out, /js\/core\/geometry\.js\s+0\.0%/);
  assert.match(out.trim().split('\n').pop(), /^total\s+0\.0%\s+0\/\d+$/);
  assert.match(fs.readFileSync(md, 'utf8'), /^### Coverage: 0\.0% of \d+ lines/);
  assert.throws(() => execFileSync('node', [path.join(__dirname, '..', 'tools', 'coverage.js')], { stdio: 'pipe' }), 'no folder');
  fs.rmSync(dir, { recursive: true, force: true });
});
