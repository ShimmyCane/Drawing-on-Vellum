/* Drawing on Vellum: the measures of the drafting table of V1.7.0: how large it is, where each tool lies on it, where the
   toolchest stands, and what is under a finger. All in board units. Pure (tests/test_desk.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const HOME = { x0: -90, y0: -90, x1: 1650, y1: 1224 }; // the table when it is empty
  const NEAR = { left: 90, top: 90, right: 330, bottom: 190 }; // clear table round the sheets: the tools lie right and below
  const CHEST = { w: 168, h: 196 };
  const SIZE = 1.25; // a tool's length on the table, times 170 units
  // A tool on the table, and the command that picks it up.
  const RUNS = { h2: 'tool:h2', hb: 'tool:hb', b2: 'tool:b2', red: 'tool:pencil', fine: 'tool:fine', bold: 'tool:bold', marker: 'tool:marker',
    scale: 'tool:measure', curve: 'tool:curve', tri: 'tool:triangle', shield: 'tool:shield', brush: 'tool:brush', rubber: 'tool:erase', chest: 'app.tools' };
  // How much of its picture each fills: [left, top, right, bottom].
  const BOX = { tri: [0, -48, 140, 34], curve: [-2, -28, 152, 32], scale: [0, -13, 168, 13], rubber: [0, -14, 74, 14], shield: [0, -25, 96, 25],
    brush: [0, -8, 174, 33], marker: [0, -11, 140, 11] };
  const boxOf = (id) => BOX[id] || [0, -8, 168, 8];

  // The table these sheets need. b: the box round them, or null.
  function edges(b) {
    if (!b) return Object.assign({}, HOME);
    return { x0: Math.min(HOME.x0, b.x0 - NEAR.left), y0: Math.min(HOME.y0, b.y0 - NEAR.top),
      x1: Math.max(HOME.x1, b.x1 + NEAR.right), y1: Math.max(HOME.y1, b.y1 + NEAR.bottom) };
  }
  const chestAt = (t) => ({ x: t.x1 - CHEST.w - 46, y: t.y0 + 40, w: CHEST.w, h: CHEST.h });
  // Where each tool lies: [id, x, y, turned by].
  function spots(t) {
    const x = t.x1 - 268, y = t.y0 + 290, b = t.y1 - 84, l = t.x0 + 80;
    const down = [['h2', 6, 0.05], ['hb', -8, -0.04], ['b2', 10, 0.06], ['red', -4, -0.05], ['fine', 8, 0.03], ['bold', -6, -0.05], ['marker', 4, 0.04]]
      .map(([id, dx, a], i) => [id, x + dx, y + i * 56, a]);
    const along = [['scale', 0, 0, -0.04], ['curve', 262, 6, 0.08], ['tri', 520, 22, -0.03], ['shield', 742, 0, 0.12], ['brush', 930, -4, -0.05],
      ['rubber', 1196, 2, -0.16]].map(([id, dx, dy, a]) => [id, l + dx, b + dy, a]);
    return down.concat(along);
  }
  // The tool at a point of the board, or 'chest', or null. near: how far off a finger may be, in board units.
  function touch(t, p, near) {
    const c = chestAt(t);
    if (p[0] >= c.x - near && p[0] <= c.x + c.w + near && p[1] >= c.y - near && p[1] <= c.y + c.h + near) return 'chest';
    let best = null,
      least = near;
    for (const [id, x, y, a] of spots(t)) {
      const dx = (p[0] - x) / SIZE, dy = (p[1] - y) / SIZE, u = dx * Math.cos(a) + dy * Math.sin(a), v = dy * Math.cos(a) - dx * Math.sin(a);
      const [l, top, r, b] = boxOf(id), off = Math.hypot(Math.max(l - u, 0, u - r), Math.max(top - v, 0, v - b)) * SIZE;
      if (off <= least) {
        best = id;
        least = off;
      }
    }
    return best;
  }
  V.desk = { HOME, SIZE, RUNS, boxOf, edges, chestAt, spots, touch };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
