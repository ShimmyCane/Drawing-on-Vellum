/* Drawing on Vellum: the drafting table of V1.7.0, painted: a floor, a wooden table with a cover and a lamp on it, the
   toolchest in the corner and the tools lying round the sheets (core/desk.js says where). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const COVERS = { green: { name: 'Green', top: '#93a896' }, maple: { name: 'Maple', top: '#dcb884' }, ivory: { name: 'Ivory', top: '#ddd6c1' } };
  const FLOOR = '#6f736e';
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  let grain = null;
  const speckle = () =>
    grain ||
    (grain = V.paint.tile(420, 420, (c, w, h) => {
      const r = V.paint.seeded(9);
      for (let i = 0; i < 26000; i++) {
        c.fillStyle = `rgba(${r() > 0.5 ? '20,40,30' : '255,255,255'},${r() * 0.09})`;
        c.fillRect(r() * w, r() * h, 1.2, 1.2);
      }
    }));

  function floor(c, box, z, size) {
    const [x, y, w, h] = box;
    c.fillStyle = FLOOR;
    c.fillRect(0, 0, size.w, size.h);
    for (let i = 6; i > 0; i--) {
      const o = i * 9 * clamp(z, 0.25, 1.2);
      c.fillStyle = 'rgba(22,22,16,.075)';
      c.fillRect(x - o * 0.6, y - o * 0.2, w + o * 1.2, h + o * 1.7);
    }
    const deep = clamp(16 * z, 5, 26), g = c.createLinearGradient(0, y + h, 0, y + h + deep); // the front edge, seen from above
    g.addColorStop(0, '#b07c4a');
    g.addColorStop(1, '#6b4526');
    c.fillStyle = g;
    c.fillRect(x, y + h - 1, w, deep + 1);
  }
  function lip(c, box, z) {
    const [x, y, w, h] = box, wide = clamp(11 * z, 3, 16);
    c.strokeStyle = '#b9793f';
    c.lineWidth = wide;
    c.strokeRect(x + wide / 2, y + wide / 2, w - wide, h - wide);
    c.strokeStyle = 'rgba(255,240,205,.5)';
    c.lineWidth = 1;
    c.strokeRect(x + 1, y + 1, w - 2, h - 2);
    c.strokeStyle = 'rgba(60,34,12,.45)';
    c.strokeRect(x + wide, y + wide, w - 2 * wide, h - 2 * wide);
  }
  function chest(c, b) {
    c.fillStyle = 'rgba(20,15,8,.14)';
    for (let i = 4; i > 0; i--) c.fillRect(b.x - i, b.y + 4, b.w + i * 5, b.h + i * 4);
    c.fillStyle = '#7d5030';
    c.fillRect(b.x, b.y, b.w, b.h);
    c.strokeStyle = '#4b2d16';
    c.lineWidth = 2;
    c.strokeRect(b.x, b.y, b.w, b.h);
    const n = 6, each = (b.h - 14) / n;
    for (let i = 0; i < n; i++) {
      const y = b.y + 8 + i * each;
      c.fillStyle = '#bd8653';
      c.fillRect(b.x + 9, y, b.w - 18, each - 5);
      c.fillStyle = 'rgba(255,225,170,.5)';
      c.fillRect(b.x + 9, y, b.w - 18, 1.6);
      c.fillStyle = 'rgba(60,35,10,.55)';
      c.fillRect(b.x + b.w / 2 - 20, y + 13, 40, 3);
      c.fillStyle = '#ead79f';
      c.fillRect(b.x + b.w / 2 - 20, y + 8, 40, 6);
    }
  }
  // full: one sheet fills the screen, so only the surface shows. o: { cover, held, bare } (bare: no tools, as on a phone).
  function paint(c, t, camera, size, full, o) {
    const z = camera.zoom, [x, y] = V.camera.toScreen(camera, t.x0, t.y0), box = [x, y, (t.x1 - t.x0) * z, (t.y1 - t.y0) * z];
    const inside = full || (x < -30 && y < -30 && x + box[2] > size.w + 30 && y + box[3] > size.h + 30);
    if (!inside) floor(c, box, z, size);
    c.save();
    if (!inside) {
      c.beginPath();
      c.rect(...box);
      c.clip();
    }
    c.fillStyle = (COVERS[o.cover] || COVERS.green).top;
    c.fillRect(0, 0, size.w, size.h);
    const [ox, oy] = V.camera.toScreen(camera, 0, 0), k = Math.max(z, 0.3);
    c.save();
    c.translate(ox, oy);
    c.scale(k, k);
    c.fillStyle = c.createPattern(speckle(), 'repeat');
    c.fillRect(-ox / k, -oy / k, size.w / k, size.h / k);
    c.restore();
    const cx = x + box[2] * 0.32, cy = y + box[3] * 0.12, far = Math.max(box[2], box[3], 210) * 0.95;
    const light = c.createRadialGradient(cx, cy, 10, cx, cy, far);
    light.addColorStop(0, 'rgba(255,250,225,.30)');
    light.addColorStop(0.55, 'rgba(255,250,225,0)');
    light.addColorStop(1, 'rgba(30,30,20,.20)');
    c.fillStyle = light;
    c.fillRect(0, 0, size.w, size.h);
    c.restore();
    if (!inside) lip(c, box, z);
    if (full || o.bare || z < 0.09) return;
    c.save();
    c.translate(x - t.x0 * z, y - t.y0 * z);
    c.scale(z, z);
    chest(c, V.desk.chestAt(t));
    for (const [id, sx, sy, a] of V.desk.spots(t)) (V.desk.RUNS[id] === `tool:${o.held}` ? V.toolArt.place : V.toolArt.put)(c, id, sx, sy, a, V.desk.SIZE);
    c.restore();
  }
  V.deskTable = { COVERS, paint };
})(window);
