/* Drawing on Vellum: what a tap does, once pointers.js has found that a pointer came down and up without moving. A tap
   on a sheet chooses it; a tap twice comes close; a tap on the bare table takes what lies there, or chooses nothing. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const TWICE = 380; // ms between the two taps of a tap twice

  // hands: as pointers.js is given it. gestures: V.createGestures(app). Gives { tapped(g, e), onBare([x, y]) }.
  V.createTaps = function (app, hands, gestures) {
    const { ground, gesture } = gestures;
    let last = { t: 0, id: null };
    // Something lying on the bare table that a tap takes: V.feature({ bare(app, [x, y]) -> function | null })
    const onBare = (p) => V.commands.features().reduce((got, f) => got || (f.bare && f.bare(app, p)), null);
    function tapped(g, e) {
      const { h, tool } = g;
      if (g.kind === 'corner') return;
      if (h && (h.part === 'fold' || h.part === 'quick')) {
        h.part === 'fold' ? hands.fold(h.sheet) : app.run(h.command.id); // a favourite acts on the sheet in use, whose bar it is
        return;
      }
      const t = performance.now(),
        id = h ? h.sheet.id : null,
        again = id !== null && last.id === id && t - last.t < TWICE;
      last = { t: again ? 0 : t, id };
      // a tap on a 3-D view (not a drag that turned it): V.feature({ pick(app, sheet, at) })
      if (h && h.part === 'body' && h.sheet.kind === 'view') for (const feature of V.commands.features()) if (feature.pick) feature.pick(app, h.sheet, g.from);
      if (tool && h && h.part === 'body' && !again) {
        const on = ground(tool, h, g.from, false);
        if (on) {
          app.usage.touch(tool.id);
          const q = gesture(on, e, g.from);
          q.points.push(q.p);
          if (tool.tap(q) !== false) return;
        }
      }
      if (!h) {
        (onBare(g.from) || (() => hands.choose(null)))();
        return;
      }
      if (again && V.commands.features().some((f) => f.twice && f.twice(app, h.sheet, g.from))) return;
      hands.choose(h.sheet);
      app.usage.clicked(); // what is done next counts toward the favourites on the sheet's bar
      if (again) hands.close(h.sheet, h.part, g.from);
    }
    return { tapped, onBare };
  };
})(window);
