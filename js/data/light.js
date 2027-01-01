/* Drawing on Vellum: the save light. From a few facts about the device, the database and the open project, what the
   light says: { level: 'view' | 'saved' | 'local' | 'issue', text, why, waiting, busy, saved }. Pure (tests/test_light.js).

   V.saveLight({ shared, started, deviceOk, trouble, signedIn, refused: [{ count, why }], online, error, pulled, since,
                 at, now, waiting, busy })
     trouble: words about a device or file that would not save, or ''. since: when a change first waited (ms), at: when
     the database was last checked (ms). now: Date.now(). online: false only when the browser says it is offline.   */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const LATE = 90000;                                // a change this long on its way is worth a word

  V.saveLight = function (f) {
    if (f.shared) return { level: 'view', text: 'VIEW ONLY', why: 'A shared copy. Nothing you do here is saved or sent.' };
    const refused = f.refused || [], bad = refused.reduce((n, r) => n + r.count, 0), more = { waiting: f.waiting, busy: f.busy, saved: f.at };
    const say = (level, text, why) => Object.assign({ level, text, why }, more);
    if (f.started && !f.deviceOk) return say('issue', 'ISSUES', 'This browser keeps nothing after you close it (a private window?). Save a copy, or sign in, before you leave.');
    if (f.trouble) return say('issue', 'ISSUES', f.trouble);
    if (!f.signedIn) return say('local', 'LOCAL ONLY', 'Your work is kept on this device. Sign in to save it to the database.');
    if (bad) return say('issue', 'ISSUES', `${bad} ${bad === 1 ? 'change is' : 'changes are'} on this device only. The database said: ${refused[0].why}`);
    if (f.online === false) return say('local', 'LOCAL ONLY', 'You are offline. Your work is kept on this device and is sent when you are back.');
    if (f.error) return say('local', 'LOCAL ONLY', `${f.error} It is tried again every minute.`);
    if (!f.pulled) return say('local', 'LOCAL ONLY', 'Bringing your projects down.');
    if (f.since && f.now - f.since > LATE) return say('local', 'LOCAL ONLY', 'The newest changes have not reached the database yet.');
    return say('saved', 'AUTOSAVE ON', f.at ? `Last checked with the database at ${new Date(f.at).toLocaleTimeString()}.` : 'Connecting to the database.');
  };
  V.saveLight.LATE = LATE;
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
