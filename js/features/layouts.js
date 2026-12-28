/* Drawing on Vellum: Save layout and Restore layout: three slots, like a saved game, each with a little map of where
   the sheets lay. See core/layouts.js.                                                                              */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const S = () => V.sheets;
  const when = (iso) => new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const slots = (app) => V.layouts.slots(app.doc.project());
  const count = (n) => `${n} ${n === 1 ? 'sheet' : 'sheets'}`;

  // The sheets as boxes, in the shape and places they had.
  function map(app, layout) {
    const h = app.ui.el, boxes = layout.sheets.map((q) => Object.assign({}, q, S().size(q), { id: q.id }));
    const x = Math.min(...boxes.map((b) => b.x)), y = Math.min(...boxes.map((b) => b.y));
    const wide = Math.max(1, Math.max(...boxes.map((b) => b.x + b.w)) - x), high = Math.max(1, Math.max(...boxes.map((b) => b.y + b.h)) - y);
    const part = (n, of) => `${(100 * n) / of}%`;
    const box = (b) => h('i', { style: { left: part(b.x - x, wide), top: part(b.y - y, high), width: part(b.w, wide), height: part(b.h, high), zIndex: b.z || 0 } },
      (app.doc.sheet(b.id) || {}).number || '');
    return h('span', { class: 'snip', style: { aspectRatio: `${wide} / ${high}` }, 'aria-hidden': 'true' }, boxes.sort((a, b) => (a.z || 0) - (b.z || 0)).map(box));
  }
  function card(app, layout, i, press) {
    const h = app.ui.el, words = layout ? `${when(layout.at)} · ${count(layout.sheets.length)}` : 'Empty';
    return h('button', { class: 'slot', 'data-slot': i + 1, click: press }, layout && layout.sheets.length ? map(app, layout) : h('span', { class: 'snip none' }),
      h('b', null, `Slot ${i + 1}`), h('small', null, words));
  }
  function choose(app, title, list, pick) {
    app.ui.dialog({ title, make(el, close) {
      el.append(app.ui.el('div', { class: 'slots' }, list.map(([layout, i]) => card(app, layout, i, () => { close(); pick(layout, i).catch(app.fail); }))));
    } });
  }
  async function keep(app, old, i) {
    if (old && !(await app.ui.ask({ text: `Replace slot ${i + 1}, saved ${when(old.at)}?`, yes: 'Replace' }))) return;
    const next = slots(app), id = app.doc.project().id;
    next[i] = V.layouts.snapshot(app.doc.sheets(), new Date().toISOString());
    await app.data.keep(id, { layouts: next });
    app.toast(`The layout is saved in slot ${i + 1}.`);
    app.ui.refresh();
  }
  async function put(app, layout) {
    const changes = V.layouts.restore(app.doc.sheets(), layout);
    if (changes.length) app.doc.change('Restore layout', (tx) => { for (const [id, fields] of changes) tx.patch('sheets', id, fields); });
    app.board.fit(null);
    app.toast(changes.length ? 'The sheets are where they were. Undo puts them back.' : 'The sheets are already there.');
  }
  const saved = (app) => slots(app).map((layout, i) => [layout, i]).filter(([layout]) => layout);

  V.command({ id: 'sheet.savelayout', name: 'Save layout', icon: 'save', group: 'sheet',
    help: 'Remembers where the sheets are, not what is on them, in one of three slots.',
    when: (app) => app.doc.sheets().length > 0 && !app.doc.project().shared,
    run: (app) => choose(app, 'Save the layout where?', slots(app).map((layout, i) => [layout, i]), (old, i) => keep(app, old, i)) });
  V.command({ id: 'sheet.restorelayout', name: 'Restore layout', icon: 'restore', group: 'sheet', needs: 'No layout is saved yet.',
    help: 'Puts the sheets back where a saved layout had them. Sheets made since lie in a row underneath.',
    when: (app) => saved(app).length > 0,
    run: (app) => {
      const list = saved(app);
      if (list.length === 1) put(app, list[0][0]).catch(app.fail);
      else choose(app, 'Restore which layout?', list, (layout) => put(app, layout));
    } });
})(typeof window !== 'undefined' ? window : globalThis);
