/* Drawing on Vellum: the Sheets panel. Every sheet with a small picture, each set in under what it lies on or belongs to.
   A tap goes there. The archive is at the foot. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const WIDE = 88;

  // Small pictures of sheets for a list, here and in Find, each kept until its sheet, what is on it or the model changes.
  // One keeper for each list, as a canvas shows in one place only. What it lets go is in no list any more, so it is freed.
  // A picture shows what is on the sheet even while its contents are hidden on the table (the row's eye says so). One
  // made before all of it could be painted (the 3-D not open yet, a photo not read) is not kept, so it is made again.
  V.sheetPictures = function (app, width) {
    const kept = new Map(); // sheet id -> { of: [what it was made from], canvas, whole }
    const drop = (id) => {
      V.budget.free(kept.get(id).canvas);
      kept.delete(id);
    };
    return {
      get(s) {
        const of = [s, app.doc.items(s.id), s.model || s.kind === 'view' ? app.model() : null],
          had = kept.get(s.id);
        if (had && had.whole && had.of.every((q, i) => q === of[i])) return had.canvas;
        const missing = new Set(),
          c = app.board.picture(s.hidden ? Object.assign({}, s, { hidden: false }) : s, width, missing);
        if (!c) return had ? had.canvas : null;
        if (had) drop(s.id);
        c.setAttribute('aria-hidden', 'true');
        kept.set(s.id, { of, canvas: c, whole: !missing.size });
        return c;
      },
      // Is the picture of this sheet all there? False while something on it was not ready.
      whole: (s) => !!(kept.get(s.id) || {}).whole,
      clear: () => [...kept.keys()].forEach(drop),
      size: () => kept.size,
    };
  };
  let pictures = null;
  const keeper = (app) => pictures || (pictures = V.sheetPictures(app, WIDE * 2));

  // The picture of a sheet, made when it comes into sight. Until it is all there (the 3-D opens a moment later), it is
  // tried again, the last picture staying in place meanwhile.
  const AGAIN = { ms: 700, most: 20 };
  function small(app, sheet, into, tries) {
    const k = keeper(app),
      c = k.get(sheet);
    if (c && c.parentNode !== into) into.replaceChildren(c);
    const n = tries || 0;
    if (!k.whole(sheet) && n < AGAIN.most)
      root.setTimeout(() => {
        const s = into.isConnected && app.doc.sheet(sheet.id);
        if (s) small(app, s, into, n + 1);
      }, AGAIN.ms);
  }
  // What kind of sheet it is and what is on it. Whether it is folded or hidden shows on the table and on the row's eye.
  function said(app, s) {
    const n = app.doc.items(s.id).length,
      what = s.set ? `${s.set.pages.length} pages` : n ? `${n} on it` : V.sheets.kindOf(s).view ? 'No lines yet' : 'Empty',
      kind = V.sheets.kindOf(s).name;
    return [s.name === kind ? null : kind, s.kind === 'view' ? null : what].filter(Boolean).join(' · ') || kind;
  }

  // Pictures are made only for the rows in sight. A list is watched by its own eye, which is shut when the list is made
  // again, when the panel is made again, or when it is seen to be closed, so no row that has gone is watched.
  function watcher(app, el) {
    let eye = null;
    const seen = (e, by) => {
      const s = e.isIntersecting && app.doc.sheet(e.target.dataset.sheet);
      if (!s) return;
      by.unobserve(e.target);
      small(app, s, e.target);
    };
    const shut = () => {
      if (eye) eye.disconnect();
      eye = null;
    };
    const fresh = () => {
      shut();
      eye = new root.IntersectionObserver((list, by) => (el.isConnected ? list.forEach((e) => seen(e, by)) : by.disconnect()), { root: el, rootMargin: '200px' });
      return eye;
    };
    return { fresh, shut };
  }
  let shutLast = () => {};
  function row(app, eye, s, depth, away) {
    const { ui } = app,
      h = ui.el,
      title = V.sheets.title(s) || 'No name';
    const pic = h('span', { class: 'pic', 'data-sheet': s.id, style: { aspectRatio: `${s.w} / ${s.h}` } });
    const press = () => {
      if (away) return app.run('sheet.restore', s.id);
      V.sheetWork.go(app, s.id);
      app.usage.clicked();
      return ui.phone() && ui.open(null);
    };
    const attrs = { class: 'row', 'data-go': s.id, 'aria-current': app.session.get().sheet === s.id ? 'true' : null, 'data-help': 'Goes to this sheet.', click: press };
    const drop = { class: 'small', 'aria-label': `Delete ${title}`, click: () => app.run('sheet.delete', s.id) };
    eye.observe(pic);
    const words = h('span', null, h('b', null, title), h('small', null, away ? 'Tap to bring it back' : said(app, s)));
    const seen = h('button', { class: 'small eye', 'aria-label': `${s.hidden ? 'Show' : 'Hide'} the contents of ${title}`, 'aria-pressed': String(!!s.hidden),
      'data-help': 'Hides or shows what is drawn on this sheet. The sheet keeps its place.',
      click: () => app.run(s.hidden ? 'sheet.show' : 'sheet.hide', s.id) }, ui.icon(s.hidden ? 'eye-off' : 'eye'));
    return h('div', { class: 'line', style: { '--in': Math.min(depth, 4) } }, h('button', attrs, pic, words), away ? h('button', drop, ui.icon('delete')) : seen);
  }
  function rows(app, eye) {
    const shown = V.sheetWork.inOrder(app),
      find = (id) => shown.find((q) => q.id === id);
    const on = (s) => find(s.liesOn),
      bubbled = (s) => find(s.lenses && s.lenses[0] && s.lenses[0].on);
    const tree = V.numbers.tree(shown, on, bubbled);
    if (tree.length) return tree.map(({ item, depth }) => row(app, eye, item, depth));
    return [app.ui.el('p', { class: 'soft' }, 'No sheets yet. Press “New sheet”.')];
  }
  const inArchive = (app) =>
    app.doc
      .sheets()
      .filter((s) => s.archived)
      .sort(V.sheetWork.byNumber);
  function archive(app, eye) {
    const away = inArchive(app);
    return away.length ? app.ui.group({ id: 'archive', name: 'Archive', now: String(away.length), kids: away.map((s) => row(app, eye, s, 0, true)) }) : [];
  }
  const MAKE = ['sheet.new', 'sheet.newview', 'sheet.spread', 'sheet.savelayout', 'sheet.restorelayout'];

  function panel(app, el) {
    const { ui } = app,
      h = ui.el,
      list = h('div', { class: 'sheetlist' }),
      old = h('div'),
      bar = h('div', { class: 'acts' }),
      eyes = [watcher(app, el), watcher(app, el)];
    shutLast();
    shutLast = () => eyes.forEach((w) => w.shut());
    const key = () => [app.session.get().sheet, app.doc.sheets().map((s) => [s.id, s.updated, app.doc.items(s.id).length])];
    const paint = ui.live(list, key, () => rows(app, eyes[0].fresh()));
    const paintOld = ui.live(
      old,
      () => inArchive(app).map((s) => [s.id, s.updated]),
      () => archive(app, eyes[1].fresh())
    );
    const paintBar = ui.live(
      bar,
      () => [app.doc.shown().length > 1, !!app.sheet(), ui.phone(), V.layouts.slots(app.doc.project()).filter(Boolean).length],
      () => (ui.phone() ? [] : MAKE.map((id) => ui.press(id)))
    );
    el.append(bar, list, old);
    root.setTimeout(() => {
      const now = list.querySelector('[aria-current]');
      if (now) now.scrollIntoView({ block: 'nearest' });
    });
    return () => {
      paintBar();
      paint();
      paintOld();
    };
  }

  V.command({
    id: 'app.sheets',
    name: 'Sheets',
    icon: 'sheets',
    group: 'look',
    phone: true,
    help: 'The list of all the sheets, with small pictures. Tap one to go there.',
    active: (app) => app.session.get().panel === 'sheets',
    run: (app) => app.ui.open(app.session.get().panel === 'sheets' ? null : 'sheets'),
  });
  V.feature({
    id: 'sheets',
    start: (app) => app.doc.on('open', () => keeper(app).clear()),
    panel: { icon: 'sheets', name: 'Sheets', order: 10, make: panel, help: 'Every sheet in the project, with a small picture.' },
  });
})(typeof window !== 'undefined' ? window : globalThis);
