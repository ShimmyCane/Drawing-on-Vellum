/* Drawing on Vellum: "Bring your own AI", in Build with AI. It copies a prompt for the person's own AI (data/byoai.js), and
   "Take the AI's changes" brings back what that AI made, from pasted words, a file or a link, as proposals. An address
   ending #take=<link> or #open=<link> does the same from a link, after asking. Nothing here sends a drawing anywhere.  */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const LINKS = 'byoai.links';
  const drawings = (app) => {
    const p = { sheets: app.doc.sheets(), items: app.doc.items, words: app.doc.all('words'), model: app.model().model, name: app.doc.project().name };
    return V.package.ready(p).length ? V.package.whole(p) : null;
  };
  const kept = (app) => app.ui.pref(LINKS, {}) || {};
  const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

  // ---------- the prompt ----------
  function byo(app) {
    const h = app.ui.el, p = app.doc.project();
    const link = h('input', { class: 'field', type: 'url', value: kept(app)[p.id] || '', 'aria-label': 'Link to your copy',
      placeholder: 'Share link to your copy (Dropbox, Box, Google Drive, GitHub)' });
    const copy = async () => {
      const given = link.value.trim();
      if (given && !V.byoai.direct(given)) { app.toast('That does not look like a link. It starts with https://'); return; }
      app.ui.keep(LINKS, Object.assign({}, kept(app), { [p.id]: given }));
      const text = V.byoai.prompt({ name: p.name, id: p.id, link: given, drawings: drawings(app) });
      await app.ui.copy(text, 'Copied. Paste it into your own AI, add what you would like, and send it.');
    };
    app.ui.dialog({ title: 'Bring your own AI', make: (el) => el.append(
      h('p', { class: 'soft' }, 'Your AI reads your drawings and proposes parts. This page sends nothing anywhere: '
        + 'you keep a copy of the project where your AI can reach it.'),
      h('h4', null, '1. Keep a copy where your AI can reach it'),
      h('button', { class: 'btn', 'data-command': 'file.save', click: () => app.run('file.save') }, app.ui.icon('download'), 'Save a copy'),
      h('p', { class: 'soft' }, 'Put the file in Dropbox, Box, Google Drive or GitHub, and paste its share link here. '
        + 'Anyone with that link can open the file. Leave it empty to attach the file to your AI yourself.'),
      link,
      h('h4', null, '2. Give your AI the prompt'),
      h('button', { class: 'btn main', 'data-command': 'ai.byoai.copy', click: () => copy().catch(app.fail) }, app.ui.icon('copy'), 'Copy the prompt'),
      h('p', { class: 'soft' }, 'When it answers, press “Take the AI’s changes” and give it the answer, the file or the link.')) });
  }

  // ---------- taking changes back ----------
  async function fetched(link) {
    const url = V.byoai.direct(link);
    if (!url) throw new Error('That does not look like a link. It starts with https://');
    const res = await root.fetch(url).catch(() => null);
    if (!res || !res.ok) throw new Error(`${V.byoai.hostOf(url)} did not give the file${res ? ` (${res.status})` : ''}. Download it, then choose it here.`);
    return res.blob();
  }
  const isCopy = async (blob) => (await blob.slice(0, 24).text()).startsWith('Drawing on Vellum copy');
  // Opens the project the changes are for. Gives true when it is open, false when the person said no, null when it is not here.
  async function onto(app, id) {
    if (!id || id === app.doc.project().id) return true;
    const p = app.data.projects().find((q) => q.id === id);
    if (!p) return null;
    if (!(await app.ui.ask({ text: `These changes are for “${p.name}”. Open it?`, yes: 'Open it' }))) return false;
    await app.data.openProject(id);
    return true;
  }
  // From a blob: { project, text } for the changes to read, or null when a copy of another project was opened instead.
  async function read(app, blob) {
    if (!(await isCopy(blob))) return { text: await blob.text() };
    const got = await V.vellumFile.read(blob);
    if (!app.data.projects().some((q) => q.id === got.project.id)) {
      const text = `This file holds “${got.project.name}”, which is not on this device. Open it as a project of its own?`;
      if (await app.ui.ask({ text, yes: 'Open it' })) await app.run('file.open', blob);
      return null;
    }
    if ((await onto(app, got.project.id)) !== true) return null;
    return { text: JSON.stringify({ operations: V.byoai.fromCopy(app.doc.all('ops'), got.records.ops) }) };
  }
  function bring(app, r) {
    const sheets = app.doc.sheets().filter((s) => !s.archived), batch = V.uid('b'), named = new Set();
    let seq = app.doc.all('ops').reduce((m, e) => Math.max(m, e.seq), 0);
    const from = (op) => sheets.find((s) => op.sheet && s.number === op.sheet) || app.sheet() || sheets[0];
    const reply = [r.reply, r.refused.length ? `Could not build ${r.refused.join('; ')}.` : ''].filter(Boolean).join(' ');
    app.doc.change('Proposals from your AI', (tx) => {
      for (const op of r.ops) {
        const s = from(op) || {};
        if (s.id) named.add(s.id);
        tx.put('ops', { id: V.uid('e'), seq: ++seq, status: 'proposed', batch, author: 'ai', via: 'byoai', sheet: s.id, op });
      }
      if (reply) for (const id of named) tx.patch('sheets', id, { reply });
    });
  }
  // source: { text } | { blob } | { link }. Asks before anything comes in.
  async function take(app, source) {
    const blob = source.link ? await fetched(source.link) : source.blob;
    const got = blob ? await read(app, blob) : { text: source.text };
    if (!got) return false;
    let r = V.byoai.changes(app.model().model, got.text);
    const there = await onto(app, r.project);
    if (there === null) throw new Error('These changes are for a project that is not on this device. Open its copy first.');
    if (!there) return false;
    if (r.project) r = V.byoai.changes(app.model().model, got.text);
    if (!r.ops.length) { app.toast(r.refused.length ? `Nothing could be built: ${r.refused[0]}` : 'There were no changes in it.'); return false; }
    const from = source.link ? ` from ${V.byoai.hostOf(V.byoai.direct(source.link))}` : '';
    const text = `Bring in ${plural(r.ops.length, 'proposal')}${from}${r.refused.length ? ` (${r.refused.length} could not be built)` : ''}? `
      + 'Nothing joins the model until you accept it.';
    if (!(await app.ui.ask({ text, yes: 'Bring them in' }))) return false;
    bring(app, r);
    app.session.set({ panel: 'ai' });
    app.toast(`${plural(r.ops.length, 'proposal')} from your AI. Accept or turn down each one.`);
    return true;
  }
  function takeDialog(app) {
    const h = app.ui.el, box = h('textarea', { class: 'field', rows: 5, 'aria-label': 'The AI’s changes', placeholder: 'Paste the changes here' });
    const link = h('input', { class: 'field', type: 'url', 'aria-label': 'Link to the changes', placeholder: 'or a link to the changes file or .vellum copy' });
    const d = app.ui.dialog({ title: 'Take the AI’s changes', make: (el, close) => {
      const go = (source) => take(app, source).then((done) => done && close(), app.fail);
      el.append(box, link,
        h('button', { class: 'btn main', 'data-command': 'ai.take.go', click: () => go(link.value.trim() ? { link: link.value } : { text: box.value }) }, 'Show the proposals'),
        h('button', { class: 'btn', click: async () => { const f = (await app.ui.pickFile({ accept: '.json,.txt,.vellum' }))[0]; if (f) go({ blob: f }); } },
          app.ui.icon('upload'), 'Choose a file'));
    } });
    return d;
  }

  // ---------- an address with #take= or #open= ----------
  const linkIn = (hash) => { const m = /^#(take|open)=(.+)$/.exec(hash || ''); if (!m) return null; try { return decodeURIComponent(m[2]); } catch (e) { return m[2]; } };
  function start(app) {
    const link = linkIn(root.location.hash);
    if (!link || !V.byoai.direct(link)) return;
    let asked = false;
    app.data.on('ready', async () => {
      if (asked) return;
      asked = true;
      const host = V.byoai.hostOf(V.byoai.direct(link));
      if (!(await app.ui.ask({ text: `Open the file your AI left at ${host}? Its parts come in as proposals.`, yes: 'Open it' }))) return;
      try { await take(app, { link }); } catch (err) { app.fail(err); }
    });
  }

  const has = (app) => !app.doc.project().shared;
  V.command({ id: 'ai.byoai', name: 'Bring your own AI', icon: 'ai', group: 'ai', when: has, run: byo,
    help: 'Copies a prompt for your own AI (Claude, ChatGPT or another): where your copy is, and how to read it and send back changes.' });
  V.command({ id: 'ai.take', name: 'Take the AI’s changes', icon: 'paste', group: 'ai', when: has, run: takeDialog,
    help: 'Brings in what your own AI made, from its answer, a file or a link. Its parts show as proposals until you accept them.' });
  V.byoaiScreen = { linkIn, take };
  V.feature({ id: 'byoai', start });
})(typeof window !== 'undefined' ? window : globalThis);
