/* Drawing on Vellum: the layers of the model. Each accepted version is a layer: what was accepted together, such as the
   wall framing, the roof framing, the sheathing, the stucco. Its name is the note its parts carry ("Layer 3: Plywood"),
   else "Version 3"; the parts there at the start are version 0. A 3-D view can leave layers out (sheet.layersOff: the
   versions not shown) and show the model up to one of them (sheet.version). Pure (tests/test_layers.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const used = (e) => !!e && !e.deleted && e.status === 'accepted' && Number.isFinite(e.rev) && !!e.op;
  // "Layer 3: Plywood" -> "Plywood": the number is shown apart.
  const named = (note, rev) => {
    const text = String(note || '').trim().replace(/^layer\s*\d+\s*[:.-]\s*/i, '');
    return text || (rev ? `Version ${rev}` : 'At the start');
  };
  // Every layer, lowest first: [{ rev, name, parts: how many parts it adds }].
  function list(entries) {
    const by = new Map();
    for (const e of entries || []) {
      if (!used(e)) continue;
      const l = by.get(e.rev) || { rev: e.rev, notes: new Map(), parts: 0 };
      if (e.op.op === 'add') l.parts++;
      if (e.note) l.notes.set(e.note, (l.notes.get(e.note) || 0) + 1);
      by.set(e.rev, l);
    }
    return [...by.values()]
      .sort((a, b) => a.rev - b.rev)
      .map((l) => {
        const most = [...l.notes].sort((a, b) => b[1] - a[1])[0];
        return { rev: l.rev, name: named(most && most[0], l.rev), parts: l.parts };
      });
  }
  // The ids of the parts added in the versions given (a Set or a list).
  function partsIn(entries, revs) {
    const want = new Set(revs || []),
      out = new Set();
    if (!want.size) return out;
    for (const e of entries || []) if (used(e) && want.has(e.rev) && e.op.op === 'add' && e.op.id) out.add(e.op.id);
    return out;
  }
  // The layers a view leaves out, kept in order and without repeats; an empty list is none (null).
  const off = (list) => {
    const out = [...new Set((list || []).filter(Number.isFinite))].sort((a, b) => a - b);
    return out.length ? out : null;
  };
  const toggle = (list, rev) => off((list || []).includes(rev) ? list.filter((r) => r !== rev) : (list || []).concat(rev));

  V.layers = { list, partsIn, off, toggle, named };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
