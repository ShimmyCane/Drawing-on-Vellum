/* Drawing on Vellum: working at the drafting table: a tap on a tool picks it up, a tap on its empty place puts it back (the
   pencil comes to hand again), and a tap on the chest opens the toolchest. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  function bare(app, at) {
    if (app.ui.pref('table', 'sage') !== 'desk' || app.ui.phone() || app.session.get().full) return null;
    const camera = app.board.camera(),
      id = V.desk.touch(app.board.edges(), V.camera.toTable(camera, at[0], at[1]), 10 / camera.zoom);
    if (!id) return null;
    const run = V.desk.RUNS[id];
    return () => app.run(run === `tool:${app.session.get().tool}` && id !== 'red' ? 'tool:pencil' : run);
  }
  V.feature({
    id: 'desk',
    bare,
    start(app) {
      app.session.on('change', ({ now, was }) => {
        if (now.tool !== was.tool && app.ui.pref('table', 'sage') === 'desk') app.board.redraw(); // its place empties
      });
    },
  });
})(window);
