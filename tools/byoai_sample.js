// A small made-up project as a .vellum copy, to try "Bring your own AI" with: a garden bench on two sheets (a plan and a
// front elevation) with a few drafted lines, dimensions and words, and a model that has its seat board so far.
// Run: node tools/byoai_sample.js <out.vellum>   Used by tests/test_byoai.js. Nothing in it is real.
'use strict';
const fs = require('fs');
const V = require('../js/data/vellumfile.js');
for (const f of ['sheets', 'model']) require(`../js/core/${f}.js`);

const P = 'p-bench-sample', at = '2027-01-01T00:00:00.000Z';
function records() {
  const mine = (r) => Object.assign({ project: P, updated: at }, r);
  const sheet = (id, number, kind, name, x) => mine(V.sheets.make({ id, number, kind, name, x, y: 0, wide: 80, definedBy: `typed: this is a ${kind}` }));
  const item = (id, sheet, r) => mine(Object.assign({ id, sheet, z: 1 }, r));
  return {
    sheets: [sheet('s-a', 'A', 'plan', 'Bench plan', 0), sheet('s-b', 'B', 'front', 'Bench front', 700)],
    items: [
      item('i-seat', 's-a', { kind: 'rect', at: [-30, -9], w: 60, h: 18 }),
      item('i-leg1', 's-a', { kind: 'rect', at: [-26.75, -7.5], w: 3.5, h: 3.5 }),
      item('i-leg2', 's-a', { kind: 'rect', at: [23.25, -7.5], w: 3.5, h: 3.5 }),
      item('i-leg3', 's-a', { kind: 'rect', at: [-26.75, 4], w: 3.5, h: 3.5 }),
      item('i-leg4', 's-a', { kind: 'rect', at: [23.25, 4], w: 3.5, h: 3.5 }),
      item('i-dim', 's-a', { kind: 'dim', mode: 'ortho', orient: 'h', a: [-30, 12], b: [30, 12], at: [0, 14] }),
      item('i-note', 's-a', { kind: 'text', at: [-30, -14], text: 'Seat 2x boards, 1 1/2" thick', h: 1.5 }),
      item('i-front-seat', 's-b', { kind: 'rect', at: [-30, -18], w: 60, h: 1.5 }),
      item('i-front-leg1', 's-b', { kind: 'rect', at: [-26.75, -16.5], w: 3.5, h: 16.5 }),
      item('i-front-leg2', 's-b', { kind: 'rect', at: [23.25, -16.5], w: 3.5, h: 16.5 }),
      item('i-front-dim', 's-b', { kind: 'dim', mode: 'ortho', orient: 'v', a: [32, 0], b: [32, -18], at: [34, -9] }),
    ],
    ops: [mine({ id: 'e-seat', seq: 1, status: 'accepted', rev: 1, batch: 'b-1', author: 'user', sheet: 's-a',
      op: { op: 'add', id: 'seat', shape: 'box', name: 'seat', color: 'wood', center: [0, 0, 17.25], size: [60, 18, 1.5] } })],
    words: [mine({ id: 'w-1', sheet: 's-a', text: 'A garden bench, 60 inches long and 18 deep, seat at 18 inches. Four legs, 3 1/2 inches square.', at: 1000 })],
    media: [],
    notes: [],
  };
}
const project = () => ({ id: P, name: 'Garden bench (sample)', updated: at });
const make = () => V.vellumFile.write(project(), records(), new Map());

module.exports = { P, make, project, records };
if (require.main === module) {
  const out = process.argv[2];
  if (!out) { console.error('usage: node tools/byoai_sample.js <out.vellum>'); process.exit(2); }
  make().then(async (blob) => { fs.writeFileSync(out, Buffer.from(await blob.arrayBuffer())); console.log(`${out}: ${blob.size} bytes`); });
}
