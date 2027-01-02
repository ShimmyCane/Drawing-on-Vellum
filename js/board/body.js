/* Drawing on Vellum: what is inside the frame of one sheet, painted from the bottom up: paper, shading of the back,
   pictures, ghosts of old lines, grid and model, the lines. A print set shows its page; a 3-D view its still. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const NONE = new Set();

  // parts: { app, images, solid, picks: () => { picked: a part id, hidden: ids }, red: () => proposals in red, snips: (sheet) => the sheets lifted off it,
  //   detail: () => walls simplified far away (core/detail.js) }
  V.createBody = function (parts) {
    const { app, images, solid } = parts,
      stills = new Map();
    // A still is drawn at once where it is asked for and never handed out, so its memory can be given back when it goes.
    const drop = (id) => {
      V.budget.free(stills.get(id).canvas);
      stills.delete(id);
    };
    const modelOf = (s) => app.model(s.version);

    // ---------- 3-D: a picture for each view, made again only when its angle, its parts or its size step changes ---------
    const markedIn = (now) => (parts.red() ? new Set([...now.added, ...now.changed]) : NONE);
    let ids = new WeakMap(),
      count = 0; // a short name for each model
    const nameOf = (model) => {
      if (!ids.has(model)) ids.set(model, ++count);
      return ids.get(model);
    };
    const picksKey = () => {
      const { picked, hidden } = parts.picks();
      return picked || hidden.length ? JSON.stringify([picked, hidden]) : '';
    };
    // The parts of the layers a view leaves out (core/layers.js), worked out again when the model or the list changes.
    let away = { key: '', ids: [] };
    function layersOff(s) {
      if (!s.layersOff || !V.layers) return []; // the game page has no layers
      const key = `${app.doc.version()}|${s.layersOff.join()}`;
      if (away.key !== key) away = { key, ids: [...V.layers.partsIn(app.doc.all('ops'), s.layersOff)] };
      return away.ids;
    }
    function spec(s, width, camera) {
      const now = modelOf(s),
        planes = V.slice ? V.slice.planesOf(s.cut) : [], // the game page has no cuts
        cut = planes.length ? planes : undefined;
      const { picked } = parts.picks(),
        off = layersOff(s),
        hidden = off.length ? parts.picks().hidden.concat(off) : parts.picks().hidden;
      return {
        skins: !!s.skins,
        time: s.skins ? performance.now() / 1000 : 0,
        picked,
        hidden,
        parts: now.model.parts,
        marked: markedIn(now),
        red: parts.red() === 'fill',
        cut,
        key: `${nameOf(now.model)}|${parts.red()}|${JSON.stringify(cut || 0)}|${picksKey()}|${!!s.skins}|${(s.layersOff || []).join()}`,
        camera: camera || s.camera,
        shot: s.shot ? camera || s.shot : null, // a shot view: what a gesture holds is a shot too
        w: width,
        h: (width * s.h) / s.w,
        through: (s.opacity || 1) < 0.99,
      };
    }
    // Rope lights move: while a view shows them, it is painted again ten times a second.
    const calm = root.matchMedia('(prefers-reduced-motion: reduce)');
    let next = null;
    function frameOf(s, o) {
      if (!s.skins || o.level !== 'live' || o.content || o.moving || calm.matches || !V.skins.moves(modelOf(s).model.parts)) return 0;
      if (!next)
        next = setTimeout(() => {
          next = null;
          app.board.redraw();
        }, 100);
      return Math.floor(performance.now() / 100);
    }
    function still(s, o) {
      const px = o.box.w * o.dpr,
        step = o.turning ? Math.min(px, 1400) : [320, 800].find((n) => n >= px * 0.9) || Math.min(Math.ceil(px), 2600),
        q = spec(s, step, o.turning);
      if (o.turning) return solid.render(q);
      const key = `${frameOf(s, o)}|${step}|${q.key}|${JSON.stringify(q.shot || s.camera || 0)}|${s.w / s.h}|${q.through}`,
        had = stills.get(s.id);
      if (had && had.key === key) {
        had.seen = o.seen || 0;
        return had.canvas;
      }
      if (o.moving && had) return had.canvas; // while the table moves, the picture there is will do
      const live = solid.render(q);
      if (!live) return had ? had.canvas : null;
      const canvas = had ? had.canvas : document.createElement('canvas');
      canvas.width = live.width;
      canvas.height = live.height;
      canvas.getContext('2d').drawImage(live, 0, 0);
      stills.set(s.id, { key, canvas, seen: o.seen || 0 });
      return canvas;
    }
    function view(c, s, o) {
      c.save();
      c.beginPath();
      c.rect(o.box.x, o.box.y, o.box.w, o.box.h);
      c.clip();
      const alpha = c.globalAlpha;
      if (!o.bare) {
        c.globalAlpha = alpha * V.paper.paperAlpha(s);
        c.fillStyle = '#fdfbf4';
        c.fillRect(o.box.x, o.box.y, o.box.w, o.box.h);
      }
      c.globalAlpha = alpha * V.paper.inkAlpha(s);
      const got = still(s, o);
      if (got) c.drawImage(got, o.box.x, o.box.y, o.box.w, o.box.h);
      else {
        if (o.missing) o.missing.add('3d');
        if (o.box.w > 160) V.flat.hint(c, o, [solid.state() === 'none' ? '3-D is not available in this browser.' : 'Opening the 3-D view']);
      }
      if (got && !modelOf(s).model.parts.length && o.box.w > 160) V.flat.hint(c, o, ['Nothing is built yet']);
      c.restore();
    }

    // ---------- drawings ------------------------------------------------------------------------------------
    const sourceOf = (s) => (s.copyOf ? app.doc.sheet(s.copyOf) : null);
    // All that lies on it, a live copy's own first, lowest first.
    function itemsOf(s) {
      const from = sourceOf(s),
        own = app.doc.items(s.id);
      return from && from.id !== s.id ? app.doc.items(from.id).concat(own) : own;
    }
    // The features' paint hooks of one name, in the order the features came. Worked out again only when a feature is added.
    const hooked = new Map();
    function hooks(name) {
      const all = V.commands.features(),
        had = hooked.get(name);
      if (had && had.n === all.length) return had.list;
      const list = all.map((f) => f.paint && f.paint[name]).filter(Boolean);
      hooked.set(name, { n: all.length, list });
      return list;
    }
    function hook(name, c, ...what) {
      for (const run of hooks(name)) {
        c.save();
        try {
          run(c, ...what);
        } catch (err) {
          app.fail(err);
        }
        c.restore();
      }
    }
    function under(c, s, o) {
      // grid and model
      const trace = !!s.liesOn,
        now = s.model && !o.content ? modelOf(s) : o.content && o.content.model,
        empty = s.kind === 'blank';
      if (!trace && (s.grid || empty || V.sheets.kindOf(s).view)) V.flat.grid(c, s, o);
      if (!V.sheets.kindOf(s).view) return;
      if (now) V.flat.model(c, s, now, parts.red(), Object.assign({ detail: !!(parts.detail && parts.detail()) }, o, parts.picks()));
      if (trace || o.level === 'card') return;
      V.flat.label(c, s, o);
      if (V.sheets.kindOf(s).view === 'top') V.flat.origin(c, o);
    }
    function drawing(c, s, o) {
      const list = o.content ? o.content.items : itemsOf(s),
        hide = o.hide || NONE,
        all = hide.size ? list.filter((it) => !hide.has(it.id)) : list;
      const near = all.length > 60 ? all.filter((it) => V.paint.inSight(it, o.sight || o.win)) : all;
      c.save();
      if (!o.bare) V.paper.lay(c, s, o.box, V.paper.paperAlpha(s));
      else {
        c.beginPath();
        c.rect(o.box.x, o.box.y, o.box.w, o.box.h);
        c.clip();
      }
      c.globalAlpha *= V.paper.inkAlpha(s);
      for (const it of near) if (it.back) V.paint.back(c, it, o, o.behind);
      for (const it of near) if (it.kind === 'picture' && !it.back) V.paint.item(c, it, o);
      V.paper.ghosts(c, s, o.box, o.win);
      under(c, s, o);
      if (!o.content) hook('under', c, s, o);
      for (const it of near) if (it.kind !== 'picture' && !it.back) V.paint.item(c, it, o);
      if (s.kind === 'blank' && !list.length && !s.copyOf && !s.liesOn && o.level !== 'card' && !o.content)
        V.flat.hint(c, o, ['Draw here', 'Then say what it is: “this is a plan”']);
      c.restore();
    }
    function prints(c, s, o) {
      c.save();
      c.beginPath();
      c.rect(o.box.x, o.box.y, o.box.w, o.box.h);
      c.clip();
      c.globalAlpha *= V.paper.paperAlpha(s);
      c.fillStyle = '#f7f5ee';
      c.fillRect(o.box.x, o.box.y, o.box.w, o.box.h);
      V.pages.paint(c, s, o, parts.snips(s));
      c.restore();
    }
    // o: { box, win, px, dpr, level: 'card' | 'preview' | 'live', images, hide, missing, bare: no paper, behind: seen from
    //      the back, sight: the part of the window that shows, content: { items, model } from elsewhere, turning: a camera or shot }
    function paint(c, s, more) {
      const o = Object.assign({ win: s.window, dpr: 1, level: 'live', images }, more);
      o.px = o.win ? o.win.w / o.box.w : 1;
      if (o.behind) {
        c.save();
        c.translate(2 * o.box.x + o.box.w, 0);
        c.scale(-1, 1);
      } // seen from the back, left is right
      // A hidden overlay paints nothing, so the sheet under it shows through. A hidden sheet on its own shows its placeholder.
      if (s.hidden) {
        if (!s.liesOn) veiled(c, o);
      } else if (s.set) prints(c, s, o);
      else if (s.kind === 'view') view(c, s, o);
      else drawing(c, s, o);
      if (o.behind) c.restore();
      return o;
    }
    // A sheet whose contents are hidden: its paper, and a word to say so. It keeps its place, name and what lies on it.
    function veiled(c, o) {
      const { x, y, w, h } = o.box;
      c.save();
      c.fillStyle = '#f6f5f0';
      c.fillRect(x, y, w, h);
      c.fillStyle = 'rgba(45, 42, 38, .45)';
      c.font = `500 ${Math.max(12, Math.min(18, h / 14))}px system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('Hidden. Tap the eye to show it.', x + w / 2, y + h / 2);
      c.restore();
    }
    // Everything a kept picture of a drawing depends on, but its items: compared one by one.
    const looks = new WeakMap();
    function look(s) {
      if (!looks.has(s))
        looks.set(s, JSON.stringify([s.w, s.h, s.window, s.kind, s.paper, s.grid, s.cut, s.opacity, s.wear, s.copyOf, !!s.liesOn, s.lenses, s.link, s.version, !!s.hidden,
          !!s.skins, s.shot]));
      return looks.get(s);
    }
    function depends(s) {
      const from = sourceOf(s);
      const model = s.model ? [modelOf(s), parts.red(), picksKey(), !!(parts.detail && parts.detail())] : [0, 0, 0, 0];
      return [look(s), ...model, from ? app.doc.items(from.id) : 0, s.lenses || s.link ? app.doc.version() : 0].concat(
        hooks('stamp').map((stamp) => stamp(s)),
      );
    }
    return {
      paint,
      itemsOf,
      depends,
      hook,
      modelOf,
      spec,
      forget(seen) {
        for (const [id, q] of stills) if (q.seen < seen) drop(id);
        const now = Math.max(0, ...[...stills.values()].map((q) => q.seen)), // the painting that is ending
          list = [...stills].map(([key, q]) => ({ key, seen: q.seen, bytes: V.budget.bytes(q.canvas.width, q.canvas.height) }));
        V.budget.evict(list, now, V.budget.SHARE.stills, 0).forEach(drop);
      }, // stills that have left the screen, and the longest unused while they hold more than their share
      clear() {
        [...stills.keys()].forEach(drop);
      },
    };
  };
})(window);
