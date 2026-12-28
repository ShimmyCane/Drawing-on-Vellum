/* Drawing on Vellum: the favourite commands on the name bar of the sheet in use, left of Fold. They are the commands run
   first after a click on a sheet, most often first (state/usage.js), filled up with a fixed set, which is all there is
   when counting is off. The board draws them and runs them (app.favourites); this says which. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const MOST = 4,
    DAYS = 60;
  const STANDARD = ['sheet.hide', 'sheet.quickname', 'sheet.duplicate', 'look.full'];
  // Two commands that are one button: only one of them can be done at a time.
  const PAIR = { 'sheet.hide': 'sheet.show', 'sheet.show': 'sheet.hide' };

  // ---------- the rules; pure ----------
  // ranked: ids, most used first. offered(id): may it be shown now. Gives up to `most` ids, filled from the fixed set.
  function choose(ranked, offered, most) {
    const out = [],
      seen = new Set();
    for (const first of ranked.concat(STANDARD)) {
      for (const id of [first, PAIR[first]]) {
        if (!id || seen.has(id) || out.length >= most) continue;
        seen.add(id);
        if (offered(id)) out.push(id);
      }
    }
    return out;
  }
  V.favouriteRules = { choose, STANDARD, MOST };

  // ---------- on the page ----------
  V.feature({
    id: 'favourites',
    start(app) {
      let kept = { of: null, ranked: [] };
      const drawing = (c) => V.icons.SET[c.icon] || V.icons.SET[V.icons.ALIAS[c.icon]];
      const offered = (id) => {
        const c = V.commands.get(id);
        return !!c && !!drawing(c) && (!app.ui.phone() || !!c.phone) && V.commands.can(app, id);
      };
      // The order holds while one sheet is in use, so a button does not move from under the finger.
      const ranked = () => {
        const on = app.ui.pref('usage', true) !== false,
          of = `${app.session.get().sheet}|${on}`;
        if (kept.of !== of) kept = { of, ranked: on ? app.usage.after(DAYS) : [] };
        return kept.ranked;
      };
      app.favourites = () =>
        choose(ranked(), offered, MOST).map((id) => {
          const c = V.commands.get(id);
          return { id, name: c.name, d: drawing(c) };
        });
      // What can be done changes with what is picked, too: paint the bar again when its buttons change.
      let shown = '';
      const look = () => {
        const now = app.sheet() ? app.favourites().map((f) => f.id).join() : '';
        if (now !== shown) app.board.redraw();
        shown = now;
      };
      app.session.on('change', ({ now, was }) => {
        if (now.sheet !== was.sheet) kept.of = null; // chosen again, it is ordered again
        look();
      });
      app.doc.on('change', look);
    },
  });
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
