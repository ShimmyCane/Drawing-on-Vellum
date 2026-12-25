/* The elevation beside the 3-D wall, drawn as SVG from the engine's own front view (V.views.shapes). v goes down, so
   the height z is -v. */
(function (root) {
  'use strict';
  const V = root.VL, G = V.game;
  const NS = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs, parent) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (parent) parent.append(el);
    return el;
  };
  const points = (pts) => pts.map((p) => p.join(',')).join(' ');
  const say = (svg, x, y, size, text) => { make('text', { x, y, class: 'words', 'font-size': size }, svg).textContent = text; };

  // The stretch of wall in the picture: all of it, or the first opening and a little each side.
  function frame(o, close) {
    const p = o.openings[0];
    const u0 = close && p ? Math.max(0, p.from - 12) : 0, u1 = close && p ? Math.min(o.length, p.from + p.width + 12) : o.length;
    return { u0: u0 - 5, v0: -o.height - 7, w: u1 - u0 + 10, h: o.height + 19 };
  }
  function openings(svg, o, size) {
    for (const p of o.openings) {
      make('rect', { x: p.from, y: -p.head, width: p.width, height: p.head - p.sill, class: 'hole' }, svg);
      const x = p.from + p.width / 2, y = -(p.sill + p.head) / 2;
      say(svg, x, y, size, 'rough opening');
      say(svg, x, y + size * 1.25, size, `${V.formatLength(p.width)} × ${V.formatLength(p.head - p.sill)}`);
    }
  }
  // Stud marks under the wall, and how long it is.
  function ruler(svg, o, size) {
    for (const x of V.wall.marks(o)) make('line', { x1: x + V.wall.T / 2, x2: x + V.wall.T / 2, y1: 1, y2: 3.5, class: 'dim' }, svg);
    make('line', { x1: 0, x2: o.length, y1: 5, y2: 5, class: 'dim' }, svg);
    say(svg, o.length / 2, 5 + size * 1.3, size, `${V.formatLength(o.length)} long · stud marks ${o.oc}" apart`);
  }

  G.createFlat = function (host, onTap) {
    const svg = make('svg', { role: 'img', 'aria-label': 'Elevation of the wall' });
    host.append(svg);
    let scene = null;
    function draw(next) {
      scene = next;
      const o = scene.wall, f = frame(o, scene.close), size = Math.max(f.w / 34, 2.4);
      svg.textContent = '';
      svg.setAttribute('viewBox', `${f.u0} ${f.v0} ${f.w} ${f.h}`);
      openings(svg, o, size);
      // The model is centred on x = 0; u here starts at the wall's left end.
      const wallAt = make('g', { transform: `translate(${o.length / 2} 0)` }, svg);
      for (const s of V.views.shapes({ parts: scene.parts }, { kind: 'front' })) {
        const state = ['wrong', 'picked', 'glow'].find((k) => scene[k].has(s.id)) || '';
        make('polygon', { points: points(s.pts), class: `part ${s.color} ${state}`, 'data-id': s.id }, wallAt);
      }
      for (const s of V.views.shapes({ parts: scene.ghosts }, { kind: 'front' })) make('polygon', { points: points(s.pts), class: 'ghost' }, wallAt);
      ruler(svg, o, size);
    }
    // A tap as { u, z, id, tol }: tol is a finger's half width in inches.
    svg.addEventListener('click', (e) => {
      const m = svg.getScreenCTM();
      if (!scene || !m) return;
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()), u = p.x, z = -p.y;
      const hit = G.partAt(scene.wall, scene.parts, u, z, 0);
      onTap({ u, z, id: hit ? hit.id : null, tol: 16 / m.a });
    });
    // Where (u, z) is on the page, for the tests.
    const toPage = (u, z) => { const p = new DOMPoint(u, -z).matrixTransform(svg.getScreenCTM()); return [p.x, p.y]; };
    return { draw, toPage };
  };
})(window);
