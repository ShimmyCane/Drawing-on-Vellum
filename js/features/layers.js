/* Drawing on Vellum: the 3-D panel. The layers of the model, one for each version accepted (core/layers.js), for the
   3-D view in use: each can be left out of the view with its eye, and a tap on one shows the model up to that layer, so
   the house can be stepped through as it is built: framing, roof, sheathing, stucco. The model is not changed: these are
   the view's own fields (layersOff, version), as with its angle. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}),
    Y = V.layers,
    quiet = { undo: false };
  const viewOf = (app) => {
    const s = app.sheet();
    return s && s.kind === 'view' ? s : null;
  };
  const latest = (app) => V.revision(app.doc.all('ops'));
  const shown = (app, s) => (Number.isFinite(s.version) ? Math.min(s.version, latest(app)) : latest(app));
  const layersOf = (app) => Y.list(app.doc.all('ops'));
  const free = (app) => !!viewOf(app) && !viewOf(app).locked;
  const patch = (app, name, fields) => app.doc.change(name, (tx) => tx.patch('sheets', viewOf(app).id, fields), quiet);

  // ---------- the commands, each on the view in use; arg: the layer's version ----------
  const C = (id, name, icon, help, run, more) => V.command(Object.assign({ id: `layer.${id}`, name, icon, help, run, group: 'model', on: ['view'], rank: 70 }, more));
  C('toggle', 'Show or hide a layer', 'eye', 'Leaves this layer out of the 3-D view, or puts it back. The model is not changed.',
    (app, rev) => {
      const s = viewOf(app),
        out = (s.layersOff || []).includes(rev);
      patch(app, out ? 'Show the layer' : 'Hide the layer', { layersOff: Y.toggle(s.layersOff, rev) });
    },
    { when: (app, rev) => free(app) && Number.isFinite(rev) });
  C('upto', 'Up to this layer', 'versions', 'Shows the model as it was once this layer was on. The last one follows the model again.',
    (app, rev) => {
      const s = viewOf(app),
        last = latest(app);
      patch(app, 'Up to the layer', { version: rev >= last && !s.pinned ? null : Math.min(rev, last) });
    },
    { when: (app, rev) => free(app) && Number.isFinite(rev) });
  C('all', 'Every layer', 'layers', 'Shows every layer of the model in this view, up to the latest.',
    (app) => patch(app, 'Every layer', { layersOff: null, version: viewOf(app).pinned ? latest(app) : null }),
    { short: 'All', when: (app) => free(app) && (!!viewOf(app).layersOff || shown(app, viewOf(app)) < latest(app)) });
  V.command({
    id: 'app.layers',
    name: '3-D layers',
    short: 'Layers',
    icon: 'layers',
    group: 'look',
    help: 'The layers of the model, one for each version: hide some, or step through them as they go on.',
    active: (app) => app.session.get().panel === 'layers',
    run: (app) => app.ui.open(app.session.get().panel === 'layers' ? null : 'layers'),
  });

  // ---------- the panel ----------
  function row(app, s, l, upTo) {
    const { ui } = app,
      h = ui.el,
      out = (s.layersOff || []).includes(l.rev),
      later = l.rev > upTo,
      title = `${l.rev}. ${l.name}`;
    const words = h('span', null, h('b', null, title), h('small', null, [`${l.parts} ${l.parts === 1 ? 'part' : 'parts'}`, later ? 'after the version shown' : null].filter(Boolean).join(' · ')));
    const go = h('button', { class: 'row', 'data-layer': l.rev, 'aria-current': l.rev === upTo ? 'true' : null, 'data-help': 'Shows the model up to this layer.',
      disabled: s.locked, click: () => app.run('layer.upto', l.rev) }, words);
    const eye = h('button', { class: 'small eye', 'aria-label': `${out ? 'Show' : 'Hide'} ${title}`, 'aria-pressed': String(out), disabled: s.locked,
      'data-help': 'Leaves this layer out of the view, or puts it back.', click: () => app.run('layer.toggle', l.rev) }, ui.icon(out ? 'eye-off' : 'eye'));
    return h('div', { class: later || out ? 'line soft' : 'line' }, go, eye);
  }
  function rows(app) {
    const h = app.ui.el,
      s = viewOf(app);
    if (!s) return [h('p', { class: 'soft' }, 'Choose a 3-D view to see the layers of its model.')];
    const list = layersOf(app);
    if (!list.length) return [h('p', { class: 'soft' }, 'Nothing is built yet.')];
    const upTo = shown(app, s);
    return [h('p', { class: 'soft' }, `${s.name || '3-D view'}: ${list.length} layers. Tap one to see the model up to it.`),
      h('div', { class: 'acts' }, app.ui.press('view.back'), app.ui.press('view.next'), app.ui.press('layer.all')),
      h('div', { class: 'sheetlist' }, list.map((l) => row(app, s, l, upTo)))];
  }
  function panel(app, el) {
    const box = app.ui.el('div');
    el.append(box);
    return app.ui.live(box, () => [viewOf(app), app.doc.version()], () => rows(app));
  }
  V.feature({
    id: 'layers',
    panel: { icon: 'layers', name: '3-D', order: 12, make: panel, help: 'The layers of the model in the 3-D view in use: hide them, or step through them.' },
  });
})(window);
