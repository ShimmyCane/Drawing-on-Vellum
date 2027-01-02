/* Drawing on Vellum: a wall as an ordered list of layers, inside first, and the checks the research notes make mechanical:
   where the dew point falls (a steady-state temperature profile), whether vapour piles up at a cold face (a simple Glaser
   pass), and whether water has a plane to run down and a way out. A teaching aid: it is not an engineering or code check,
   and it leaves out air leaks, rain, sun, stored moisture and time. Nothing here draws. Pure (tests/test_assembly.js).

   A layer: { name, r, thickness (inches), perm (US perms for the layer as built), role, kind }. r is the layer's own
   R-value, in any one system for the whole list (the profile only needs the shares). role is one of 'film', 'finish',
   'vapour', 'insulation', 'framing', 'sheathing', 'wrb' (the drainage plane), 'gap', 'cladding'. kind names a cladding
   ('brick', 'stone', 'stucco', 'lap') for the gap it wants. Sources and the numbers they rest on: research/02_water,
   research/07_wood_construction and research/08_cmu_construction. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const A = 17.62, B = 243.12;                     // Magnus constants over water, degrees C (research/02_water, section 3)
  const TIGHT = 0.1;                               // perms: the usual line for a vapour-tight layer (Class I); not in the research yet
  const RETARDER = 1;                              // perms: at or under this a layer slows vapour enough to count (Class II)
  // Gap wanted behind each cladding, inches. A PNNL flashing guide, quoted in research/07_wood_construction section 7;
  // seen as a search result only, not confirmed.
  const GAP = { brick: 1, stone: 1, stucco: 0.75, lap: 0.0625 };
  const MASONRY = ['brick', 'stone'];

  const toC = (t, unit) => (unit === 'F' ? (t - 32) * 5 / 9 : t);
  const fromC = (t, unit) => (unit === 'F' ? t * 9 / 5 + 32 : t);
  const num = (n) => Number.isFinite(n) && n >= 0;
  // The dew point of air at t degrees C and rh (0..1), by the Magnus formula.
  function dewPoint(t, rh) {
    if (!(rh > 0 && rh <= 1)) throw new Error('relative humidity is a share from 0 to 1, as 0.4 for 40%');
    const g = Math.log(rh) + A * t / (B + t);
    return B * g / (A - g);
  }
  // The pressure of vapour in saturated air at t degrees C, hPa.
  const saturation = (t) => 6.112 * Math.exp(A * t / (B + t));

  // The temperature at each face, inside to outside. faces[i] is the inside face of layer i; faces[n] the outside.
  function faces(layers, tin, tout) {
    if (!layers.length) throw new Error('a wall needs at least one layer');
    layers.forEach((l, i) => { if (!num(l.r)) throw new Error(`layer ${i + 1} (${l.name || 'no name'}) needs an R-value`); });
    const total = layers.reduce((n, l) => n + l.r, 0);
    if (!(total > 0)) throw new Error('the layers add up to no R-value');
    const out = [tin];
    let r = 0;
    for (const l of layers) { r += l.r; out.push(tin - (tin - tout) * r / total); }
    return { at: out, total };
  }

  // c: { inside: { t, rh }, outside: { t, rh? }, unit: 'C' | 'F' }. Temperatures come back in the same unit.
  // plane: the first place, going out, where the wall is as cold as the inside air's dew point, or null.
  function dew(layers, c) {
    const unit = c.unit || 'C', tin = toC(c.inside.t, unit), tout = toC(c.outside.t, unit);
    const { at, total } = faces(layers, tin, tout), td = dewPoint(tin, c.inside.rh);
    let plane = null;
    for (let i = 0; i < layers.length && !plane; i++) {
      if (at[i] <= td) plane = { layer: i, at: 0 };                            // already that cold at its inside face
      else if (at[i + 1] <= td) plane = { layer: i, at: (at[i] - td) / (at[i] - at[i + 1]) };
    }
    if (plane) {
      const before = layers.slice(0, plane.layer).reduce((n, l) => n + l.r, 0);
      Object.assign(plane, { name: layers[plane.layer].name, r: before + plane.at * layers[plane.layer].r, share: (before + plane.at * layers[plane.layer].r) / total });
    }
    return { dew: fromC(td, unit), faces: at.map((t) => fromC(t, unit)), total, plane, vapour: glaser(layers, at, tin, tout, c) };
  }

  // Vapour pressure at each face, falling in step with each layer's resistance to vapour (1 / perm), against the most the
  // air could hold at that face's temperature. Only when every layer but the films has a perm and the outside has an rh.
  // It flags faces only: a full Glaser pass would go on to work out how much water collects and where it goes.
  function glaser(layers, at, tin, tout, c) {
    const missing = layers.map((l, i) => i).filter((i) => layers[i].role !== 'film' && !(layers[i].perm > 0));
    if (missing.length || !(c.outside.rh > 0)) return { done: false, missing, why: missing.length ? 'some layers have no perm' : 'the outside air needs an rh' };
    const res = layers.map((l) => (l.role === 'film' ? 0 : 1 / l.perm)), total = res.reduce((n, x) => n + x, 0);
    const pin = c.inside.rh * saturation(tin), pout = c.outside.rh * saturation(tout);
    const p = [pin];
    let sum = 0;
    for (const x of res) { sum += x; p.push(pin - (pin - pout) * (total ? sum / total : 1)); }
    const wet = p.map((q, i) => i).filter((i) => i > 0 && i < layers.length && p[i] > saturation(at[i]));
    return { done: true, pressure: p, most: at.map(saturation), wet };
  }

  // { id, title, why, ok: true | false | null (cannot tell from what the layers say), layers: [indices] }
  const rule = (id, title, why, ok, layers) => ({ id, title, why, ok, layers: layers || [] });
  const find = (layers, role) => layers.map((l, i) => i).filter((i) => layers[i].role === role);

  // What water and wind need of the layers. base: { flashing, weeps } at the foot of the wall, when the section says.
  function water(layers, base) {
    const wrb = find(layers, 'wrb'), clad = find(layers, 'cladding'), out = wrb.length ? Math.max(...wrb) : -1, skin = clad.length ? Math.min(...clad) : -1;
    const kind = skin >= 0 ? layers[skin].kind : null, want = GAP[kind];
    const gaps = find(layers, 'gap').filter((i) => i > out && i < skin), gap = gaps.reduce((n, i) => n + (layers[i].thickness || 0), 0);
    const framed = find(layers, 'framing').length > 0, braced = find(layers, 'sheathing').length > 0;
    const foot = base || {};
    return [
      rule('plane', 'A drainage plane', 'Water gets past every cladding. A water-resistive barrier behind it is the plane it runs down.', wrb.length > 0, wrb),
      rule('plane-inside', 'The plane is behind the cladding', 'The barrier has to sit inside the cladding to catch what gets through.',
        !wrb.length || skin < 0 ? null : out < skin, wrb.concat(clad)),
      rule('gap', 'A gap to drain and dry', want === undefined ? 'Say what the cladding is (brick, stone, stucco or lap) to check its gap.'
        : `Behind ${kind} the research quotes a gap of about ${want} in, so water can run down and the back can dry.`,
        want === undefined || out < 0 ? null : gap + 1e-9 >= want, gaps),
      rule('foot', 'A way out at the bottom', 'At the foot of the wall, flashing carries the water out past the face. Masonry also needs weeps just above it.',
        base === undefined ? null : !!foot.flashing && (!MASONRY.includes(kind) || !!foot.weeps)),
      rule('brace', 'Sheathing or bracing', 'A bare stud frame racks sideways. Sheathing or a brace turns it into a wall that stands up to wind.',
        framed ? braced || !!foot.braced : null, find(layers, 'sheathing')),
    ];
  }

  // What vapour needs of the layers, given a dew() result.
  function vapour(layers, d) {
    const slow = layers.map((l, i) => i).filter((i) => layers[i].role === 'vapour' || layers[i].perm <= RETARDER);
    const tight = layers.map((l, i) => i).filter((i) => layers[i].perm <= TIGHT);
    const warm = d.plane ? slow.filter((i) => i < d.plane.layer) : [];
    return [
      // Where it falls is information, not a pass or a fail: the next rule asks what keeps vapour from it.
      rule('dew', 'Where the dew point falls', d.plane ? `The wall is as cold as the inside air's dew point ${Math.round(d.plane.at * 100)}% of the way`
        + ` through the ${d.plane.name || 'layer'}.` : 'The wall stays warmer than the inside air\'s dew point all the way out.',
      d.plane ? null : true, d.plane ? [d.plane.layer] : []),
      rule('warm-side', 'A vapour retarder on the warm side', 'Vapour that reaches the cold plane can condense. A retarder inside the plane keeps most of it back.',
        d.plane ? warm.length > 0 : null, warm),
      rule('two-tight', 'Not two vapour-tight layers', 'Two layers that vapour cannot pass can trap water between them.', tight.length < 2, tight),
      rule('wet', 'No face where vapour piles up',
        d.vapour.done ? 'At each face, the vapour that gets there against what air that cold can hold.' : `Cannot tell: ${d.vapour.why}.`,
        d.vapour.done ? !d.vapour.wet.length : null, d.vapour.done ? d.vapour.wet : d.vapour.missing),
    ];
  }

  // Every check at once: { dew, rules }.
  function check(layers, c, base) { const d = dew(layers, c); return { dew: d, rules: vapour(layers, d).concat(water(layers, base)) }; }

  // Pieces of one membrane up the wall, [{ name, z0, z1, d }], d how far out it lies. Where two overlap, the upper one must
  // be outside the lower, like shingles, so water running down stays on the outside. -> [{ upper, lower }] that are wrong.
  function laps(pieces) {
    const wrong = [];
    pieces.forEach((a, i) => pieces.forEach((b, j) => {
      const upper = a.z1 > b.z1 && a.z0 < b.z1 && a.z0 >= b.z0;     // a starts inside b's height and goes higher
      if (i !== j && upper && !(a.d > b.d)) wrong.push({ upper: i, lower: j });
    }));
    return wrong;
  }

  V.assembly = { dewPoint, saturation, faces, dew, glaser, water, vapour, check, laps, GAP, TIGHT, RETARDER };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
