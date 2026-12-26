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
  const hiddenNow = (app) => !!(app.sheet() || {}).hidden;

  V.command({
    id: 'sheet.hide',
    name: 'Hide the contents',
    short: 'Hide',
    icon: 'eye-off',
    group: 'sheet',
    on: ['sheet', 'view'],
    rank: 17,
    when: (app) => !!app.sheet() && !hiddenNow(app),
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
    when: (app) => !!app.sheet() && hiddenNow(app),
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
})(window);
