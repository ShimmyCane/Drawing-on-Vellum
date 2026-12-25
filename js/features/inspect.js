/* Drawing on Vellum: one part of the model, picked and looked at. A tap on a 3-D view picks it (board: pick, partAt); it
   is lit there and on the drawings, and a small card says what it is. It can be hidden until all are shown again. Only
   session.part and session.hiddenParts are used: this is a way of looking, so nothing is saved and Undo is not touched. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const hiddenOf = (app) => app.session.get().hiddenParts || [];
  // The picked part as the sheet in use shows it, or as the model is now.
  function pickedOf(app) {
    const id = app.session.get().part,
      s = app.sheet();
    if (!id) return null;
    const find = (version) => app.model(version).model.parts.find((p) => p.id === id);
    return (s && s.kind === 'view' && find(s.version)) || find() || null;
  }
  // "1 1/2" × 3 1/2" × 7'-8 5/8"": the thickness first, the length last.
  function sizeOf(part) {
    const b = part.shape === 'box' ? null : V.bounds([part]),
      sides = (b ? b.max.map((n, i) => n - b.min[i]) : part.size).slice().sort((p, q) => p - q);
    return sides.map((n) => V.units.format(n)).join(' × ');
  }
  const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

  function pick(app, sheet, at) {
    const id = app.board.partAt(sheet, at);
    if (id !== undefined) app.session.set({ part: id });
  }
  function hide(app) {
    const part = pickedOf(app);
    if (part) app.session.set({ part: null, hiddenParts: hiddenOf(app).concat(part.id) });
  }

  function card(app) {
    const h = V.el,
      box = h('div', { class: 'partcard', role: 'status', hidden: true });
    app.board.el.append(box);
    let shown = '';
    const button = (id, label) => {
      const c = V.commands.get(id);
      return h('button', { class: 'act', 'data-command': id, title: c.name, click: () => app.run(id) }, app.ui.icon(c.icon), h('span', null, label));
    };
    return function refresh() {
      const part = pickedOf(app),
        gone = hiddenOf(app).length,
        now = part || gone ? JSON.stringify([part && [part.id, part.name, part.stock, part.size], gone]) : '';
      if (now === shown) return;
      shown = now;
      box.hidden = !now;
      if (!now) return;
      const words = part
        ? [h('b', null, capital(part.name || 'part')), h('span', null, [part.stock, sizeOf(part)].filter(Boolean).join(' · '))]
        : [h('b', null, gone === 1 ? '1 part hidden' : `${gone} parts hidden`)];
      box.replaceChildren(
        h('div', { class: 'what' }, ...words),
        ...(part ? [button('part.hide', 'Hide')] : []),
        ...(gone ? [button('part.all', 'Show all')] : []),
      );
    };
  }
  function start(app) {
    const refresh = card(app);
    app.session.on('change', refresh);
    app.doc.on('change', refresh);
    app.doc.on('open', () => {
      app.session.set({ part: null, hiddenParts: [] });
      refresh();
    });
    app.session.set({ part: null, hiddenParts: [] });
  }

  V.command({
    id: 'part.hide',
    name: 'Hide this part',
    icon: 'hide',
    group: 'model',
    phone: true,
    help: 'Takes the picked part out of sight, in 3-D and on the drawings. Nothing is changed. Show all brings it back.',
    when: (app) => !!pickedOf(app),
    run: hide,
  });
  V.command({
    id: 'part.all',
    name: 'Show all parts',
    icon: 'see',
    group: 'model',
    phone: true,
    help: 'Brings back every part that was hidden.',
    when: (app) => hiddenOf(app).length > 0,
    run: (app) => app.session.set({ hiddenParts: [] }),
  });
  V.feature({ id: 'inspect', start, pick });
})(window);
