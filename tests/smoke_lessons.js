// Every scenario of rewrite/features/14_lessons.feature, by real clicks and taps: PC and iPad, a phone for S11.
// Also what has broken before: Undo after a moved sheet, a tool put down and taken up again, Fit beside a panel.
// Run: node tests/smoke_lessons.js [screenshot dir]
'use strict';
const assert = require('assert');
const { run, PAGE } = require('./page.js');

// Where each piece belongs: [role, u from the wall's left end, z up].
const PIECES = [['king', 27.75, 48], ['king', 68.25, 48], ['jack', 29.25, 40], ['jack', 66.75, 40], ['header', 48, 86], ['sill', 48, 44],
  ['cripple-top', 32, 92], ['cripple-top', 48, 92], ['cripple-top', 64, 92], ['cripple-bottom', 32, 20], ['cripple-bottom', 48, 20], ['cripple-bottom', 64, 20]];

function student(d, touch) {
  const p = d.page, wait = (ms) => p.waitForTimeout(ms);
  const s = {
    async press(id) { await p.locator(`[data-command="${id}"]:visible`).first().click(); await wait(150); },
    // A real click or tap; it fails when something lies over the place. A finger waits, so two taps are not a zoom.
    async hit([x, y]) {
      assert.strictEqual(await d.app(([a, b]) => (document.elementFromPoint(a, b) || {}).tagName, [x, y]), 'CANVAS', `something covers ${x}, ${y}`);
      if (touch) { await p.touchscreen.tap(x, y); await wait(420); } else { await p.mouse.click(x, y); await wait(120); }
    },
    elevation: () => d.app(() => window.vellum.doc.sheets().find((q) => q.lesson).id),
    async wall(u, z) { const [at] = await d.at(await s.elevation(), [[u - 48, -z]]); await s.hit(at); },
    async piece(role, u, z) {
      if (await d.app((r) => window.vellum.session.get().piece !== r, role)) await s.press(`lesson.piece.${role}`);
      await s.wall(u, z);
    },
    parts: () => d.app(() => window.vellum.model().model.parts.map((q) => ({ id: q.id, role: q.role, center: q.center, size: q.size }))),
    lesson: () => d.app(() => window.vellum.doc.sheets().find((q) => q.lesson).lesson),
    async lessons() {
      if (await d.app(() => window.vellum.session.get().panel === 'lessons')) return;
      if (await d.app(() => window.vellum.ui.phone())) await s.press('lesson.open');
      else { await p.locator('[data-panel="settings"]').click(); await p.locator('[data-open="lessons"]').click(); }
      await wait(150);
    },
    async start(id) { await s.lessons(); if (await p.locator('[data-command="lesson.list"]:visible').count()) await s.press('lesson.list'); await s.press(`lesson.${id}`); await p.waitForFunction((q) => (window.vellum.doc.sheets().find((r) => r.lesson) || { lesson: {} }).lesson.id === q, id); await wait(900); },
    ticks: () => p.evaluate(() => [...document.querySelectorAll('.lesson-rules li.ok')].map((l) => l.dataset.rule)),
    words: () => p.locator('[data-panel-body="lessons"]').innerText(),
    said: () => d.app(() => (window.vellum.session.get().said || {}).text || ''),
    // A place on the 3-D view where a tap picks this part (or nothing turns up).
    async inView(id) {
      const at = await d.app((want) => {
        const a = window.vellum, v = a.doc.sheets().find((q) => q.kind === 'view'), f = a.board.frame(v).body, b = a.board.el.getBoundingClientRect();
        for (let y = f.y + 2; y < f.y + f.h; y += 3) for (let x = f.x + 2; x < f.x + f.w; x += 2) {
          if (a.board.partAt(v, [x, y]) !== want) continue;
          const e = document.elementFromPoint(x + b.left, y + b.top);
          if (e && e.tagName === 'CANVAS') return [x + b.left, y + b.top];
        }
        return null;
      }, id);
      assert.ok(at, `${id} cannot be tapped in the 3-D view`);
      return at;
    },
    middle(part) { return [part.center[0] + 48, part.center[2]]; },
  };
  return s;
}
const counts = (parts) => parts.reduce((n, q) => Object.assign(n, { [q.role]: (n[q.role] || 0) + 1 }), {});

