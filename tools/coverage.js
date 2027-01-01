// How much of the app's own js/ files the tests reach, line by line, from V8's byte ranges.
// Usage: node tools/coverage.js <folder>... [--md summary.md]
//   Each folder holds JSON files: lists that tests/page.js keeps with VELLUM_COVERAGE=<folder> (the page tests), and
//   { result: [...] } files that node keeps with NODE_V8_COVERAGE=<folder> (the logic tests). tools/test_all.sh --coverage makes both.
// A line is reached when a range that ran covers a character on it, and missed when it sits only in ranges that never ran.
// Blank lines, comment lines and lines of brackets alone count as neither. Files no test loaded count as missed.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');

// The js/ path a script's address names, or null: file:// under root, http(s)://.../js/..., or js/... as vm names it.
function fileKey(url, root) {
  let p = String(url || '').replace(/[?#].*$/, '');
  if (p.startsWith('file://')) { p = decodeURIComponent(p.slice(7)); if (!p.startsWith(root + '/')) return null; p = p.slice(root.length + 1); }
  else if (/^https?:\/\//.test(p)) { p = decodeURIComponent(new URL(p).pathname).replace(/^\/+/, ''); if (!p.startsWith('js/') && p.includes('/js/')) p = p.slice(p.indexOf('/js/') + 1); }
  else if (path.isAbsolute(p)) { if (!p.startsWith(root + '/')) return null; p = p.slice(root.length + 1); }
  return /^js\/[^]+\.js$/.test(p) && !p.includes('..') ? p : null;
}
// What each character ran: -1 outside every range, else the count of the smallest range round it (V8 nests them).
function counts(length, functions) {
  const out = new Int32Array(length).fill(-1);
  const ranges = [].concat(...(functions || []).map((f) => f.ranges || [])).map((r, i) => [r, i])
    .sort(([a, i], [b, j]) => (b.endOffset - b.startOffset) - (a.endOffset - a.startOffset) || i - j);
  for (const [r] of ranges) out.fill(r.count > 0 ? 1 : 0, Math.max(0, r.startOffset), Math.min(length, r.endOffset));
  return out;
}
const isCode = (line) => { const t = line.trim(); return !!t && !/^(\/\/|\/\*|\*)/.test(t) && !/^[{}()[\];,]+$/.test(t); };
// For each line of the source: true reached, false missed, null not a line of code (or outside every range).
function lineStates(source, functions) {
  const ran = counts(source.length, functions), out = [];
  let at = 0;
  for (const line of source.split('\n')) {
    let state = null;
    if (isCode(line)) for (let i = 0; i < line.length; i++) {
      const c = line.charCodeAt(i);
      if (c === 32 || c === 9 || c === 13 || ran[at + i] < 0) continue;
      if (ran[at + i] > 0) { state = true; break; }
      state = false;
    }
    out.push(state);
    at += line.length + 1;
  }
  return out;
}
// One file's lines from several runs: reached in any of them, else missed in any, else not code.
const merge = (a, b) => (a ? b.map((s, i) => (s === true || a[i] === true ? true : s === false || a[i] === false ? false : null)) : b.slice());
const missedAll = (source) => source.split('\n').map((l) => (isCode(l) ? false : null));

// Every coverage entry in the folders, as { url, source?, length?, functions }.
function entries(folders) {
  const out = [];
  const walk = (dir) => { for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (f.endsWith('.json')) { try { const j = JSON.parse(fs.readFileSync(p, 'utf8')); out.push(...(Array.isArray(j) ? j : j && Array.isArray(j.result) ? j.result : [])); } catch (e) { /* a file cut short by a crash */ } }
  } };
  folders.forEach(walk);
  return out;
}
// { files: [{ file, reached, lines, loaded }], reached, lines, stale } for every js/ file under root.
function collect(folders, root) {
  const text = {}, merged = {};
  (function walk(dir) { for (const f of fs.readdirSync(path.join(root, dir))) { const p = `${dir}/${f}`; if (fs.statSync(path.join(root, p)).isDirectory()) walk(p); else if (f.endsWith('.js')) text[p] = fs.readFileSync(path.join(root, p), 'utf8'); } })('js');
  let stale = 0;
  for (const e of entries(folders)) {
    const key = fileKey(e.url, root), source = e.source !== undefined ? e.source : key && text[key];
    if (!key || source === undefined) continue;
    if (e.length !== undefined && e.length !== source.length) { stale++; continue; }      // the file changed since the run
    merged[key] = merge(merged[key], lineStates(source, e.functions));
    if (text[key] === undefined) text[key] = source;
  }
  const files = Object.keys(text).map((file) => {
    const s = merged[file] || missedAll(text[file]), lines = s.filter((q) => q !== null).length;
    return { file, reached: s.filter((q) => q === true).length, lines, loaded: !!merged[file] };
  }).filter((f) => f.lines > 0);
  const pct = (f) => f.reached / f.lines;
  files.sort((a, b) => pct(a) - pct(b) || b.lines - a.lines || (a.file < b.file ? -1 : 1));
  return { files, reached: files.reduce((n, f) => n + f.reached, 0), lines: files.reduce((n, f) => n + f.lines, 0), stale };
}
const percent = (a, b) => `${b ? (100 * a / b).toFixed(1) : '0.0'}%`;
function table(r) {
  const w = Math.max(5, ...r.files.map((f) => f.file.length));
  const row = (name, a, b, note) => `${name.padEnd(w)}  ${percent(a, b).padStart(6)}  ${`${a}/${b}`.padStart(11)}${note ? `  ${note}` : ''}`;
  return [`${'file'.padEnd(w)}  ${'lines reached'.padStart(19)}`, ...r.files.map((f) => row(f.file, f.reached, f.lines, f.loaded ? '' : 'not loaded by any test')),
    row('total', r.reached, r.lines), ...(r.stale ? [`(${r.stale} entries left out: their file changed since the test ran)`] : [])].join('\n');
}
// A short summary for a pull request: the total, each folder, and the files reached least.
function markdown(r, least) {
  const folders = {};
  for (const f of r.files) { const parts = f.file.split('/'), k = parts.length > 2 ? `${parts[0]}/${parts[1]}/` : 'js/*.js', g = folders[k] || (folders[k] = { reached: 0, lines: 0 }); g.reached += f.reached; g.lines += f.lines; }
  return [`### Coverage: ${percent(r.reached, r.lines)} of ${r.lines} lines in js/`, '', '| folder | lines reached |', '|---|---|',
    ...Object.keys(folders).sort().map((k) => `| ${k} | ${percent(folders[k].reached, folders[k].lines)} of ${folders[k].lines} |`), '',
    `Reached least (of ${r.files.length} files):`, '', '| file | lines reached |', '|---|---|',
    ...r.files.slice(0, least || 10).map((f) => `| ${f.file} | ${percent(f.reached, f.lines)} of ${f.lines}${f.loaded ? '' : ' (not loaded)'} |`), ''].join('\n');
}
if (require.main === module) {
  const args = process.argv.slice(2), at = args.indexOf('--md'), md = at >= 0 ? args.splice(at, 2)[1] : null;
  if (!args.length) { console.error('Usage: node tools/coverage.js <folder>... [--md summary.md]'); process.exit(2); }
  const r = collect(args, ROOT);
  console.log(table(r));
  if (md) fs.writeFileSync(md, markdown(r));
}
module.exports = { fileKey, counts, lineStates, merge, collect, table, markdown };
