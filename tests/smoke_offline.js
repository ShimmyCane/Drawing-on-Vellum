// No connection: a line drawn offline is kept on the device through a reload, reaches the database when the connection
// is back, and the save light says where the work is at each step. Run: node tests/smoke_offline.js [screenshot dir]
'use strict';
const assert = require('assert');
const { run, PAGE } = require('./page.js');
const until = (d, fn, arg) => d.page.waitForFunction(fn, arg, { timeout: 15000 });
const word = (d) => d.app(() => document.querySelector('.save .word').textContent);
const light = (d, text) => until(d, (t) => document.querySelector('.save .word').textContent === t, text)
  .catch(async () => { throw new Error(`the save light says "${await word(d)}", not "${text}"`); });
run('offline', async ({ open, shot }) => {
  const d = await open({ signedIn: true }), db = d.database;
  const p = await d.app(async () => (await window.vellum.data.newProject('Offline')).id);
  await d.app(() => window.vellum.data.syncNow());
  await light(d, 'Saved');
  assert.ok(db.db.vl2_projects.has(p), 'the project is in the database');
  const sheet = await d.app(() => { const a = window.vellum, s = a.doc.sheets()[0]; a.session.set({ sheet: s.id, tool: 'pencil' }); a.board.fit([s]); return s.id; });
  await d.page.waitForTimeout(400);

  // offline: drawn, kept here, not sent, and said
  // Chromium's offline mode does not stop requests that the stand-in database answers, so those are cut here too.
  const cut = (r) => r.abort('internetdisconnected');
  await d.context.route(/\.supabase\.co\//, cut);
  await d.context.setOffline(true);
  await until(d, () => navigator.onLine === false);
  await light(d, 'On this device');
  assert.match(await d.app(() => document.querySelector('.save').title), /offline/i, 'the light says why');
  const w = await d.app((q) => window.vellum.doc.sheet(q).window, sheet), v = w.v0 + w.h / 2;
  await d.draw(sheet, [[w.u0 + w.w * 0.4, v], [w.u0 + w.w * 0.5, v + w.h * 0.05], [w.u0 + w.w * 0.6, v]]);
  const drawn = await d.app((q) => window.vellum.doc.items(q).map((i) => i.id), sheet);
  assert.strictEqual(drawn.length, 1, 'one line');
  await d.app(() => window.vellum.data.flush());
  await d.page.waitForTimeout(4500);                 // longer than the pause before a send
  assert.ok(!db.db.vl2_items.has(drawn[0]), 'nothing reached the database');
  assert.strictEqual(await word(d), 'On this device');
  assert.ok((await d.app(() => window.vellum.data.status())).waiting >= 1, 'it waits here');
  await shot(d, 'offline_drawn');

  // the page closes and opens again, still offline (a page served from a site would not load offline)
  if (PAGE.startsWith('file:')) {
    await d.page.reload(); await d.ready();
    await until(d, ([q, i]) => { const a = window.vellum; return a.doc.project() && a.doc.project().id === q && !!a.doc.item(i); }, [p, drawn[0]])
      .catch(() => { throw new Error('the line drawn offline was not there after the reload'); });
    await light(d, 'On this device');
    assert.ok(!db.db.vl2_items.has(drawn[0]));
  }

  // back online: it goes by itself, and the light turns
  await d.context.unroute(/\.supabase\.co\//, cut);
  await d.context.setOffline(false);
  await until(d, () => { const s = window.vellum.data.status(); return s.level === 'saved' && !s.waiting; });
  await light(d, 'Saved');
  assert.ok(db.db.vl2_items.has(drawn[0]), 'the line reached the database');
  assert.strictEqual(db.db.vl2_items.get(drawn[0]).sheet_id, sheet);
  await shot(d, 'offline_back');
  // A request made while the browser was offline fails in the network, before the stand-in database: that is expected here.
  d.errors.splice(0, d.errors.length, ...d.errors.filter((e) => !/ERR_INTERNET_DISCONNECTED/.test(e)));
  await d.done();
});
