/* Drawing on Vellum: kept pictures of drawings, so that what does not change is not painted again. A drawing is kept
   at the smallest of a few widths that looks sharp, or, close up, exactly as it shows on the screen. A line added on top
   is painted onto the picture there is. All of them, close-ups too, keep to one share of the page's budget
   (core/budget.js), and a picture let go gives its memory back at once. The choices are pure (tests/test_board.js,
   tests/test_budget.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('../core/budget.js');
  const B = V.budget;
  const STEPS = [320, 800, 1600],
    LEVEL = ['card', 'preview', 'preview'],
    BUDGET = B.SHARE.sheets,
    LIVE = 3,
    TIME = 9;
  // The step for a sheet so many device pixels wide; -1: paint it as it shows.
  const stepFor = (wide) => STEPS.findIndex((n) => n >= wide * 0.85);
  // Has only the top of the list grown? The number of new items, or -1.
  function grown(was, now) {
    if (now.length <= was.length) return -1;
    for (let i = 0; i < was.length; i++) if (was[i] !== now[i]) return -1;
    return now.slice(was.length).some((it) => it.back || it.kind === 'picture') ? -1 : now.length - was.length;
  }
  const same = (a, b) => a.length === b.length && a.every((n, i) => n === b[i]);
  // Which kept pictures to let go: [{ w, h, seen, live }] -> their places in the list, steps listed before close-ups.
  // A close-up unused for 30 paintings goes, and so do all but the `most` last used; then the longest unused of all,
  // close-ups counted, until they fit the budget. Nothing shown in this painting (seen >= clock) goes.
  function toDrop(list, clock, budget, most) {
    const lives = list.map((e, at) => ({ e, at })).filter((q) => q.e.live),
      out = new Set();
    lives.sort((a, b) => a.e.seen - b.e.seen);
    lives.forEach((q, i) => {
      if (q.e.seen < clock - 30 || (q.e.seen < clock && lives.length - i > most)) out.add(q.at);
    });
    const left = list.map((e, at) => ({ key: at, seen: e.seen, bytes: B.bytes(e.w, e.h) })).filter((q) => !out.has(q.key));
    for (const at of B.evict(left, clock, budget, 0)) out.add(at);
    return [...out];
  }
  V.sizes = { STEPS, BUDGET, LIVE, stepFor, grown, same, toDrop };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = V;
    return;
  }

  // body: board/body.js. images: for what was not read yet when a picture was made.
  V.createSizes = function (body, images) {
    const kept = new Map(); // sheet id -> { steps: [entry, entry, entry], live: entry }
    let clock = 0,
      until = 0,
      later = false,
      made = 0;
    const of = (s) => {
      let k = kept.get(s.id);
      if (!k) kept.set(s.id, (k = { steps: [], live: null }));
      return k;
    };
    const canvas = (old, w, h) => {
      const c = old || document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c;
    };
    const fresh = (e, now) => !!e && e.items === now.items && same(e.deps, now.deps) && ![...e.missing].some((key) => images.ready(key));

    // Brings a kept picture up to date. draw(ctx, o) paints all of it; o are the painter's settings.
    function update(e, s, now, o, w, h, place) {
      const add = e && e.w === w && e.h === h && same(e.deps, now.deps) && !e.missing.size ? grown(e.items, now.items) : -1;
      if (add > 0) {
        const c = e.canvas.getContext('2d');
        c.save();
        place(c);
        c.beginPath();
        c.rect(o.box.x, o.box.y, o.box.w, o.box.h);
        c.clip();
        c.globalAlpha = V.paper.inkAlpha(s);
        for (const it of now.items.slice(-add)) V.paint.item(c, it, Object.assign({ win: s.window, px: s.window.w / o.box.w, images }, o));
        c.restore();
        return Object.assign(e, { items: now.items });
      }
      const cv = canvas(e && e.canvas, w, h),
        c = cv.getContext('2d'),
        missing = new Set();
      c.save();
      place(c);
      c.imageSmoothingQuality = 'high';
      body.paint(c, s, Object.assign({ missing, images }, o));
      c.restore();
      made++;
      return { canvas: cv, w, h, items: now.items, deps: now.deps, missing, seen: clock };
    }
    function step(s, i, now) {
      const k = of(s),
        w = STEPS[i],
        h = Math.max(1, Math.round((w * s.h) / s.w));
      return (k.steps[i] = update(k.steps[i], s, now, { box: { x: 0, y: 0, w, h: (w * s.h) / s.w }, dpr: 1, level: LEVEL[i] }, w, h, () => {}));
    }
    const nearest = (k, i) => [i, i + 1, i - 1, i + 2, i - 2].map((n) => k.steps[n]).find(Boolean) || null;
    function put(ctx, e, box) {
      e.seen = clock;
      ctx.drawImage(e.canvas, box.x, box.y, box.w, box.h);
    }

    // Far off: one of the steps. now: it must be right in this painting, however long it takes.
    function stepped(ctx, s, f, i, now, must) {
      const k = of(s);
      let e = k.steps[i];
      if (!fresh(e, now)) {
        if (must || performance.now() < until) e = step(s, i, now);
        else {
          later = true;
          e = nearest(k, i);
        }
      }
      if (e) put(ctx, e, f.body);
      else {
        ctx.save();
        ctx.globalAlpha = V.paper.paperAlpha(s);
        ctx.fillStyle = '#fffdf6';
        ctx.fillRect(f.body.x, f.body.y, f.body.w, f.body.h);
        ctx.restore();
      }
    }
    // Close up: what shows of it, in device pixels.
    function part(f, size, dpr) {
      const x0 = Math.max(0, f.body.x),
        y0 = Math.max(0, f.body.y),
        x1 = Math.min(size.w, f.body.x + f.body.w),
        y1 = Math.min(size.h, f.body.y + f.body.h);
      const px = Math.floor(x0 * dpr),
        py = Math.floor(y0 * dpr);
      return { x: px, y: py, w: Math.max(1, Math.ceil(x1 * dpr) - px), h: Math.max(1, Math.ceil(y1 * dpr) - py) };
    }
    function closeUp(ctx, s, f, now, o) {
      const k = of(s),
        r = part(f, o.size, o.dpr),
        at = [r.x - f.body.x * o.dpr, r.y - f.body.y * o.dpr],
        zoom = f.body.w,
        e = k.live;
      const there = e && e.zoom === zoom && e.w === r.w && e.h === r.h && Math.abs(e.at[0] - at[0]) < 0.01 && Math.abs(e.at[1] - at[1]) < 0.01;
      const win = s.window,
        per = win.w / f.body.w,
        sight = { u0: win.u0 + (at[0] / o.dpr) * per, v0: win.v0 + (at[1] / o.dpr) * per, w: (r.w / o.dpr) * per, h: (r.h / o.dpr) * per };
      const how = { box: f.body, dpr: o.dpr, level: f.body.w < 260 ? 'card' : 'live', sight, hide: o.hide };
      if (!there && o.moving) {
        if (V.paint.weight(now.items) < 5000 && !s.model) {
          body.paint(ctx, s, how);
          return;
        }
        const under = k.steps[2] || k.steps[1] || k.steps[0];
        if (under || !e) {
          if (under) put(ctx, under, f.body);
          else stepped(ctx, s, f, 1, now, true);
        }
        if (e && same(e.deps, now.deps)) {
          const q = f.body.w / e.zoom;
          ctx.drawImage(e.canvas, f.body.x + (e.at[0] / o.dpr) * q, f.body.y + (e.at[1] / o.dpr) * q, (e.w / o.dpr) * q, (e.h / o.dpr) * q);
          e.seen = clock;
        }
        return;
      }
      if (!there || !fresh(e, now))
        k.live = Object.assign(
          update(there ? e : e && { canvas: e.canvas, deps: [], items: [], missing: new Set() }, s, now, how, r.w, r.h, (c) =>
            c.setTransform(o.dpr, 0, 0, o.dpr, -r.x, -r.y),
          ),
          { zoom, at },
        );
      k.live.seen = clock;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(k.live.canvas, r.x, r.y);
      ctx.restore();
    }

    const drop = (k) => k.steps.concat(k.live || []).forEach((e) => e && B.free(e.canvas));
    // The sheets no longer on the table go; of the rest, what toDrop picks. Nothing here is handed out, so all can be freed.
    function trim(list) {
      const ids = new Set(list.map((s) => s.id)),
        steps = [],
        lives = [];
      for (const [id, k] of kept) {
        if (!ids.has(id)) {
          drop(k);
          kept.delete(id);
          continue;
        }
        k.steps.forEach((e, i) => {
          if (e) steps.push({ k, i, e });
        });
        if (k.live) lives.push({ k, e: k.live });
      }
      const all = steps.concat(lives);
      for (const at of toDrop(all.map((q) => ({ w: q.e.w, h: q.e.h, seen: q.e.seen, live: q.i === undefined })), clock, BUDGET, LIVE)) {
        const q = all[at];
        B.free(q.e.canvas);
        if (q.i === undefined) q.k.live = null;
        else delete q.k.steps[q.i];
      }
    }
    return {
      begin() {
        clock++;
        later = false;
        until = performance.now() + TIME;
        return clock;
      },
      // o: { size, dpr, moving, now: the sheet in use, hide: ids not to show, hideKey }
      draw(ctx, s, f, o) {
        const now = { items: body.itemsOf(s), deps: body.depends(s).concat(o.hideKey || '') },
          i = o.inUse ? -1 : stepFor(f.body.w * o.dpr);
        if (i >= 0) stepped(ctx, s, f, i, now, false);
        else closeUp(ctx, s, f, now, o);
      },
      end(list) {
        trim(list);
        return later;
      }, // true: some are still to be made
      // A picture of a sheet for a list, or to keep. missing, if given, is told what was not ready to paint (the 3-D, a photo).
      picture(s, width, missing) {
        const out = canvas(null, Math.max(1, Math.round(width)), Math.max(1, Math.round((width * s.h) / s.w)));
        body.paint(out.getContext('2d'), s, { box: { x: 0, y: 0, w: out.width, h: out.height }, dpr: 1, level: width <= 400 ? 'card' : 'preview', missing });
        return out;
      },
      clear() {
        kept.forEach(drop);
        kept.clear();
      },
      stats: () => ({ made, held: [...kept.values()].reduce((n, k) => n + k.steps.concat(k.live || []).reduce((m, e) => m + (e ? e.w * e.h * 4 : 0), 0), 0) }),
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
