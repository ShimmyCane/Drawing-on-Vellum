/* "Check the AI's wall": a proposed wall with planted faults. The student taps a piece, or the place where one is missing,
   says what is wrong, then accepts the wall or sends it back. One wall has no fault. It ends with a question on why.
   No live AI: the faults are made here. */
(function (root) {
  'use strict';
  const V = root.VL, G = V.game;

  const move = (p, z0, z1) => Object.assign({}, p, { center: [p.center[0], p.center[1], (z0 + z1) / 2], size: [p.size[0], p.size[1], z1 - z0] });
  // Each fault: the piece it spoils, the reason that names it, what to say, and the change (none: the piece is left out).
  const FAULTS = {
    'short-jack': { id: 'jack-left', reason: 'short', change: (p, s) => move(p, s.z0, s.z1 - 4),
      why: 'That jack stops short, so the header has nothing to sit on at this end.' },
    'short-king': { id: 'king-left', reason: 'short', change: (p, s, o) => move(p, s.z0, o.openings[0].head),
      why: 'A king stud runs from plate to plate. That one stops under the header.' },
    'header-low': { id: 'header', reason: 'height', change: (p, s) => move(p, s.z0 - 4, s.z1 - 4),
      why: 'The header hangs into the rough opening. The window would not fit.' },
    'sill-high': { id: 'sill', reason: 'height', change: (p, s) => move(p, s.z0 + 4, s.z1 + 4),
      why: 'The rough sill is above its height. The opening is short and the cripples do not reach it.' },
    'cripple-off': { id: 'cripple-bottom-2', reason: 'off', change: (p) => Object.assign({}, p, { center: [p.center[0] + 5, p.center[1], p.center[2]] }),
      why: 'That cripple is off the stud marks, so a sheet edge would miss it.' },
    'no-jack': { id: 'jack-right', reason: 'missing', change: null,
      why: 'A jack is missing here. That end of the header has nothing under it.' },
  };
  const ROUNDS = [
    { wall: 'window', faults: ['short-jack'] },
    { wall: 'window', faults: ['header-low', 'cripple-off'] },
    { wall: 'window', faults: ['short-king', 'no-jack', 'sill-high'] },
    { wall: 'wide', faults: [] },
    { wall: 'window', faults: ['short-jack'], question: true },
  ];
  const QUESTION = 'Why is a short jack worse than it looks?';
  const ANSWERS = [
    ['size', 'The window ends up a little small', 'The opening stays the same size. Look at what stands on the jack.'],
    ['load', 'The header load hangs on nails', ''],
    ['looks', 'The wall looks uneven', 'Sheets would cover it. The trouble is what the jack is there to hold.'],
  ];
  const REASONS = [['short', 'Stops short'], ['height', 'Wrong height'], ['off', 'Off the marks'], ['missing', 'Piece missing']];
  const VERDICTS = [['accept', 'Accept wall'], ['back', 'Send it back']];

  const full = (s, key) => `${s.wall.id}-${FAULTS[key].id}`;
  const open = (s) => ROUNDS[s.round].faults.filter((k) => !s.found.has(k));

  function start(s) {
    const r = ROUNDS[s.round];
    s.wall = G.WALLS[r.wall];
    s.wrong = new Set();
    s.picked = new Set();
    s.found = new Set();
    s.ghost = null;
    s.broken = null;
    s.tool = null;
    s.spot = null;
    s.solved = false;
    s.parts = V.wall.layout(s.wall);
    for (const key of r.faults) {
      const f = FAULTS[key], was = s.parts.find((p) => p.id === full(s, key));
      s.parts = f.change ? s.parts.map((p) => (p === was ? f.change(p, V.wall.span(s.wall, p), s.wall) : p)) : s.parts.filter((p) => p !== was);
    }
    if (r.question) s.wrong = new Set([full(s, 'short-jack')]);
  }
  function task(s) {
    if (ROUNDS[s.round].question) return [QUESTION, 'Pick one answer.'];
    return [`Proposed wall ${s.round + 1} of ${ROUNDS.length - 1}. Check it before you accept it.`,
      'Tap a suspect piece, or the place where one is missing, and say what is wrong. Some walls may be sound.'];
  }
  const tray = (s) => (ROUNDS[s.round].question ? ANSWERS.map(([id, words]) => [id, words]) : REASONS.concat(VERDICTS));

  // The missing piece whose place this tap is in, if nothing stands right there.
  function gapAt(s, hit) {
    if (hit.id) return null;
    return ROUNDS[s.round].faults.filter((k) => !FAULTS[k].change)
      .find((k) => G.gap(s.wall, V.wall.layout(s.wall).find((p) => p.id === full(s, k)), hit.u, hit.z) <= Math.max(hit.tol, 3)) || null;
  }
  function tap(s, hit) {
    if (ROUNDS[s.round].question) return s.say('Pick one of the three answers.');
    const gone = gapAt(s, hit);
    const part = gone ? null : s.parts.find((p) => p.id === hit.id) || G.partAt(s.wall, s.parts, hit.u, hit.z, hit.tol);
    s.spot = { part, gone };
    s.picked = new Set(part ? [part.id] : []);
    s.say(part ? `You picked the ${G.nameOf(part.role)}. What is wrong with it?` : 'You picked an empty place. What is wrong there?');
  }
  function found(s, key) {
    s.found.add(key);
    if (FAULTS[key].change) s.wrong.add(full(s, key));
    else s.ghost = V.wall.layout(s.wall).find((p) => p.id === full(s, key));
    s.spot = null;
    s.picked = new Set();
    s.say(`Found it. ${FAULTS[key].why}`, 'good');
  }
  function reason(s, id) {
    if (!s.spot) return s.say('First tap a piece, or the place where one is missing.');
    const { part, gone } = s.spot;
    const key = gone || open(s).find((k) => FAULTS[k].change && part && part.id === full(s, k));
    if (key) return FAULTS[key].reason === id ? found(s, key) : s.miss('Something is not right there, but that is not it.');
    if (part && [...s.found].some((k) => FAULTS[k].change && full(s, k) === part.id)) return s.say('You already found that one.');
    // A cripple left hanging under a raised sill is the right length: the sill is what moved.
    if (part && part.role === 'cripple-bottom' && open(s).includes('sill-high')) return s.say('That cripple is the right length. Look at what should sit on it.');
    s.miss(part ? `That ${G.nameOf(part.role)} is sound.` : 'Nothing is missing there.');
  }
  function verdict(s, id) {
    const left = open(s).length;
    if (left) return s.miss(id === 'accept' ? 'Do not accept it yet. Something is still wrong.' : 'Send it back with every fault marked. There is more to find.');
    if (id === 'back' && !s.found.size) return s.miss('This wall is sound. Sending back good work costs time too.');
    s.solved = true;
    s.say(s.found.size ? 'Sent back with every fault marked.' : 'Right. Nothing is wrong with this one.', 'good');
  }
  function choose(s, id) {
    if (s.solved) return undefined;
    if (ROUNDS[s.round].question) {
      const a = ANSWERS.find((q) => q[0] === id);
      if (id !== 'load') return s.miss(a[2]);
      s.solved = true;
      return s.say('Yes. The jack is what the header sits on. With a gap, only the nails hold it.', 'good');
    }
    return id === 'accept' || id === 'back' ? verdict(s, id) : reason(s, id);
  }
  function hint(s) {
    s.hints++;
    if (ROUNDS[s.round].question) return s.say('Think about what rests on top of a jack stud.');
    const key = open(s)[0];
    if (!key) return s.say('Compare both sides of the opening, the heights and the stud marks. If all is right, accept it.');
    const role = FAULTS[key].id.replace(/-(left|right|\d+)$/, '');
    return s.say(`Look closely at each ${G.nameOf(role)}.`);
  }
  function list(s) {
    return { head: 'Walls to check', items: ROUNDS.map((r, i) => {
      const ok = i < s.round || (i === s.round && s.solved);
      const title = r.question ? 'Why it matters' : `Wall ${i + 1}`;
      const why = !ok || r.question ? '' : r.faults.length ? r.faults.map((k) => FAULTS[k].why).join(' ') : 'Sound. It could be accepted as it was.';
      return { ok, title, why };
    }) };
  }

  G.modes = G.modes || {};
  G.modes.check = { start, task, tray, tap, choose, hint, list, done: (s) => s.solved, rounds: () => ROUNDS.length };
})(window);