async function scenarios({ open, shot }, size) {
  const touch = size !== 'pc', d = await open({ size }), s = student(d, touch), p = d.page;
  const step = (name) => console.log(`  ${size} ${name}`);

  // S1: a visitor has drawn on the example
  const sheetA = await d.app(() => window.vellum.doc.sheets().find((q) => q.kind === 'front').id);
  const w = await d.app((q) => window.vellum.doc.sheet(q).window, sheetA);
  await d.draw(sheetA, [[w.u0 + w.w * 0.15, w.v0 + w.h * 0.2], [w.u0 + w.w * 0.3, w.v0 + w.h * 0.3]]);
  const mine = await d.app(() => ({ id: window.vellum.doc.project().id, lines: window.vellum.doc.all('items').length }));
  await s.start('frame');
  const kinds = await d.app(() => window.vellum.doc.sheets().map((q) => q.kind).sort());
  assert.deepStrictEqual(kinds, ['front', 'section', 'view']);
  assert.deepStrictEqual(counts(await s.parts()), { 'bottom-plate': 1, 'top-plate': 1, 'cap-plate': 1, stud: 4 });
  await d.app((q) => window.vellum.data.openProject(q), mine.id);
  assert.strictEqual(await d.app(() => window.vellum.doc.all('items').length), mine.lines, 'the drawing is still there');
  await s.lessons();
  await s.press('lesson.frame');
  await p.waitForTimeout(900);
  await shot(d, `${size}_s1_start`);
  step('S1');

  // S3: a jack where the king belongs; S4: taps that cannot work
  await s.piece('jack', 27.75, 40);
  assert.ok(!(await s.ticks()).includes('jacks'));
  assert.ok(/No rule wants these[\s\S]*jack stud/i.test(await s.words()), 'the stray jack is named');
  await shot(d, `${size}_s3_wrong`);
  const had = (await s.parts()).length;
  await s.wall(27.75, 40);
  assert.strictEqual(await s.said(), 'The jack stud is already there.');
  await s.piece('header', 6, 86);
  assert.strictEqual(await s.said(), 'Tap near the opening to put in the header.');
  await s.piece('cripple-top', 8, 92);
  assert.ok(/Tap nearer the window|already there/.test(await s.said()));
  assert.strictEqual((await s.parts()).length, had, 'nothing added');
  step('S3 S4');

  // S5: two in, one taken out, Undo
  await s.press('lesson.takeout');
  await s.wall(27.75, 40);
  await s.piece('king', 27.75, 48);
  await s.piece('king', 68.25, 48);
  assert.ok((await s.ticks()).includes('kings'));
  await s.press('lesson.takeout');
  await s.wall(68.25, 48);
  assert.ok(!(await s.ticks()).includes('kings'));
  await s.press('app.undo');
  assert.ok((await s.ticks()).includes('kings'));
  assert.strictEqual(counts(await s.parts()).king, 2);
  await s.wall(3, 48);
  await s.wall(0.75, 48);
  assert.strictEqual(await s.said(), 'The plates and studs stay. Only pieces you put in come out.');
  step('S5');

  // A piece stays chosen under another tool; pressing it takes up the framing hand again, not just lets go of it.
  await s.press('lesson.piece.jack');
  await p.locator('[data-command="tool:pencil"]').first().click();
  await s.press('lesson.piece.jack');
  assert.deepStrictEqual(await d.app(() => [window.vellum.session.get().tool, window.vellum.session.get().piece]), ['frame', 'jack']);

  // S2: the rest of the pieces
  for (const [role, u, z] of PIECES.slice(2)) {
    const n = (await s.parts()).length;
    await s.piece(role, u, z);
    assert.strictEqual((await s.parts()).length, n + 1, `${role} at ${u}, ${z}: ${await s.said()}`);
    if (role === 'header') await shot(d, `${size}_s2_header`);
  }
  assert.strictEqual((await s.ticks()).length, 7);
  assert.ok((await s.words()).includes('Done. Your window is framed.'));
  const section = await d.app(() => { const a = window.vellum, q = a.doc.sheets().find((r) => r.kind === 'section'); return window.VL.views.shapes(a.model().model, q).length; });
  assert.ok(section >= 5, `the section shows what is cut: ${section}`);
  await p.locator('[data-rule="clear"]').scrollIntoViewIfNeeded();
  await shot(d, `${size}_s2_done`);
  step('S2');

  // S9: close and open again
  const before = await s.parts();
  await p.reload(); await d.ready();
  await p.waitForTimeout(700);
  assert.deepStrictEqual(await s.parts(), before);
  await s.lessons();
  assert.strictEqual((await s.ticks()).length, 7);
  assert.strictEqual((await s.lesson()).id, 'frame');
  await s.press('lesson.list');
  assert.ok((await s.words()).includes('Lesson 2 · done'));
  await s.press('lesson.frame');
  step('S9');

  // S10
  await d.app(() => { navigator.clipboard.writeText = async (t) => { window.copied = t; }; });
  await s.press('lesson.copy');
  const copied = await d.app(() => window.copied);
  assert.ok(/8'-0" wall/.test(copied) && /What stands now:\n- bottom plate/.test(copied) && /Every rule of the lesson passes/.test(copied), copied);
  step('S10');

  // S7: tap a part in 3-D and hide it
  await p.locator('[aria-label="Close Lessons"]').click();
  await d.app(() => window.vellum.board.fit(window.vellum.doc.sheets()));
  await p.waitForTimeout(700);
  const header = 'w1-header-p1';
  const view = await s.inView(header);
  await s.hit(view);
  assert.ok((await p.locator('.partcard').innerText()).startsWith('Header'));
  await shot(d, `${size}_s7_picked`);
  await s.press('part.hide');
  assert.deepStrictEqual(await d.app(() => window.vellum.session.get().hiddenParts), [header]);
  assert.notStrictEqual(await d.app(([x, y]) => { const a = window.vellum, b = a.board.el.getBoundingClientRect(); return a.board.partAt(a.doc.sheets().find((q) => q.kind === 'view'), [x - b.left, y - b.top]); }, view), header);
  await s.press('part.all');
  assert.deepStrictEqual(await d.app(() => window.vellum.session.get().hiddenParts), []);
  await p.waitForTimeout(450);
  const turn = await s.inView('w1-king-p2'), camera = () => d.app(() => JSON.stringify(window.vellum.doc.sheets().find((q) => q.kind === 'view').camera));
  const was = await camera();
  await p.mouse.move(...turn); await p.mouse.down(); await p.mouse.move(turn[0] + 60, turn[1] + 25, { steps: 5 }); await p.mouse.up();
  await p.waitForTimeout(500);
  assert.notStrictEqual(await camera(), was, 'the view turned');
  assert.ok(!(await d.app(() => window.vellum.session.get().part)), 'turning picks nothing');
  step('S7');

  // S6: meet the wall
  await s.start('meet');
  await s.wall(12, 94.9);
  assert.ok(/That is the .*plate\. Look for the header/.test(await s.said()), await s.said());
  const asked = [['header', 48, 86], ['king', 27.75, 60], ['jack', 29.25, 40], ['sill', 48, 43.75], ['cripple-bottom', 48, 20], ['stud', 0.75, 48], ['bottom-plate', 12, 0.75], ['cap-plate', 48, 96.3]];
  for (const [i, [role, u, z]] of asked.entries()) {
    if (i === 0) await s.hit(await s.inView('w1-header')); else await s.wall(u, z);
    assert.strictEqual((await s.lesson()).round, i + 1, `${role}: ${await s.said()}`);
    if (i === 0) await shot(d, `${size}_s6_header`);
  }
  assert.ok((await s.words()).includes('Done. You found all the parts.'));
  step('S6');

  // S8, with a sheet moved by its bar and Undo between walls
  await s.start('find');
  for (let round = 0; round < 4; round++) {
    const wrong = await d.app((n) => window.VL.lessons.mistakes()[n].wrong, round);
    await s.wall(48, 0.75);
    assert.ok(/is not the mistake/.test(await s.said()), await s.said());
    const t = (await s.parts()).find((q) => q.id === wrong);
    await s.wall(...s.middle(t));
    assert.ok((await s.words()).includes('You found it.'), `wall ${round + 1}: ${await s.said()}`);
    if (round === 0) await shot(d, `${size}_s8_found`);
    if (round === 1) {                                 // an accidental drag of the sheet, then Undo after Next
      const bar = await d.app(() => { const a = window.vellum, q = a.doc.sheets().find((r) => r.lesson), f = a.board.frame(q), b = a.board.el.getBoundingClientRect(); return [b.left + f.x + f.w / 2, b.top + f.y + f.bar / 2]; });
      await p.mouse.move(...bar); await p.mouse.down(); await p.mouse.move(bar[0] + 30, bar[1] + 30, { steps: 4 }); await p.mouse.up();
      await s.press('lesson.next');
      await p.locator('[data-command="app.undo"]:visible').first().click();
      await p.waitForTimeout(300);
      assert.strictEqual((await s.lesson()).round, round + 1, 'Undo of a move does not take the lesson back');
    } else await s.press('lesson.next');
  }
  assert.ok((await s.words()).includes('You found all four mistakes.'));
  step('S8');

  // Fit keeps every sheet on the screen beside the open panel.
  await p.locator('[data-command="look.fit"]:visible').first().click();
  await p.waitForTimeout(700);
  const off = await d.app(() => {
    const a = window.vellum, b = a.board.el.getBoundingClientRect(), r = document.querySelector('#panel').getBoundingClientRect();
    return a.doc.shown().map((q) => a.board.frame(q)).filter((f) => f.x < -1 || f.x + f.w + b.left > r.left + 1).length;
  });
  assert.strictEqual(off, 0, 'Fit beside the panel');

  // the person's own project is as it was
  await d.app((q) => window.vellum.data.openProject(q), mine.id);
  assert.strictEqual(await d.app(() => window.vellum.doc.all('items').length), mine.lines);
  await d.done();
}

// A real first visit has the welcome card up. Going into a lesson puts it away, and the tall 3-D view holds the wall.
async function firstVisit({ open }) {
  const d = await open({ size: 'pc', url: `${PAGE}?welcome` }), s = student(d, false);
  await d.page.locator('.welcome').waitFor();
  await s.start('frame');
  assert.strictEqual(await d.page.locator('.welcome').count(), 0, 'the card is gone');
  assert.strictEqual(await d.app(() => window.vellum.doc.sheets().find((q) => q.kind === 'view').camera.radius), 280);
  await d.done();
}

// S11: a phone
async function phone({ open, shot }) {
  const d = await open({ size: 'phone' }), s = student(d, true), p = d.page;
  await s.start('frame');
  const sound = async (when) => {
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${when}: sideways scroll`);
    const over = await p.evaluate(() => {
      const r = (q) => { const e = document.querySelector(q); return e && !e.hidden && e.getClientRects().length ? e.getBoundingClientRect() : null; };
      const list = ['#panel', '#picked', '.partcard'].map((q) => [q, r(q)]).filter((q) => q[1]);
      return list.flatMap(([a, x], i) => list.slice(i + 1).filter(([, y]) => x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1).map(([b]) => `${a} over ${b}`));
    });
    assert.deepStrictEqual(over, [], when);
    const wide = await p.evaluate(() => [...document.querySelectorAll('#panel button, #panel li, #panel p')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
    assert.deepStrictEqual(wide, [], `${when}: words cut off`);
  };
  await sound('lesson 2');
  await s.piece('king', 27.75, 48);
  assert.strictEqual(counts(await s.parts()).king, 1, await s.said());
  await shot(d, 'phone_s11_panel');
  await s.press('lesson.list');
  await sound('the list');
  await s.press('lesson.meet');
  await p.waitForTimeout(900);
  await sound('lesson 1');
  await p.locator('[aria-label="Close Lessons"]').click();
  await s.press('sheet.previous');                        // A, B, then the 3-D view: one back
  await p.waitForTimeout(900);
  const at = await s.inView('w1-header');
  await s.hit(at);
  assert.ok((await p.locator('.partcard').innerText()).startsWith('Header'));
  await sound('a part picked');
  await shot(d, 'phone_s11_view');
  await s.lessons();
  assert.ok((await s.words()).includes('Found 0 of 8') || (await s.words()).includes('Found 1 of 8'));
  await d.done();
}

run('lessons', async (t) => {
  await scenarios(t, 'pc');
  await scenarios(t, 'ipad');
  await phone(t);
  await firstVisit(t);
});
