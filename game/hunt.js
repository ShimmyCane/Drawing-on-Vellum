/* The looking levels: "Name the parts" asks for one part after another; "Find the mistake" shows walls with one thing
   wrong (V.wallcheck.mistakes). Nothing is put in; a tap answers. */
(function (root) {
  'use strict';
  const V = root.VL, G = V.game;
  const asked = () => V.lessons.MEET;
  const mistake = (s) => V.wallcheck.mistakes(s.wall)[s.round];

  function reset(s) {
    s.wrong = new Set();
    s.ghost = null;
    s.broken = null;
    s.tool = null;
    s.solved = false;
  }

  const names = {
    rounds: () => asked().length,
    start(s) {
      reset(s);
      s.parts = V.wall.layout(s.wall);
    },
    task: (s) => [`Tap ${asked()[s.round].ask}.`, `Part ${s.round + 1} of ${asked().length}. Tap the elevation or the 3-D wall.`],
    tap(s, hit) {
      const q = asked()[s.round], wanted = s.parts.filter((p) => q.roles.includes(p.role));
      const got = hit.id ? wanted.find((p) => p.id === hit.id) : G.partAt(s.wall, wanted, hit.u, hit.z, hit.tol);
      if (got) {
        s.picked = new Set([got.id]);
        s.solved = true;
        return s.say(`Yes, ${q.ask}. ${q.job}`, 'good');
      }
      const other = s.parts.find((p) => p.id === hit.id) || G.partAt(s.wall, s.parts, hit.u, hit.z, hit.tol);
      if (!other) return s.say('Tap one of the pieces of the wall.');
      s.miss(`That is ${/^[aeiou]/.test(G.nameOf(other.role)) ? 'an' : 'a'} ${G.nameOf(other.role)}. Look for ${q.ask}.`);
    },
    hint(s) {
      const q = asked()[s.round];
      s.hints++;
      s.glow = new Set(s.parts.filter((p) => q.roles.includes(p.role)).map((p) => p.id));
      s.say(`${G.cap(q.ask)} is shown in yellow. Tap it.`);
    },
    list: (s) => ({ head: 'Parts to find', items: asked().map((q, i) => {
      const ok = i < s.round || (i === s.round && s.solved);
      return { ok, title: ok ? G.cap(q.ask.replace(/^(a|an|the) /, '')) : `Part ${i + 1}`, why: ok ? q.job : '' };
    }) }),
    done: (s) => s.solved,
  };

  // Found by tapping the piece itself, or the empty place where it ought to be.
  function isIt(s, hit) {
    const m = mistake(s), bad = s.parts.find((p) => p.id === m.wrong), right = V.wall.layout(s.wall).find((p) => p.id === m.wrong);
    if (hit.id) return hit.id === bad.id;
    const reach = Math.max(hit.tol, 3);
    return G.gap(s.wall, bad, hit.u, hit.z) <= reach || G.gap(s.wall, right, hit.u, hit.z) <= reach;
  }
  const find = {
    rounds: (s) => V.wallcheck.mistakes(s.wall).length,
    start(s) {
      reset(s);
      s.parts = mistake(s).ops.slice();
    },
    task: (s) => [`Wall ${s.round + 1} of ${V.wallcheck.mistakes(s.wall).length}. Tap what is wrong.`, 'One thing in this wall is not right.'],
    tap(s, hit) {
      if (isIt(s, hit)) {
        s.solved = true;
        s.wrong = new Set([mistake(s).wrong]);
        return s.say(`Found it. ${mistake(s).why}`, 'good');
      }
      const other = s.parts.find((p) => p.id === hit.id) || G.partAt(s.wall, s.parts, hit.u, hit.z, hit.tol);
      if (!other) return s.say('Tap the piece that looks wrong.');
      s.miss(`That ${G.nameOf(other.role)} is fine. Compare the two sides of the opening.`);
    },
    hint(s) {
      const role = s.parts.find((p) => p.id === mistake(s).wrong).role;
      s.hints++;
      if (!s.shown) { s.shown = true; return s.say(`Look closely at each ${G.nameOf(role)}.`); }
      s.glow = new Set([mistake(s).wrong]);
      s.say('The wrong piece is shown in yellow. Tap it.');
    },
    list: (s) => ({ head: 'Mistakes to find', items: V.wallcheck.mistakes(s.wall).map((m, i) => {
      const ok = i < s.round || (i === s.round && s.solved);
      return { ok, title: `Wall ${i + 1}`, why: ok ? m.why : '' };
    }) }),
    done: (s) => s.solved,
  };

  G.modes = G.modes || {};
  G.modes.name = names;
  G.modes.find = find;
})(window);
