// For someone's own AI, as AI.md says: read a Drawing on Vellum copy (.vellum) and hand back changes. Nothing is sent
// anywhere: it reads a file (or a link the person gave) and writes files where it is told. Needs Node 18 or later.
//
//   node tools/vellum_ai.js read <copy.vellum | link> [--no-parts]       the drawings in words and the model, as JSON
//   node tools/vellum_ai.js pictures <copy.vellum | link> <folder>       the pictures and print pages, to look at
//   node tools/vellum_ai.js check <copy.vellum | link> <reply.json> <changes.json>
//        checks your operations against the model and writes the changes file to give back. Exit 1 if any is refused.
//   node tools/vellum_ai.js propose <copy.vellum | link> <reply.json> <out.vellum>
//        the same, and a whole copy with your operations in it as proposals, for a person who would rather open a file.
//
// reply.json is { "reply": "what you did and what you ask", "operations": [ ... ] }. Keep the person's files private.
'use strict';
const fs = require('fs'), path = require('path');
const V = require('../js/data/vellumfile.js');
for (const f of ['model', 'views', 'package', 'drafting']) require(`../js/core/${f}.js`);
require('../js/data/byoai.js');

async function load(where) {
  if (/^https?:\/\//.test(where)) {
    const res = await fetch(V.byoai.direct(where));
    if (!res.ok) throw new Error(`${where} gave ${res.status}`);
    return V.vellumFile.read(new Blob([await res.arrayBuffer()]));
  }
  return V.vellumFile.read(new Blob([fs.readFileSync(where)]));
}
const live = (list) => (list || []).filter((r) => !r.deleted);
// The project as the app's package reads it: { sheets, items(sheet), words, model, name }.
function table(got) {
  const r = got.records, items = live(r.items), by = new Map();
  for (const it of items) { if (!by.has(it.sheet)) by.set(it.sheet, []); by.get(it.sheet).push(it); }
  for (const list of by.values()) list.sort((a, b) => (a.z || 0) - (b.z || 0));
  const entries = live(r.ops), laid = V.withProposals(entries);
  return { entries, laid, project: { name: got.project.name, sheets: live(r.sheets), items: (id) => by.get(id) || [], words: live(r.words), model: laid.model } };
}
function read(got, parts) {
  const { entries, laid, project } = table(got), whole = V.package.whole(project);
  const open = entries.filter((e) => e.status === 'proposed').sort((a, b) => a.seq - b.seq);
  if (!parts) whole.model = { parts: whole.model.parts.length, left_out: 'run read without --no-parts for every part' };
  return Object.assign({ project_id: got.project.id, name: got.project.name, guide: V.byoai.GUIDE, version: V.revision(entries) }, whole, {
    open_proposals: open.map((e) => ({ id: e.op.id, does: V.describe(e.op), problem: laid.problems[e.id] })),
    pictures: live(got.records.media).filter((m) => m.kind !== 'recording').map((m) => ({ id: m.id, kind: m.kind, sheet: (live(got.records.sheets).find((s) => s.id === m.sheet) || {}).number })),
  });
}
function check(got, replyText) {
  const { laid } = table(got), r = V.package.readReply(laid.model, replyText);
  const after = r.ops.reduce((m, op) => V.applyOp(m, op), laid.model), was = new Set(V.floating(laid.model));
  const warnings = V.floating(after).filter((id) => !was.has(id)).map((id) => `nothing is holding up ${id}`);
  return { changes: V.byoai.file(got.project.id, r.reply, r.ops), refused: r.refused, warnings };
}
// reply: the words for the person, kept on the first new entry and on the sheets it names, where the app shows them.
async function propose(got, ops, out, reply) {
  const records = Object.assign({}, got.records), at = new Date().toISOString(), batch = `ai-${Date.now().toString(36)}`;
  const sheets = live(records.sheets), first = sheets[0] || {};
  let seq = records.ops.reduce((m, e) => Math.max(m, e.seq || 0), 0);
  records.ops = records.ops.concat(ops.map((op, i) => Object.assign({ id: `${batch}-${i + 1}`, project: got.project.id, seq: ++seq, status: 'proposed', batch,
    author: 'ai', via: 'byoai', sheet: (sheets.find((s) => s.number === op.sheet) || first).id, op, updated: at }, i || !reply ? {} : { reply })));
  const named = new Set(records.ops.slice(-ops.length).map((e) => e.sheet));
  if (reply && ops.length) records.sheets = records.sheets.map((s) => (named.has(s.id) ? Object.assign({}, s, { reply, updated: at }) : s));
  const blob = await V.vellumFile.write(got.project, records, got.files);
  fs.writeFileSync(out, Buffer.from(await blob.arrayBuffer()));
}
async function pictures(got, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const ext = (type) => ({ 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'application/pdf': '.pdf' }[type] || '');
  const names = [];
  for (const [id, blob] of got.files) {
    const m = live(got.records.media).find((x) => x.id === id);
    if (m && m.kind === 'recording') continue;
    const name = `${id.replace(/[^\w.-]+/g, '_')}${ext(blob.type)}`;
    fs.writeFileSync(path.join(dir, name), Buffer.from(await blob.arrayBuffer()));
    names.push(name);
  }
  return names;
}

module.exports = { load, read, check, propose, pictures };

if (require.main === module) {
  const [what, where, a, b] = process.argv.slice(2);
  const usage = () => { console.error(fs.readFileSync(__filename, 'utf8').split('\n').slice(2, 11).map((l) => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(2); };
  if (!where || !['read', 'pictures', 'check', 'propose'].includes(what)) usage();
  (async () => {
    const got = await load(where);
    if (what === 'read') return console.log(JSON.stringify(read(got, !process.argv.includes('--no-parts')), null, 1));
    if (what === 'pictures') { if (!a) usage(); return console.log((await pictures(got, a)).join('\n')); }
    if (!b) usage();
    const out = check(got, fs.readFileSync(a, 'utf8'));
    out.refused.forEach((x) => console.error('REFUSED', x));
    out.warnings.forEach((x) => console.error('WARNING', x));
    if (what === 'check') fs.writeFileSync(b, JSON.stringify(out.changes, null, 1));
    else await propose(got, out.changes.operations, b, out.changes.reply);
    console.error(`${out.changes.operations.length} operations written to ${b}`);
    process.exitCode = out.refused.length ? 1 : 0;
  })().catch((err) => { console.error(err.message); process.exit(1); });
}
