// Bring your own AI, on the screen: copy the prompt, take changes back pasted, from a #take= link and from a copy,
// and open a copy of a project that is not here. Signed out: nothing is sent anywhere. node tests/smoke_byoai.js
'use strict';
const assert = require('assert');
const { run, PAGE } = require('./page.js');
const sample = require('../tools/byoai_sample.js');
const legs = [-25.25, 25.25].flatMap((x) => [-7.25, 7.25].map((y, i) => ({ op: 'add', id: `leg-${x < 0 ? 'l' : 'r'}${i}`, shape: 'box', color: 'wood',
  center: [x, y, 8.25], size: [3.5, 3.5, 16.5], sheet: 'B' })));
const back = { op: 'add', id: 'back', shape: 'box', color: 'wood', center: [0, 8.25, 26], size: [60, 1.5, 16], sheet: 'A' };
// Presses a button by its name; when it never comes, says what the page showed instead.
async function press(d, name) {
  const b = d.page.getByRole('button', { name, exact: true });
  try { await b.waitFor({ timeout: 10000 }); } catch (e) {
    const seen = await d.page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(-1500));
    throw new Error(`no “${name}” button. The page says: ${seen}\nErrors: ${d.errors.join('\n')}`);
  }
  await b.click();
}
const changes = (project, reply, operations) => JSON.stringify({ vellum: 'vellum changes 1', project, reply, operations });

run('byoai', async ({ open, shot }) => {
  const d = await open({});
  const bytes = Buffer.from(await (await sample.make()).arrayBuffer()).toString('base64');
  const blob = (b64) => new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))]);
  await d.app(async ([b64, make]) => {
    window.copied = [];
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.copied.push(t); } } });
    await window.vellum.run('file.open', new Function('b64', `return (${make})(b64)`)(b64));
  }, [bytes, blob.toString()]);
  await d.page.waitForFunction(() => window.vellum.doc.project().name === 'Garden bench (sample)');   // a command's run is not awaited
  const id = await d.app(() => window.vellum.doc.project().id);
  assert.notStrictEqual(id, sample.P, 'opened as a project of its own');

  // The prompt: the guide, the link as given, the project, and the small drawings in it.
  await d.app(() => window.vellum.run('ai.byoai'));
  await d.page.getByRole('textbox', { name: 'Link to your copy' }).fill('https://www.dropbox.com/scl/fi/abc/Bench.vellum?dl=0');
  await shot(d, 'prompt');
  await press(d, 'Copy the prompt');
  await d.page.waitForFunction(() => window.copied.length === 1);
  const prompt = await d.app(() => window.copied[0]);
  for (const part of ['AI.md', 'https://www.dropbox.com/scl/fi/abc/Bench.vellum?dl=0', id, 'What I would like:', '"sheet":"A"', 'Seat 2x boards']) assert.ok(prompt.includes(part), part);
  await d.page.keyboard.press('Escape');

  // Pasted back: four legs come in as proposals, and the reply shows with them.
  await d.app(() => window.vellum.run('ai.take'));
  await d.page.getByRole('textbox', { name: 'The AI’s changes' }).fill(changes(id, 'Four legs, 3 1/2 in square, from sheet B.', legs));
  await press(d, 'Show the proposals');
  await press(d, 'Bring them in');
  await d.page.waitForFunction(() => window.vellum.doc.all('ops').filter((e) => e.status === 'proposed').length === 4);
  const got = await d.app(() => { const a = window.vellum, open = a.doc.all('ops').filter((e) => e.status === 'proposed');
    return { who: [...new Set(open.map((e) => `${e.author} ${e.via}`))], sheet: a.doc.sheet(open[0].sheet).number, reply: a.doc.sheet(open[0].sheet).reply, parts: a.model().model.parts.length }; });
  assert.deepStrictEqual(got, { who: ['ai byoai'], sheet: 'B', reply: 'Four legs, 3 1/2 in square, from sheet B.', parts: 5 });
  await shot(d, 'proposals');
  await d.app(() => window.vellum.run('ai.accept'));

  // A link that opens it: #take=, after asking. Its file is served here by a stand-in for someone's storage.
  const url = 'https://files.example.com/changes.json';
  await d.context.route(url, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: changes(id, 'A back rest.', [back]) }));
  await d.app(() => window.vellum.data.flush());
  await d.page.goto(`${PAGE}#take=${encodeURIComponent(url)}`);
  await d.page.reload();                          // a change of the # alone does not start the page again
  await d.ready();
  await press(d, 'Open it');
  await press(d, 'Bring them in');
  await d.page.waitForFunction(() => window.vellum.doc.all('ops').some((e) => e.status === 'proposed' && e.op.id === 'back'));

  // A whole copy with the AI's proposals in it: only the new ones come in.
  const taking = d.app(async () => {
    const { VL: V, vellum: a } = window, { project, records } = await a.data.readProject(a.doc.project().id);
    const op = { op: 'add', id: 'arm', shape: 'box', color: 'wood', center: [-28, 0, 24], size: [3.5, 18, 1.5], sheet: 'A' };
    records.ops = records.ops.concat({ id: 'x-arm', project: project.id, seq: 99, status: 'proposed', author: 'ai', sheet: records.sheets[0].id, op, updated: project.updated });
    return V.byoaiScreen.take(a, { blob: await V.vellumFile.write(project, records, new Map()) });
  });
  await press(d, 'Bring them in');
  assert.strictEqual(await taking, true);
  await d.page.waitForFunction(() => window.vellum.doc.all('ops').filter((e) => e.op.id === 'arm').length === 1);
  assert.strictEqual(await d.app(() => window.vellum.doc.all('ops').filter((e) => e.status === 'proposed').length), 2, 'the back rest and the arm');

  // A copy of a project that is not on this device opens as a project of its own, when asked.
  const before = await d.app(() => window.vellum.data.projects().length);
  const opening = d.app(async ([b64, make]) => window.VL.byoaiScreen.take(window.vellum, { blob: new Function('b64', `return (${make})(b64)`)(b64) }), [bytes, blob.toString()]);
  await press(d, 'Open it');
  await opening;
  await d.page.waitForFunction((n) => window.vellum.data.projects().length === n + 1, before);
  await d.done();
});
