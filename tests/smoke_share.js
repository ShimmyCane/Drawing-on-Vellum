// Share a project by link: agree, make, open without signing in (nothing kept), count, revoke. node tests/smoke_share.js
const { run, fakeDatabase, PAGE } = require('./page.js'), assert = require('assert');
run('share', async ({ open, shot }) => {
  const database = fakeDatabase();
  const d = await open({ signedIn: true, database });
  await d.app(async () => { const a = window.vellum; await a.data.newProject('Porch'); a.run('project.share'); });
  const make = d.page.getByRole('button', { name: 'Make a share link' });
  await make.waitFor();
  assert.strictEqual(await make.isDisabled(), true, 'no link before the warning is agreed to');
  await d.page.getByLabel('Who is the link for').fill('Builder');
  await d.page.getByLabel(/not secure/).check();
  await shot(d, 'panel');
  await make.click();
  const link = await d.page.locator('.dialog input').inputValue();
  assert.ok(/#share=[\w-]{40,}$/.test(link), link);
  await d.page.keyboard.press('Escape');
  const row = [...database.db.vl2_shares.values()][0];
  assert.strictEqual(row.label, 'Builder');
  assert.ok(row.acknowledged_at && database.files.has(row.path));

  await d.page.getByText(/not opened yet/).waitFor();   // the owner's list has caught up

  // A visitor: not signed in. The project opens to look at, and nothing of it stays.
  const before = database.asked.length;
  const v = await open({ database, url: PAGE + link.slice(link.indexOf('#')) });
  await v.page.waitForFunction(() => window.vellum.doc.project().shared, null, { timeout: 15000 });
  assert.strictEqual(await v.app(() => window.vellum.doc.project().name), 'Porch');
  await v.app(async () => { const a = window.vellum; a.doc.change('x', (tx) => tx.patch('sheets', a.doc.sheets()[0].id, { name: 'Scribble' })); await a.data.flush(); });
  assert.deepStrictEqual(await v.app(() => window.vellum.data.projects()), [], 'nothing is kept on the visitor device');
  assert.ok(await v.page.getByText('View only', { exact: true }).isVisible());
  assert.deepStrictEqual(database.asked.slice(before).filter((q) => !/functions|storage/.test(q)), [], 'a visitor reads no table and writes nothing');
  await shot(v, 'visitor');
  await v.done();

  // The owner sees the visit, changes the project and updates the link: same address, new copy.
  await d.page.reload();
  await d.ready();
  await d.app(() => window.vellum.run('project.share'));
  await d.page.getByText(/opened 1 time/).waitFor();
  const old = row.path;
  await d.app(async () => { const a = window.vellum, id = a.doc.project().id; await a.data.rename(id, 'Porch two'); });
  await d.page.getByRole('button', { name: 'Update' }).click();
  await d.page.getByRole('alertdialog').getByRole('button', { name: 'Update' }).click();
  await d.page.getByText(/The link now shows/).waitFor();
  assert.ok(row.path !== old && database.files.has(row.path) && !database.files.has(old), 'the new copy replaces the old one');
  const u = await open({ database, url: PAGE + link.slice(link.indexOf('#')) });
  await u.page.waitForFunction(() => window.vellum.doc.project().name === 'Porch two', null, { timeout: 15000 });
  await u.done();
  await d.app(() => window.vellum.run('project.share'));
  await d.page.getByRole('button', { name: 'Revoke' }).click();
  await d.page.getByRole('alertdialog').getByRole('button', { name: 'Revoke' }).click();
  await d.page.getByText(/· revoked/).waitFor();
  assert.ok(!database.files.has(row.path), 'the copy is removed');
  await shot(d, 'revoked');

  // The old link says so and shows nothing of the project.
  const late = await open({ database, url: PAGE + link.slice(link.indexOf('#')) });
  await late.page.getByText(/not working/).first().waitFor();
  assert.notStrictEqual(await late.app(() => window.vellum.doc.project().name), 'Porch');
  late.errors.length = 0;                             // the refusal is reported, as it should be
  await late.done();

  // Deleting the project revokes what is still live.
  await d.app(async () => { const a = window.vellum; await window.VL.share.make(a, { label: 'Second' }); a.run('project.delete'); });
  await d.page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await d.page.getByText(/is deleted/).waitFor();
  assert.ok([...database.db.vl2_shares.values()].every((r) => r.revoked_at), 'no link outlives its project');
  await d.done();
});
