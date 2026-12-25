/* Drawing on Vellum: the framing hand of the lessons. A tap on a lesson's elevation puts in the chosen piece
   (session.piece), takes one out (piece 'out'), or picks a part (session.part). Every piece is an accepted operation
   in the log, so it shows in every view and Undo takes it back. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {}), L = V.lessons;

  // Writes operations as one new revision, one step of Undo. also: (tx) => more changes in the same step.
  function write(app, name, list, how, also) {
    const ops = app.doc.all('ops'), rev = V.revision(ops) + 1, batch = V.uid('b');
    let seq = ops.reduce((m, e) => Math.max(m, e.seq || 0), 0);
    app.doc.change(name, (tx) => {
      for (const op of list) tx.put('ops', { id: V.uid('e'), seq: ++seq, status: 'accepted', rev, batch, author: how && how.author ? how.author : 'user', op });
      if (also) also(tx);
    }, how);
  }
  const parts = (app) => app.model().model.parts;
  const say = (app, text, good) => app.session.set({ said: { text, good: !!good } });
  function refuse(app, why) {
    app.toast(why);
    say(app, why);
  }
  function takeOut(app, id) {
    const part = parts(app).find((p) => p.id === id);
    if (!L.isPiece(part)) {
      refuse(app, 'The plates and studs stay. Only pieces you put in come out.');
      return false;
    }
    if (app.model().added.has(id)) {                 // a proposal (pasted from an AI, or an accept taken back)
      refuse(app, 'This piece is only a proposal. Accept it or turn it down under AI.');
      return false;
    }
    const name = L.nameOf(part.role);
    write(app, `Take out the ${name}`, [{ op: 'delete', id }]);
    app.session.set({ part: null, said: { text: `The ${name} is out. Undo brings it back.` } });
    return true;
  }
  function putIn(app, kind, u, z) {
    const got = L.put(parts(app), kind, u, z);
    if (!got.op) {
      refuse(app, got.why);
      return;
    }
    write(app, `Put in a ${L.nameOf(kind)}`, [got.op]);
    app.session.set({ part: null, said: { text: `Put in: ${L.nameOf(kind)}.`, good: true } });
  }
  // A tap at (u, z) on the wall. near: inches a finger may miss by.
  function touch(app, lesson, u, z, near) {
    const piece = app.session.get().piece, hidden = app.session.get().hiddenParts || [];
    const shown = parts(app).filter((p) => !hidden.includes(p.id));
    if (lesson.id === 'frame' && V.wall.PIECES.includes(piece)) {
      putIn(app, piece, u, z);
      return;
    }
    const found = L.partAt(shown, u, z, near);
    if (lesson.id === 'frame' && piece === 'out') {
      if (found) takeOut(app, found.id);
      else refuse(app, 'Tap on the piece to take out.');
      return;
    }
    app.session.set({ part: null });                 // so that the same part tapped again is heard again
    app.session.set({ part: found ? found.id : null });
  }
  function tap(g) {
    const sheet = g.sheet && g.app.doc.sheet(g.sheet.id);
    if (!sheet || !sheet.lesson) return false;
    const u = g.raw[0] + L.ASSIGNMENT.length / 2, z = -g.raw[1];
    touch(g.app, sheet.lesson, u, z, Math.min(3, 12 * g.px));
    return true;
  }

  V.tool({
    id: 'frame', name: 'Framing hand', short: 'Frame', icon: 'frame', group: 'look', on: 'drawing',
    help: 'In a lesson, a tap on the wall picks a part, or puts in the piece you chose. Two fingers move the table.',
    down() {},                                       // taken as ours, so two quick taps are two pieces and not a zoom
    tap,
    up(g) { if (Math.hypot(g.at[0] - g.from[0], g.at[1] - g.from[1]) < 14) tap(g); },
  });
  V.frameWork = { write, takeOut };
})(window);
