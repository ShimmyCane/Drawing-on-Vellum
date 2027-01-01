/* Drawing on Vellum: a saved layout is where the sheets lie, never what is on them: { at, sheets: [{ id, x, y, w, h, z,
   folded, liesOn, order, opacity }] }. A project keeps three, in project.layouts. Pure (tests/test_layouts.js).       */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('./sheets.js');
  const S = V.sheets, SLOTS = 3, FIELDS = ['x', 'y', 'w', 'h', 'z', 'folded', 'liesOn', 'order', 'opacity'], GAP = 46;
  const pick = (s) => Object.fromEntries(FIELDS.map((k) => [k, s[k] === undefined ? null : s[k]]));
  const slots = (project) => Array.from({ length: SLOTS }, (_, i) => (project && project.layouts && project.layouts[i]) || null);
  const snapshot = (list, at) => ({ at, sheets: list.filter(S.shown).map((s) => Object.assign({ id: s.id }, pick(s))) });
  const same = (a, b) => (a === undefined ? null : a) === (b === undefined ? null : b) || JSON.stringify(a) === JSON.stringify(b);

  // Sheets made since the save: one laid on another goes with it; the others float in a row under the layout.
  function settle(now, fresh) {
    const old = [...now.values()].filter((s) => !fresh.has(s.id));
    let x = old.length ? Math.min(...old.map((s) => s.x)) : 0;
    const y = old.length ? Math.max(...old.map((s) => s.y + S.room(s).h)) + GAP : 0;
    for (const s of now.values()) {
      if (!fresh.has(s.id) || (s.liesOn && now.has(s.liesOn))) continue;
      Object.assign(s, { x, y, liesOn: null, opacity: null });
      x += S.room(s).w + 40;
    }
    let z = S.topZ([...now.values()]);
    for (const s of now.values()) {
      const base = fresh.has(s.id) && s.liesOn && now.get(s.liesOn);
      if (base) Object.assign(s, { x: base.x, y: base.y, w: base.w, h: base.h, folded: base.folded, z: ++z });
    }
  }
  // The window keeps the shape of its frame, and sheets that lie together show the same place.
  function windows(now, was) {
    for (const s of now.values()) {
      if (s.kind === 'view' || !s.window) continue;
      const before = was.get(s.id);
      if (before.w !== s.w || before.h !== s.h) s.window = S.shape(s.window, S.aspect(s));
    }
    for (const s of now.values()) {
      const base = s.liesOn && now.get(s.liesOn);
      if (base && s.kind !== 'view' && base.kind !== 'view' && base.window) s.window = base.window;
    }
  }
  // Gives what to change to have the sheets where the layout had them: [[id, fields], ...]. Archived sheets stay away.
  function restore(list, layout) {
    if (!layout || !Array.isArray(layout.sheets)) return [];      // a layout with no sheets list says nothing to move
    const present = list.filter(S.shown), was = new Map(present.map((s) => [s.id, s]));
    const saved = new Map(layout.sheets.map((q) => [q.id, q])), now = new Map(), fresh = new Set();
    for (const s of present) {
      const q = saved.get(s.id);
      if (!q) fresh.add(s.id);
      const next = Object.assign({}, s, q ? pick(q) : null);
      if (next.liesOn && !was.has(next.liesOn)) Object.assign(next, { liesOn: null, opacity: null });
      now.set(s.id, next);
    }
    settle(now, fresh);
    windows(now, was);
    const out = [];
    for (const [id, s] of now) {
      const changed = FIELDS.concat('window').filter((k) => !same(was.get(id)[k], s[k]));
      if (changed.length) out.push([id, Object.fromEntries(changed.map((k) => [k, s[k] === undefined ? null : s[k]]))]);
    }
    return out;
  }
  V.layouts = { SLOTS, slots, snapshot, restore };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
