/* Drawing on Vellum: a small way for one part to tell others. on() returns the way to stop. Pure (tests/test_events.js).
   Each listener is told on its own: one that throws does not stop the rest, and the first error is passed on after. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  V.events = function () {
    const heard = new Map();
    return {
      on(name, fn) {
        if (!heard.has(name)) heard.set(name, new Set());
        heard.get(name).add(fn);
        return () => heard.get(name).delete(fn);
      },
      tell(name, what) {
        const now = heard.get(name);
        if (!now) return;
        let first = null;
        for (const fn of [...now]) {                 // one added while telling hears the next time
          if (!now.has(fn)) continue;                // taken away by one told before it
          try { fn(what); } catch (err) { if (first) (root.console || {}).warn && root.console.warn(err); else first = { err }; }
        }
        if (first) throw first.err;
      },
    };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
