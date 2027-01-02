/* Drawing on Vellum: how much canvas memory the page may hold, written once, and the rule that picks what a cache lets
   go. Every cache of pictures (board/images.js, board/sizes.js, board/body.js) keeps to its share. Pure
   (tests/test_budget.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const MB = 1024 * 1024;
  // Safari on an iPad stops drawing into canvases, or reloads the tab, once all the canvases of a page hold about 384 MB
  // (widely reported; not measured here). A canvas that is let go still counts until it is collected, so a cache frees
  // what it drops (free, below).
  const PAGE = 384 * MB;
  // Kept for what no cache holds: the board's two screen canvases (about 22 MB each on the largest iPad at 2x), the 3-D
  // renderer's own canvas, a PDF page being read in (up to 4500 px, about 60 MB), and the small pictures of lists.
  const ROOM = 128 * MB;
  // The rest, shared out by what each is for. A page of a print set is the largest picture there is, so prints have most.
  const SHARE = {
    prints: 128 * MB, // decoded pages of print sets and pictures on sheets (images.js)
    sheets: 88 * MB, // kept pictures of drawings and their close-ups (sizes.js)
    stills: 40 * MB, // 3-D stills (body.js): two at the largest size
  };
  // Safari on iOS draws nothing into one canvas of more than 4096 x 4096 pixels (16,777,216), whatever its shape
  // (widely reported; not measured here). A little under that, so rounding never crosses it.
  const AREA = 16 * 1000 * 1000;
  const side = (n) => (Number.isFinite(n) && n > 0 ? n : 0);      // a side that is not a number holds nothing
  const bytes = (w, h) => side(w) * side(h) * 4;

  // Which to let go, the longest unused first: [{ key, bytes, seen, tiny }] -> keys. Tiny ones are counted, not weighed:
  // at most tinyMost of them stay. Nothing in use now (seen >= now) goes, even over the budget. An entry whose size is not a
  // number weighs nothing, and one with no time it was seen is the oldest, so one broken entry never empties the cache.
  function evict(list, now, budget, tinyMost) {
    const weigh = (e) => (e.tiny ? 0 : side(e.bytes)), when = (e) => (Number.isFinite(e.seen) ? e.seen : -Infinity);
    let held = list.reduce((n, e) => n + weigh(e), 0),
      tiny = list.filter((e) => e.tiny).length;
    const out = [];
    for (const e of list.slice().sort((a, b) => when(a) - when(b) || 0)) {
      if (when(e) >= now || (e.tiny ? tiny <= tinyMost : held <= budget)) continue;
      if (e.tiny) tiny--;
      else held -= weigh(e);
      out.push(e.key);
    }
    return out;
  }
  // Gives a canvas's memory back now, or closes a decoded bitmap. Anything else (an <img>, nothing) is left as it is.
  // Only for what nothing else may still hold.
  function free(c) {
    if (!c) return;
    if (typeof c.close === 'function') c.close();
    else if (typeof c.getContext === 'function') c.width = c.height = 0;
  }
  // How much to shrink a canvas of w by h pixels so that Safari on iOS will draw into it: 1 if it fits as it is.
  const fit = (w, h) => (side(w) * side(h) > AREA ? Math.sqrt(AREA / (side(w) * side(h))) : 1);
  V.budget = { MB, PAGE, ROOM, SHARE, AREA, bytes, evict, free, fit };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
