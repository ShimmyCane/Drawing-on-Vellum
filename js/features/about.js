/* Drawing on Vellum: "About" under Projects: the open project's size, who changed it last and whether an AI had a hand
   in it, and the name this device goes by. See data/about.js.                                                          */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const when = (iso) => new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const thisKind = () => V.about.kind(root.navigator.userAgent, root.navigator.maxTouchPoints);
  const live = (app, table) => app.doc.all(table).filter((r) => !r.deleted);
  const records = (app) => Object.fromEntries(V.records.IN_PROJECT.map((t) => [t, live(app, t)]));

  function row(h, name, ...lines) { return h('div', { class: 'fact', 'data-about': name }, h('b', null, name), lines.map((l) => h('span', null, l))); }
  function lastRow(app, box) {
    const h = app.ui.el, p = app.doc.project(), say = (...lines) => box.replaceChildren(row(h, 'Last edited', ...lines));
    if (p.shared || !app.data.signedIn() || !app.data.exists(p.id)) {
      say(p.updated ? when(p.updated) : 'Not yet', 'Sign in to see from which device and address.');
      return;
    }
    say('Fetching…');
    V.about.last(app.data.cloud, p.id).then((r) => {
      if (!r) { say('Not recorded yet. It is noted with the next change that reaches the database.'); return; }
      say(when(r.at), `From ${r.device ? `“${r.device}” (${r.kind})` : r.kind}`, r.ip ? `IP address ${r.ip}` : 'Address not known');
    }, () => say('Could not be fetched just now.'));
  }
  function inside(app) {
    const h = app.ui.el, all = records(app), s = V.about.size(all), used = V.about.aiUse(all), edit = h('div');
    const parts = [`Drawings ${V.about.bytes(s.text)}, pictures and prints ${V.about.bytes(s.files)}`];
    if (s.unknown) parts.push(`${s.unknown} ${s.unknown === 1 ? 'file does' : 'files do'} not say its size`);
    lastRow(app, edit);
    const name = h('input', { class: 'field', maxlength: 60, value: app.data.prefs.get('deviceName') || '', placeholder: 'For example, Studio iPad',
      'aria-label': 'Name of this device', change: () => { app.data.prefs.set('deviceName', name.value.trim()); app.ui.toast('This device is named for its next changes.'); } });
    return [row(h, 'File size', `About ${V.about.bytes(s.total)}`, ...parts), edit,
      row(h, 'AI used', ...(used.length ? used : ['None recorded'])),
      app.doc.project().shared ? null : h('label', { class: 'fact' }, h('b', null, 'This device'), name, h('span', null, thisKind()))];
  }
  // Used by the Projects panel: { el, refresh }.
  V.aboutPanel = function (app) {
    const el = app.ui.el('div', { class: 'projects about' });
    const key = () => [app.doc.project() && app.doc.project().id, app.data.signedIn(), app.doc.all('sheets').length, app.doc.all('items').length,
      app.doc.all('media').length, app.doc.all('ops').length];
    const refresh = app.ui.live(el, key, () => app.ui.group({ id: 'p.about', name: 'About', now: '', kids: inside(app) }));
    return { el, refresh };
  };
})(typeof window !== 'undefined' ? window : globalThis);
