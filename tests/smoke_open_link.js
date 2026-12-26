// A link to a project: the address opens it on this device, and a project that is not here is said so. node tests/smoke_open_link.js
const { run } = require('./page.js'), assert = require('assert');
run('open_link', async ({ open }) => {
  const d = await open({});
  const id = await d.app(async () => (await window.vellum.data.newProject('Link test')).id);
  // The ids a link may carry: a plain id only.
  assert.strictEqual(await d.app(() => window.VL.openLink.idIn('?project=p-abc1')), 'p-abc1');
  assert.strictEqual(await d.app(() => window.VL.openLink.idIn('?project=../x')), null);
  assert.strictEqual(await d.app(() => window.VL.openLink.idIn('?welcome')), null);
  // The address of the open project is the page with that one id.
  const link = await d.app((i) => window.VL.openLink.linkTo(location.href, i), id);
  assert.strictEqual(new URL(link).search, `?project=${id}`);
  // The same device: the address opens the project.
  await d.page.goto(link);
  await d.ready();
  assert.strictEqual(await d.app(() => window.vellum.doc.project().id), id);
  // Another device, with nothing signed in: the project is not here, and that is said.
  const other = await open({ url: link });
  await other.page.waitForFunction(() => /not on this device/.test(document.body.textContent), null, { timeout: 15000 });
  assert.notStrictEqual(await other.app(() => window.vellum.doc.project().id), id);
  await other.done();
  await d.done();
});
