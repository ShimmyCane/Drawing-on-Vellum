// The save light: what it says for each state of the device and the database. Run: node tests/test_light.js
const test = require('node:test'), assert = require('assert');
const V = require('../js/data/light.js');
const NOW = 1.8e12;
// Signed in, everything down, nothing waiting: the light is green.
const good = (o) => Object.assign({ started: true, deviceOk: true, trouble: '', signedIn: true, refused: [], online: true, pulled: true,
  at: NOW - 5000, now: NOW, waiting: 0, busy: false }, o);
const light = (o) => V.saveLight(good(o));

test('a shared copy is view only, and says nothing of saving', () => {
  assert.deepStrictEqual(light({ shared: true }), { level: 'view', text: 'VIEW ONLY', why: 'A shared copy. Nothing you do here is saved or sent.' });
});
test('all saved: autosave on, with when it was last checked', () => {
  const l = light({ waiting: 2, busy: true });
  assert.strictEqual(l.level, 'saved'); assert.strictEqual(l.text, 'AUTOSAVE ON');
  assert.strictEqual(l.why, `Last checked with the database at ${new Date(NOW - 5000).toLocaleTimeString()}.`);
  assert.deepStrictEqual([l.waiting, l.busy, l.saved], [2, true, NOW - 5000]);
  assert.strictEqual(light({ at: 0 }).why, 'Connecting to the database.');
});
test('the issues, in the order they are told', () => {
  const issue = (o) => { const l = light(o); assert.deepStrictEqual([l.level, l.text], ['issue', 'ISSUES']); return l.why; };
  assert.match(issue({ deviceOk: false }), /private window/);
  assert.strictEqual(light({ deviceOk: false, started: false }).level, 'saved', 'before the device is open it is not yet known');
  assert.strictEqual(issue({ trouble: 'No room.', signedIn: false }), 'No room.');
  assert.strictEqual(issue({ refused: [{ count: 1, why: 'too long' }] }), '1 change is on this device only. The database said: too long');
  assert.strictEqual(issue({ refused: [{ count: 2, why: 'a' }, { count: 1, why: 'b' }] }), '3 changes are on this device only. The database said: a');
});
test('local only: signed out, offline, an error, still coming down, or late', () => {
  const local = (o) => { const l = light(o); assert.deepStrictEqual([l.level, l.text], ['local', 'LOCAL ONLY']); return l.why; };
  assert.strictEqual(local({ signedIn: false, refused: [{ count: 1, why: 'x' }] }), 'Your work is kept on this device. Sign in to save it to the database.');
  assert.match(local({ online: false, error: 'Down.' }), /^You are offline/);
  assert.strictEqual(local({ error: 'The database did not answer.' }), 'The database did not answer. It is tried again every minute.');
  assert.strictEqual(local({ pulled: false }), 'Bringing your projects down.');
  assert.strictEqual(local({ since: NOW - 90001 }), 'The newest changes have not reached the database yet.');
  assert.strictEqual(light({ since: NOW - 90000 }).level, 'saved', 'a minute and a half exactly is not late yet');
  assert.strictEqual(light({ online: undefined }).level, 'saved', 'a browser that does not say is online');
});
