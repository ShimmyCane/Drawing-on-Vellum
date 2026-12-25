/* The building levels: pick a piece from the tray and tap where it goes (V.wall.place puts it there). The checklist is
   the engine's (V.wallcheck.check). "Fix the wall" is the same, starting from a wall with one piece wrong. */
(function (root) {
  'use strict';
  const V = root.VL, G = V.game;
  const ORDER = ['king', 'jack', 'header', 'sill', 'cripple-top', 'cripple-bottom'];

  const targets = (s) => V.wall.layout(s.wall).filter((p) => V.wall.PIECES.includes(p.role));
  const missing = (s) => targets(s).filter((t) => !s.parts.some((p) => G.same(s.wall, p, t)));
  const checked = (s) => V.wallcheck.check(s.wall, s.parts);
  const broken = (s) => (s.broken ? s.parts.find((p) => p === s.broken) : null);

  function start(s) {
    s.wrong = new Set();
    s.ghost = null;
    s.shown = false;
    if (s.level.kind === 'fix') {
      const m = V.wallcheck.mistakes(s.wall).find((q) => q.key === s.level.rounds[s.round]);
      s.parts = m.ops.slice();
      s.broken = s.parts.find((p) => p.id === m.wrong);
      s.tool = 'out';
    } else {
      s.parts = V.wall.standing(s.wall);
      s.broken = null;
      s.tool = 'king';
    }
  }
  function task(s) {
    if (s.level.kind === 'fix') return [`Wall ${s.round + 1} of ${s.level.rounds.length}. Fix what is wrong.`, 'Take out the wrong piece, then put the right one in.'];
    const note = s.level.id === 'door' ? 'A doorway has no rough sill. The bottom plate is already left out across it.'
      : s.level.id === 'wide' ? 'The header here is two 2x10, stated for the level and not designed.'
        : 'Pick a piece, then tap where it goes on the elevation or the 3-D wall.';
    return [s.level.id === 'door' ? 'Frame the doorway.' : 'Frame the window.', note];
  }
  const tray = (s) => (s.level.kind === 'fix' ? [['out', 'Take out']] : []).concat(ORDER.map((r) => [r, G.cap(G.nameOf(r))]));

  // The missing place this tap is meant for. Uprights have one height each, so across counts most.
  function slotAt(s, hit) {
    const reach = Math.max(hit.tol, 3.5);
    const near = missing(s).filter((t) => t.role === s.tool).map((t) => ({ t, d: G.gap(s.wall, t, hit.u, hit.z) })).filter((q) => q.d <= reach);
    near.sort((a, b) => a.d - b.d);
    return near.length ? near[0].t : null;
  }
  function remove(s, part, text) {
    s.parts = s.parts.filter((p) => p !== part);
    s.wrong.delete(part.id);
    s.say(text, 'good');
  }
  // "Take out": only what is wrong comes out.
  function takeOut(s, hit) {
    const pieces = s.parts.filter((p) => V.wall.PIECES.includes(p.role));
    const bad = broken(s);
    if (bad && (hit.id === bad.id || (!hit.id && G.gap(s.wall, bad, hit.u, hit.z) <= Math.max(hit.tol, 3)))) {
      s.tool = bad.role;
      return remove(s, bad, `Yes. That ${G.nameOf(bad.role)} was wrong. Now tap where the right one goes.`);
    }
    const part = hit.id ? s.parts.find((p) => p.id === hit.id) : G.partAt(s.wall, pieces, hit.u, hit.z, hit.tol);
    if (!part) return s.say('Tap the piece you want to take out.');
    if (!V.wall.PIECES.includes(part.role)) return s.miss('Plates and studs stay where they are.');
    s.miss(`Leave that ${G.nameOf(part.role)}. It is where it belongs.`);
  }
  function put(s, hit) {
    const kind = s.tool, door = !s.wall.openings[0].sill;
    if (door && (kind === 'sill' || kind === 'cripple-bottom')) return s.miss('A doorway has no rough sill and nothing under it. You walk through there.');
    const slot = slotAt(s, hit), span = slot && V.wall.span(s.wall, slot);
    const got = V.wall.place(s.wall, s.parts, kind, slot ? (span.u0 + span.u1) / 2 : hit.u, slot ? (span.z0 + span.z1) / 2 : hit.z);
    if (!got.op) return got.why === 'Tap inside the wall.' ? s.say(got.why) : s.miss(got.why);
    s.parts = s.parts.concat(got.op);
    s.ghost = null;
    if (targets(s).some((t) => G.same(s.wall, got.op, t))) {
      return s.say(`${G.cap(G.nameOf(kind))} in. ${G.jobOf(kind)}`, 'good');
    }
    s.wrong.add(got.op.id);
    s.miss(`Not there. ${G.WHERE[kind]} Tap the red piece to take it out.`);
  }
  function tap(s, hit) {
    const reds = s.parts.filter((p) => s.wrong.has(p.id));
    const red = reds.find((p) => p.id === hit.id) || G.partAt(s.wall, reds, hit.u, hit.z, hit.tol);
    if (red) return remove(s, red, 'Taken out. Try again.');
    if (s.tool === 'out') takeOut(s, hit);
    else put(s, hit);
  }
  // First the words, with the place outlined; in "fix", which kind to look at, then the piece itself.
  function hint(s) {
    if (s.wrong.size) return s.say('Tap the red piece to take it out first.');
    const bad = broken(s);
    s.hints++;
    if (bad) {
      s.tool = 'out';
      if (!s.shown) { s.shown = true; return s.say(`Look closely at each ${G.nameOf(bad.role)}.`); }
      s.glow = new Set([bad.id]);
      return s.say(`The ${G.nameOf(bad.role)} shown in yellow is the wrong one.`);
    }
    const next = missing(s).sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role))[0];
    if (!next) return undefined;
    if (s.ghost && G.same(s.wall, s.ghost, next)) s.hints--;      // asked again about the same place
    s.ghost = next;
    s.tool = next.role;
    s.say(`Try the ${G.nameOf(next.role)} in the dashed place. ${G.WHERE[next.role]}`);
  }
  function list(s) {
    const r = checked(s), items = r.rules.map((q) => ({ ok: q.ok, title: q.title, why: q.why }));
    if (s.level.kind === 'fix') items.push({ ok: !r.extra.length, title: 'No piece out of place', why: 'Every piece in the wall has a job where it is.' });
    return { head: 'What the wall needs', items };
  }
  const done = (s) => checked(s).done;
  const rounds = (s) => (s.level.kind === 'fix' ? s.level.rounds.length : 1);

  G.modes = G.modes || {};
  G.modes.build = G.modes.fix = { start, task, tray, tap, hint, list, done, rounds, missing };
})(window);
