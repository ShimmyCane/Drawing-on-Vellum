/* Drawing on Vellum: the first framing lessons as data: the one wall they use, the eight parts to meet, the walls with
   one thing wrong, what a tap lands on, and the question to copy. It teaches arrangement; no size is designed.
   u runs along the wall from its left end, z up, inches. Pure. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('./wallcheck.js');
  const W = () => V.wall;

  const ASSIGNMENT = { id: 'w1', length: 96, height: 97.125, depth: 3.5, oc: 16, header: 7.25, openings: [{ from: 30, width: 36, sill: 44.5, head: 82.5 }] };
  const SAID = 'An 8\'-0" wall, 8\'-1 1/8" high, 2x4 studs at 16" on centre, one window with a rough opening 36" wide from 3\'-8 1/2" to 6\'-10 1/2" up, ' +
    'header of two 2x8.';
  const LIMIT = 'The header size is stated for the lesson, not designed. Real sizes and nailing come from the code or an engineer.';
  const LIST = [
    { id: 'meet', name: 'Meet the wall', learns: 'Tap each part asked for and learn its name and job.' },
    { id: 'frame', name: 'Frame the window', learns: 'The plates and studs stand. Put in the rest, and see why each piece is there.' },
    { id: 'find', name: 'Find the mistake', learns: 'Four walls, each with one thing wrong. Tap it.' },
  ];
  // The eight parts of lesson 1, in the order they are asked.
  const MEET = [
    { ask: 'the header', roles: ['header'], job: 'A header is a beam across the top of an opening. It carries what is above the opening to each side.' },
    { ask: 'a king stud', roles: ['king'],
      job: 'A king stud runs from the bottom plate to the top plate beside an opening. It holds the end of the header upright.' },
    { ask: 'a jack stud', roles: ['jack'], job: 'A jack stud, or trimmer, stops under the header. The header sits on it and its weight goes down it.' },
    { ask: 'the rough sill', roles: ['sill'], job: 'The rough sill closes the bottom of a window opening. The window sits on it.' },
    { ask: 'a cripple stud', roles: ['cripple-top', 'cripple-bottom'],
      job: 'A cripple is a short stud over a header or under a sill. It keeps the stud spacing, so wall sheets have something to fix to.' },
    { ask: 'a common stud', roles: ['stud'], job: 'A stud runs from plate to plate. Studs carry weight down and give the wall covering something to fix to.' },
    { ask: 'the bottom plate', roles: ['bottom-plate'], job: 'The bottom plate lies flat at the foot of the wall. The studs are nailed to it.' },
    { ask: 'a top plate', roles: ['top-plate', 'cap-plate'],
      job: 'Two top plates lie flat on the studs. The second laps the joints and corners of the first and ties walls together.' },
  ];

  const nameOf = (role) => (W().ROLES[role] || ['part'])[0];
  const isPiece = (part) => !!part && W().PIECES.includes(part.role);
  const startParts = (id) => (id === 'frame' ? W().standing(ASSIGNMENT) : W().layout(ASSIGNMENT));
  const mistakes = () => V.wallcheck.mistakes(ASSIGNMENT);

  // The part at (u, z), or within `near` inches of it; the closest, then the smallest.
  function partAt(parts, u, z, near) {
    const o = W().whole(ASSIGNMENT);
    const found = parts.filter((p) => p.role).map((p) => {
      const s = W().span(o, p), dx = Math.max(s.u0 - u, 0, u - s.u1), dz = Math.max(s.z0 - z, 0, z - s.z1);
      return { p, d: Math.hypot(dx, dz), a: (s.u1 - s.u0) * (s.z1 - s.z0) };
    }).filter((q) => q.d <= (near || 0));
    found.sort((a, b) => a.d - b.d || a.a - b.a);
    return found.length ? found[0].p : null;
  }
  // Puts a piece in where the tap means, but only round the window: { op } or { why }.
  function put(parts, kind, u, z) {
    const p = ASSIGNMENT.openings[0], T = W().T, got = W().place(ASSIGNMENT, parts, kind, u, z);
    if (!got.op) return got;
    const s = W().span(ASSIGNMENT, got.op);
    if (s.u0 < p.from - 2 * T - 6 || s.u1 > p.from + p.width + 2 * T + 6) return { why: 'Tap nearer the window. These pieces go round the opening.' };
    return got;
  }
  // The operations that turn the wall that stands into another one.
  function turnInto(parts, target) {
    const same = (a, b) => a && a.role === b.role && `${a.center}|${a.size}` === `${b.center}|${b.size}`;
    const by = new Map(target.map((t) => [t.id, t])), have = new Map(parts.map((p) => [p.id, p]));
    const gone = parts.filter((p) => !same(by.get(p.id) && have.get(p.id), by.get(p.id) || {})).map((p) => ({ op: 'delete', id: p.id }));
    return gone.concat(target.filter((t) => !same(have.get(t.id), t)));
  }

  const inch = (n) => V.formatLength(n);
  const line = (p) => { const s = W().span(ASSIGNMENT, p);
    return `- ${nameOf(p.role)}: ${inch(s.u0)} to ${inch(s.u1)} from the left end, ${inch(s.z0)} to ${inch(s.z1)} up`; };
  // The words to paste into an AI chat. For lesson 3 the answer is not told.
  function question(state, parts) {
    const id = state.id, lesson = LIST.find((l) => l.id === id);
    const out = [`I am learning wood stud wall framing. Lesson: ${lesson.name}.`, `The wall: ${SAID}`, LIMIT, '', 'What stands now:', ...parts.map(line), ''];
    if (id === 'frame') {
      const r = V.wallcheck.check(ASSIGNMENT, parts), bad = r.rules.filter((q) => !q.ok);
      const extra = parts.filter((p) => r.extra.includes(p.id));
      out.push(bad.length ? 'Not yet right:' : 'Every rule of the lesson passes.', ...bad.map((q) => `- ${q.title}. ${q.why}`));
      if (extra.length) out.push('Pieces that no rule wants:', ...extra.map(line));
      out.push('', 'Please explain what I should think about next, without doing it all for me.');
    } else if (id === 'meet') {
      const q = MEET[state.round];
      out.push(q ? `I am asked to find ${q.ask}. I have found ${state.round} of ${MEET.length}.` : 'I have found all the parts.',
        '', 'Please help me understand what this part is and why it is there.');
    } else {
      out.push('One thing in this wall may be wrong. Please help me look for it with questions, without telling me the answer at once.');
    }
    return out.join('\n');
  }

  V.lessons = { ASSIGNMENT, SAID, LIMIT, LIST, MEET, nameOf, isPiece, startParts, mistakes, partAt, put, turnInto, question };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
