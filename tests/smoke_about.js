// Projects > About: size, AI, and who changed it last. node tests/smoke_about.js
const { run, fakeDatabase } = require('./page.js'), assert = require('assert');
run('about', async ({ open, shot }) => {
  const database = fakeDatabase();
  const d = await open({ signedIn: true, database });
  await d.app(async () => { const a = window.vellum; a.data.prefs.set('deviceName', 'Desk'); await a.data.newProject('Porch'); await a.data.syncNow(); });
  const id = await d.app(() => window.vellum.doc.project().id);
  assert.strictEqual(database.db.vl2_edits.get(id).device, 'Desk');
  await d.app(() => { const a = window.vellum; a.ui.keep('groups', { 'p.about': true }); a.ui.open('projects'); });
  await d.page.getByText(/“Desk”/).waitFor();
  await d.page.getByText('IP address 203.0.113.5').waitFor();
  await d.page.getByText(/^About \d+ KB/).waitFor();
  await d.page.getByText('None recorded').waitFor();
  await shot(d, 'panel');
  await d.done();
});
