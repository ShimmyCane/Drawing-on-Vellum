// The one list of commands, tools and features. Run: node tests/test_commands.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/state/commands.js');
require('../js/state/usage.js');
function fake() {
  const failed = [], counted = [], choices = [];
  const app = { failed, counted, choices, session: { now: {}, set(f) { Object.assign(this.now, f); } }, usage: { count: (id, how) => counted.push([id, how]) },
    ui: { choices: (c) => choices.push(c.id) }, fail: (e) => failed.push(e.message) };
  return app;
}
V.command({ id: 't.ok', name: 'Ok', help: 'Does it.', run: (app, arg) => { app.ran = arg; } });
V.command({ id: 't.throws', name: 'Throws', help: 'Breaks.', run: () => { throw new Error('broke'); } });
V.command({ id: 't.when', name: 'When', help: 'Asks first.', when: () => { throw new Error('when broke'); }, run: (app) => { app.ran = 'yes'; } });
V.command({ id: 't.choices', name: 'Choices', help: 'Has choices.', options: () => [] });
V.command({ id: 't.later', name: 'Later', help: 'Breaks later.', run: () => Promise.reject(new Error('later')) });
V.tool({ id: 't-pen', name: 'Pen', help: 'Draws.' });
test('a command runs, is counted and gets what it acts on', () => {
  const app = fake();
  assert.strictEqual(V.commands.run(app, 't.ok', 7), true);
  assert.strictEqual(app.ran, 7); assert.deepStrictEqual(app.counted, [['t.ok', undefined]]);
});
test('a command that throws goes to fail, and so does one that fails later', async () => {
  const app = fake();
  assert.strictEqual(V.commands.run(app, 't.throws'), true);
  V.commands.run(app, 't.later'); await new Promise((r) => setTimeout(r, 0));
  assert.deepStrictEqual(app.failed, ['broke', 'later']);
});
test('a when that throws is not run, and says why', () => {
  const app = fake();
  assert.strictEqual(V.commands.run(app, 't.when'), false);
  assert.strictEqual(V.commands.can(app, 't.when'), false);
  assert.strictEqual(app.ran, undefined); assert.deepStrictEqual(app.failed, ['when broke'], 'run says why; can is asked while painting, so it only says no'); assert.deepStrictEqual(app.counted, []);
});
test('tool: picks up a tool and counts it; an unknown tool or command does nothing', () => {
  const app = fake();
  assert.strictEqual(V.commands.run(app, 'tool:t-pen'), true);
  assert.strictEqual(app.session.now.tool, 't-pen'); assert.deepStrictEqual(app.counted, [['tool:t-pen', 'pick']]);
  assert.strictEqual(V.commands.run(app, 'tool:nothing'), false);
  assert.strictEqual(V.commands.run(app, 'no.such'), false); assert.strictEqual(V.commands.can(app, 'no.such'), false);
  assert.strictEqual(V.commands.run(app, undefined), false); assert.strictEqual(V.commands.run(app, null), false);
  assert.deepStrictEqual(app.failed, []); assert.strictEqual(app.counted.length, 1);
});
test('a command with choices alone opens them', () => {
  const app = fake();
  assert.strictEqual(V.commands.run(app, 't.choices'), true); assert.deepStrictEqual(app.choices, ['t.choices']);
});
test('a thing needs an id, one of a kind, a name and help words', () => {
  assert.throws(() => V.command({ name: 'x', help: 'y' }), /id/);
  assert.throws(() => V.command({ id: 't.ok', name: 'x', help: 'y' }), /two/);
  assert.throws(() => V.tool({ id: 't-bare' }), /help/);
  V.feature({ id: 't-feature' }); assert.ok(V.commands.feature('t-feature'));
});
