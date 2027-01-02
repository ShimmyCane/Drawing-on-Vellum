// Walk in a 3-D view: W and S walk, A and D turn, Q and E step aside, X turns round, and those keys do not pick up the
// arc, the eraser or the section line while walking. Run: node tests/smoke_walk.js [screenshot dir]
const assert = require('assert');
const P = require('./page.js');
const wait = (d, ms) => d.page.waitForTimeout(ms || 400);
const parts = [
  { id: 't-floor', shape: 'box', color: 'wood', center: [180, 0, -2], size: [420, 300, 4] },
  { id: 't-wall', shape: 'box', color: 'white', center: [330, 0, 80], size: [6, 300, 160] },
];
const start = { eye: [0, 0, 66], aim: [120, 0, 66], lens: 24, from: 'none' };
const view = (d) => d.app(() => JSON.parse(JSON.stringify(window.vellum.sheet())));
const state = (d) => d.app(() => { const s = window.vellum.session.get(); return { mode: s.mode, tool: s.tool }; });
const heading = (shot) => Math.atan2(shot.aim[1] - shot.eye[1], shot.aim[0] - shot.eye[0]);
async function hold(d, key, ms) { await d.page.keyboard.down(key); await wait(d, ms); await d.page.keyboard.up(key); await wait(d, 500); }

P.run('walk', async ({ open, shot }) => {
  const d = await open({ size: 'pc' });
  await d.app(([list, s0]) => {
    const { VL: V, vellum: v } = window, p = v.doc.project().id;
    v.doc.change('Parts', (tx) => {
      for (const o of v.doc.all('ops')) tx.put('ops', Object.assign({}, o, { deleted: true }));
      list.forEach((part, i) => tx.put('ops', { id: V.uid('o'), project: p, seq: 900 + i, status: 'accepted', rev: 1, batch: 't', author: 'user', op: Object.assign({ op: 'add' }, part) }));
    });
    const s = v.doc.sheets().find((q) => q.kind === 'view');
    v.doc.change('Shot', (tx) => tx.patch('sheets', s.id, { shot: s0, camera: null }));
    v.board.choose(v.doc.sheet(s.id));
    v.board.fit([v.doc.sheet(s.id)]);
  }, [parts, start]);
  await d.page.waitForFunction(() => window.THREE); await wait(d, 1000);
  const tool = (await state(d)).tool;
  assert.ok(await d.app(() => window.VL.commands.can(window.vellum, 'view.walk')), 'Walk is offered on a 3-D view');

  await d.app(() => window.vellum.run('view.walk'));
  assert.strictEqual((await state(d)).mode, 'walk');

  // W walks forward along the way it faces, level, at eye height; Shift is faster
  await hold(d, 'w', 500);
  let s = (await view(d)).shot;
  assert.ok(s.eye[0] > 8 && s.eye[0] < 60, `W walked forward (${s.eye})`);
  assert.ok(Math.abs(s.eye[1]) < 0.1 && s.eye[2] === 66 && s.aim[2] === 66, `level, at eye height (${s.eye} ${s.aim})`);
  assert.strictEqual(s.from, 'none', 'the camera keeps its plan');
  const x0 = s.eye[0];
  await d.page.keyboard.down('Shift'); await hold(d, 'W', 500); await d.page.keyboard.up('Shift');
  s = (await view(d)).shot;
  assert.ok(s.eye[0] - x0 > (x0 - 0) * 1.5, `Shift walks faster (${x0} then ${s.eye[0]})`);
  await hold(d, 's', 300);
  assert.ok((await view(d)).shot.eye[0] < s.eye[0], 'S walks back');

  // Q steps left, E steps right, still facing the same way
  s = (await view(d)).shot;
  await hold(d, 'q', 400);
  const q = (await view(d)).shot;
  assert.ok(q.eye[1] > s.eye[1] + 5 && Math.abs(heading(q)) < 0.01, `Q stepped left (${q.eye})`);
  await hold(d, 'e', 400);
  assert.ok((await view(d)).shot.eye[1] < q.eye[1] - 5, 'E stepped right');

  // A turns left, D right, standing still; none of them picks up a tool
  s = (await view(d)).shot;
  await hold(d, 'a', 400);
  const a = (await view(d)).shot;
  assert.ok(heading(a) > 0.2, `A turned left (${heading(a)})`);
  assert.deepStrictEqual(a.eye, s.eye, 'turning does not walk');
  await hold(d, 'd', 400);
  assert.ok(heading((await view(d)).shot) < heading(a) - 0.2, 'D turned right');
  assert.strictEqual((await state(d)).tool, tool, 'A, E and the others stay the walk\'s: no tool was picked up');

  // X turns round, once for each press
  s = (await view(d)).shot;
  await d.page.keyboard.press('x'); await wait(d, 500);
  const x = (await view(d)).shot, turned = Math.abs(((((heading(x) - heading(s)) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI); // how far from half a turn
  assert.ok(turned < 0.02, `X turned round (${heading(s)} to ${heading(x)})`);
  assert.deepStrictEqual(x.eye, s.eye);
  assert.strictEqual((await state(d)).mode, 'walk', 'X is not the section line while walking');
  await shot(d, '1_walked');
  assert.ok(!(await d.app(() => /Turn|Walk/.test(window.vellum.doc.canUndo() || ''))), 'walking is not a step of Undo');

  // Escape stops; a camera view keeps where it was walked to, and W is the keys' own again
  await d.page.keyboard.press('Escape'); await wait(d, 400);
  assert.strictEqual((await state(d)).mode, null);
  const kept = (await view(d)).shot;
  assert.deepStrictEqual(kept.eye, x.eye, 'the camera stays where it was walked');
  await hold(d, 'w', 300);
  assert.deepStrictEqual((await view(d)).shot.eye, kept.eye, 'W does nothing once walking has stopped');

  // a view that goes round the model stands where it looks, then goes back to going round
  await d.app(() => { const v = window.vellum; v.doc.change('Round', (tx) => tx.patch('sheets', v.sheet().id, { shot: null, camera: null })); });
  await wait(d, 500);
  await d.app(() => window.vellum.run('view.walk'));
  s = (await view(d)).shot;
  assert.ok(s && s.walked && s.eye[2] === 66, `stands at eye height (${JSON.stringify(s)})`);
  assert.ok(Math.abs(s.eye[0] - 177) < 30 && Math.abs(s.eye[1]) < 30, `where it was looking, the middle of the model (${s.eye})`);
  await hold(d, 'w', 400);
  assert.ok((await view(d)).shot.eye[0] !== s.eye[0] || (await view(d)).shot.eye[1] !== s.eye[1], 'walks');
  await shot(d, '2_round_walked');
  await d.app(() => window.vellum.run('view.walk'));
  await wait(d, 500);
  const back = await view(d);
  assert.ok(!back.shot && (await state(d)).mode === null, 'pressed again: it goes round the model again');
  assert.ok(await d.app(() => !!window.VL.commands.get('view.angle').when(window.vellum)), 'angles again');
  await d.done();
});
