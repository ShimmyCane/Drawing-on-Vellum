/* Drawing on Vellum: quick things to do with a sheet from the list, the bar and a stack: hide its contents with the eye,
   show them again, and rename it. A hidden sheet keeps its place, its name and what lies on it; only its lines and
   pictures are not painted. The eye in the Sheets list and in a lifted stack use these commands. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const target = (app, id) => app.doc.sheet(id || (app.sheet() || {}).id) || null;
  // on: true hides the contents, false shows them. Nothing is written when it is already so.
  function hideOrShow(app, id, on) {
    const s = target(app, id);
    if (!s || !!s.hidden === on) return;
    app.doc.change(on ? 'Hide the sheet' : 'Show the sheet', (tx) => tx.patch('sheets', s.id, { hidden: on ? true : null }));
  }
  // The sheet asked for, or else the one in use: an eye acts on its own sheet, whichever is in use.
  const can = (app, id, hidden) => { const s = target(app, id); return !!s && !!s.hidden === hidden; };

  V.command({
    id: 'sheet.hide',
    name: 'Hide the contents',
    short: 'Hide',
    icon: 'eye-off',
    group: 'sheet',
    on: ['sheet', 'view'],
    rank: 17,
    when: (app, id) => can(app, id, false),
    help: 'Hides what is drawn on this sheet, so the sheets under or over it can be seen. The sheet keeps its place and its name. Show it again with the eye.',
    run: (app, id) => hideOrShow(app, id, true),
  });
  V.command({
    id: 'sheet.show',
    name: 'Show the contents',
    short: 'Show',
    icon: 'eye',
    group: 'sheet',
    on: ['sheet', 'view'],
    rank: 17,
    when: (app, id) => can(app, id, true),
    help: 'Shows what is drawn on a sheet that was hidden.',
    run: (app, id) => hideOrShow(app, id, false),
  });
  V.command({
    id: 'sheet.quickname',
    name: 'Rename the sheet',
    short: 'Name',
    icon: 'sheet',
    group: 'sheet',
    on: ['sheet', 'view'],
    rank: 18,
    help: 'Changes the name of this sheet. Its number stays as it is. For the number too, use This sheet.',
    run: async (app, id) => {
      const s = target(app, id);
      if (!s) return;
      const text = await app.ui.prompt({ text: 'Name of this sheet', value: s.name || '', yes: 'Rename', hint: 'Left empty, it shows what kind of sheet it is.' });
      if (text === null) return;
      const bad = V.sheetWork.setNumber(app, s, s.number || '', text.trim());
      if (bad) app.fail(new Error(bad));
    },
  });
  // The next free number under a sheet: A1 gives A1.1, then A1.2; A1.1 gives A1.1.1, then A1.1.2.
  function overlayNumber(app, base) {
    const taken = new Set(app.doc.sheets().map((q) => q.number).filter(Boolean));
    let k = 1;
    while (taken.has(`${base.number}.${k}`)) k++;
    return `${base.number}.${k}`;
  }
  // A new blank sheet, the same size and place as the one in use, laid over it, and drawn on from now.
  function makeOverlay(app) {
    const base = app.sheet();
    if (!base) return;
    const figured = V.numbers.parse(base.number);
    if (!figured || !figured.n.length) {
      app.toast('Number this sheet with a figure first, such as A1. Its overlays are then A1.1, A1.2 and so on.');
      return;
    }
    const list = app.doc.sheets(), id = V.uid('s'), number = overlayNumber(app, base);
    const made = V.sheets.make({ id, kind: 'blank', number, name: '', x: base.x, y: base.y, w: base.w, h: base.h,
      z: V.sheets.topZ(app.doc.shown()) + 1, window: base.window, paper: base.paper, grid: base.grid });
    if (!V.sheets.canLay(list.concat([made]), made, base)) {
      app.toast('This sheet cannot have an overlay.');
      return;
    }
    app.doc.change('New overlay sheet', (tx) => {
      tx.put('sheets', made);
      for (const [i, f] of V.sheets.lay(list.concat([made]), made, base)) tx.patch('sheets', i, f);
    });
    app.session.set({ sheet: id, items: [] });
    app.board.fit([app.doc.sheet(base.id), app.doc.sheet(id)], { ease: true });
    app.toast(`${number} lies over ${V.sheets.title(base)}. Draw on it; its eye hides it.`);
  }
  V.command({
    id: 'sheet.overlay',
    name: 'New overlay sheet',
    short: 'Overlay',
    icon: 'lay',
    group: 'sheet',
    on: ['sheet'],
    rank: 42,
    when: (app) => !!app.sheet() && V.sheets.isDrawing(app.sheet()),
    help: 'Makes a new blank sheet over this one, the same size, and draws on it. Its number follows this one: A1 gives A1.1, then A1.2. '
      + 'Hide it with its eye to see what is under it.',
    run: makeOverlay,
  });
})(window);
