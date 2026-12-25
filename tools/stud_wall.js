// A straight wood stud wall as operations for the model: bottom plate, double top plate, studs on centre, and at each
// opening king studs, jacks, a header, a sill and cripples. Prints { reply, operations } as tools/cmu_wall.js does.
// Usage: node tools/stud_wall.js --id st-n --length 16' --height 9' [--depth 5.5] [--oc 16"] [--header 7.25]
//        [--along x|y] [--at 0,0] [--opening from_left,width,head,sill ...]      (width and head are the rough opening)
// Studs and plates are 1 1/2 in thick. It draws a layout; header and stud sizes are not designed or checked.
'use strict';
const V = require('../js/core/model.js');
require('../js/core/views.js');
require('../js/core/wall.js');

// The layout itself is js/core/wall.js, which the lessons use too.
const wall = (o) => ({ ops: V.wall.layout(o) });

module.exports = { wall };

if (require.main === module) {
  const args = process.argv.slice(2), got = { openings: [] };
  const length = (t) => { const n = V.units.parse(t); if (n === null) throw new Error(`"${t}" is not a length`); return n; };
  const inches = (t) => Number(t.replace(/"$/, ''));
  try {
    for (let i = 0; i < args.length; i += 2) {
      const key = args[i].replace(/^--/, ''), value = args[i + 1];
      if (value === undefined) throw new Error(`--${key} needs a value`);
      if (key === 'opening') { const [from, width, head, sill = '0'] = value.split(','); got.openings.push({ from: length(from), width: length(width), head: length(head), sill: length(sill) }); }
      else if (key === 'length' || key === 'height') got[key] = length(value);
      else if (key === 'depth' || key === 'header' || key === 'oc') got[key] = inches(value);
      else if (key === 'at') got.at = value.split(',').map(length);
      else if (key === 'id' || key === 'along') got[key] = value;
      else throw new Error(`unknown option --${key}`);
    }
    if (!got.id || !got.length || !got.height) throw new Error('need --id, --length and --height');
    const made = wall(got);
    console.log(JSON.stringify({ reply: `${got.id}: ${made.ops.length} pieces.`, operations: made.ops }, null, 1));
  } catch (e) { console.error(e.message); process.exit(2); }
}
