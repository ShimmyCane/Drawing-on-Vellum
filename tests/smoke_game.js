// The framing game (game/index.html) played with real clicks: every level, the reference walls, three screen sizes.
// node tests/smoke_game.js [folder for screenshots]
const path = require('path'), assert = require('assert');
const { run, root } = require('./page.js');
const GAME = process.env.VELLUM_GAME || 'file://' + encodeURI(path.join(root, 'game', 'index.html'));

run('game', async ({ open, shot }) => {
  const make = async (size, hash) => {
    const d = await open({ size, url: GAME + (hash || '') });
    await d.page.waitForFunction(() => window.VL.game.stage.solid.ready(), null, { timeout: 15000 }).catch((e) => { if (hash) throw e; });
    return d;
  };
  const g = (d, fn, arg) => d.page.evaluate(fn, arg);
  // A real click at (u, z) on the elevation or the 3-D wall.
  async function tap(d, u, z, on) {
    const view = on || 'flat';
    await d.page.locator(`#${view}`).evaluate((el) => el.scrollIntoView({ block: 'start' }));
    const [x, y] = await g(d, ([v, a, b]) => window.VL.game.stage[v].toPage(a, b), [view, u, z]);
    await d.page.mouse.click(x, y);
  }
  // A real click in the middle of the piece as it is drawn.
  async function tapDrawn(d, id) {
    await d.page.locator('#flat').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    const box = await d.page.locator(`#flat polygon[data-id="${id}"]`).boundingBox();
    await d.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }
  const middle = (d, find) => g(d, (f) => {
    const G = window.VL.game, s = G.state(), p = eval(f)(s, G), q = window.VL.wall.span(s.wall, p);
    return { u: (q.u0 + q.u1) / 2, z: (q.z0 + q.z1) / 2, role: p.role, id: p.id };
  }, String(find));
  const stars = (d) => d.page.locator('#result .stars').getAttribute('aria-label');
  const wide = (d) => g(d, () => document.documentElement.scrollWidth - window.innerWidth);
  const misses = (d) => g(d, () => window.VL.game.state().misses);
  // Every button and link that shows is at least 44 px each way.
  const small = (d) => g(d, () => [...document.querySelectorAll('a, button')].filter((e) => e.offsetParent)
    .map((e) => [e.textContent, e.getBoundingClientRect()]).filter(([, r]) => r.width < 44 || r.height < 44).map(([t]) => t));

  async function names(d) {
    const n = await g(d, () => window.VL.lessons.MEET.length);
    for (let i = 0; i < n; i++) {
      const t = await middle(d, (s) => {
        const q = window.VL.lessons.MEET[s.round];
        return s.parts.find((p) => q.roles.includes(p.role));
      });
      await tapDrawn(d, t.id);
      assert.ok(await g(d, () => window.VL.game.state().solved), `name part ${i + 1}`);
      if (i + 1 < n) await d.page.click('#next');
    }
  }
  async function build(d, on) {
    for (let i = 0; i < 20; i++) {
      const left = await g(d, () => { const G = window.VL.game; return G.modes.build.missing(G.state()).length; });
      if (!left) return;
      const t = await middle(d, (s, G) => G.modes.build.missing(s)[0]);
      await d.page.click(`[data-tool="${t.role}"]`);
      await tap(d, t.u, t.z, on);
      const now = await g(d, () => { const G = window.VL.game; return G.modes.build.missing(G.state()).length; });
      assert.strictEqual(now, left - 1, `${t.role} at ${t.u}, ${t.z} did not go in: ${await d.page.textContent('#said')}`);
    }
  }
  async function find(d) {
    for (let i = 0; i < 4; i++) {
      const t = await middle(d, (s) => s.parts.find((p) => p.id === window.VL.wallcheck.mistakes(s.wall)[s.round].wrong));
      await tapDrawn(d, t.id);
      assert.ok(await g(d, () => window.VL.game.state().solved), `mistake ${i + 1}: ${await d.page.textContent('#said')}`);
      if (i < 3) await d.page.click('#next');
    }
  }
  async function fix(d) {
    for (let i = 0; i < 3; i++) {
      const t = await middle(d, (s) => s.broken);
      await d.page.click('[data-tool="out"]');
      await tapDrawn(d, t.id);
      assert.ok(await g(d, () => !window.VL.game.state().parts.includes(window.VL.game.state().broken)), `take out ${i + 1}: ${await d.page.textContent('#said')}`);
      await build(d);
      if (i < 2) await d.page.click('#next');
    }
  }
  // Each fault is tapped where it is, given its reason, and the wall is judged; then the question.
  async function check(d) {
    const rounds = [[['jack-left', 'short']], [['header', 'height'], ['cripple-bottom-2', 'off']],
      [['king-left', 'short'], ['jack-right', 'missing'], ['sill', 'height']], []];
    const before = await misses(d);
    await d.page.click('[data-tool="accept"]');
    assert.strictEqual(await misses(d), before + 1, 'a faulty wall was accepted');
    for (const [i, faults] of rounds.entries()) {
      for (const [id, reason] of faults) {
        if (reason === 'missing') {
          const t = await middle(d, (s) => window.VL.wall.layout(s.wall).find((p) => p.id === 'w-jack-right'));
          await tap(d, t.u, 40);
        } else await tapDrawn(d, `w-${id}`);
        await d.page.click(`[data-tool="${reason}"]`);
        assert.match(await d.page.textContent('#said'), /Found it/, `wall ${i + 1} ${id}`);
      }
      await d.page.click(`[data-tool="${faults.length ? 'back' : 'accept'}"]`);
      assert.ok(await g(d, () => window.VL.game.state().solved), `verdict ${i + 1}: ${await d.page.textContent('#said')}`);
      await d.page.click('#next');
    }
    await d.page.click('[data-tool="load"]');
  }
  const PLAY = { names, window: build, door: build, wide: build, find, fix, check };

  for (const size of ['pc', 'ipad', 'phone']) {
    const d = await make(size);
    assert.strictEqual(await wide(d), 0, `${size}: the level list scrolls sideways`);
    await shot(d, `${size}_levels`);
    for (const [id, play] of Object.entries(PLAY)) {
      await g(d, (h) => { location.hash = h; }, `#level/${id}`);
      await d.page.waitForFunction(() => window.VL.game.stage.solid.ready());
      assert.strictEqual(await wide(d), 0, `${size} ${id}: scrolls sideways`);
      assert.deepStrictEqual(await small(d), [], `${size} ${id}: small targets`);
      if (id === 'window') await wrongTries(d, size);
      if (id === 'door') { await d.page.click('#hint'); await shot(d, `${size}_door_hint`); }
      await play(d);
      await d.page.waitForSelector('#result:not([hidden])');
      assert.match(await stars(d), id === 'window' || id === 'check' ? /^[23] of 3/ : /^3 of 3/, `${size} ${id}`);
      await shot(d, `${size}_${id}_done`);
      await d.page.click('#look');
    }
    assert.strictEqual(await g(d, () => Object.keys(JSON.parse(localStorage.getItem('vl2.game.progress'))).length), 7);
    assert.strictEqual(await g(d, () => Object.keys(localStorage).filter((k) => !k.startsWith('vl2.')).length), 0);
    await reference(d, size);
    await d.page.click('#home-link');
    assert.match(await d.page.textContent('#stars'), /(19|20) of 21/);
    await d.done();
  }

  // Wrong tries: a piece in the wrong place turns red, says why, and comes out with a tap.
  async function wrongTries(d, size) {
    await d.page.click('[data-tool="jack"]');
    await tap(d, 10, 50);
    assert.strictEqual(await misses(d), 1);
    assert.match(await d.page.textContent('#said'), /Not there/);
    await shot(d, `${size}_window_wrong`);
    await tap(d, 10, 50);
    assert.strictEqual(await g(d, () => window.VL.game.state().wrong.size), 0, 'the red piece did not come out');
    await d.page.click('#hint');
    await d.page.click('#hint');
    assert.strictEqual(await g(d, () => window.VL.game.state().hints), 1, 'the same hint costs once');
    // the first pieces go in on the 3-D wall
    for (let i = 0; i < 3; i++) {
      const t = await middle(d, (s, G) => G.modes.build.missing(s)[0]);
      await d.page.click(`[data-tool="${t.role}"]`);
      await tap(d, t.u, t.z, 'solid');
    }
    assert.strictEqual(await misses(d), 1, `3-D taps: ${await d.page.textContent('#said')}`);
    await shot(d, `${size}_window_part`);
  }
  // The drawing stays inside its frame.
  function drawnInside(d) { return g(d, () => {
    const box = document.querySelector('#flat svg').getBoundingClientRect();
    return [...document.querySelectorAll('#flat polygon')].every((p) => {
      const q = p.getBoundingClientRect();
      return q.left >= box.left - 1 && q.right <= box.right + 1;
    });
  }); }
  async function reference(d, size) {
    for (const id of ['window', 'door', 'two', 'plain', 'long']) {
      await g(d, (h) => { location.hash = h; }, `#walls/${id}`);
      assert.ok(await drawnInside(d), `${id}: the drawing is cut off`);
      await tap(d, 0.7, 50);
      assert.match(await d.page.textContent('#said'), /^Stud/, id);
      for (let i = 0; i < 6; i++) {
        await d.page.click('#path');
        if (i === 2) await shot(d, `${size}_ref_${id}`);
        if (/^Show/.test(await d.page.textContent('#path'))) break;
      }
      await d.page.click('[data-role="bottom-plate"]');
      assert.match(await d.page.textContent('#said'), /^Bottom plate/);
      assert.strictEqual(await wide(d), 0, `${size} ${id}: scrolls sideways`);
      assert.deepStrictEqual(await small(d), [], `${size} ${id}: small targets`);
    }
    // a drag turns the wall and is not a tap
    await d.page.locator('#solid').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    const was = await g(d, () => window.VL.game.stage.solid.camera().theta), box = await d.page.locator('#solid').boundingBox();
    await d.page.mouse.move(box.x + 60, box.y + 60);
    await d.page.mouse.down();
    await d.page.mouse.move(box.x + 180, box.y + 80, { steps: 5 });
    await d.page.mouse.up();
    assert.notStrictEqual(await g(d, () => window.VL.game.stage.solid.camera().theta), was, 'the wall did not turn');
    await shot(d, `${size}_ref_turned`);
  }
});
