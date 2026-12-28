/* Drawing on Vellum: "Share project" under Projects: warn, make a link, see how often each was opened, revoke it. And the
   other end: an address ending #share=<token> shows that copy, to look at. See data/share.js.                          */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const AGREE = 'I understand this link is not secure. Anyone who has it can see the whole project without signing in, '
    + 'and can keep a copy. Revoking stops new visits only.';
  const day = (iso) => new Date(iso).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
  const opened = (r) => (r.opens ? `opened ${r.opens} ${r.opens === 1 ? 'time' : 'times'}, last ${day(r.last_opened_at)}` : 'not opened yet');
  const newer = (r) => r.created_at && Date.parse(r.acknowledged_at) - Date.parse(r.created_at) > 60000;
  const about = (r) => [`Made ${day(r.created_at || r.acknowledged_at)}`, newer(r) && `copy updated ${day(r.acknowledged_at)}`,
     opened(r), r.revoked_at && `revoked ${day(r.revoked_at)}`].filter(Boolean).join(' · ');
  const show = (app, token) => app.ui.prompt({ text: 'Share link', value: V.share.linkTo(root.location.href, token), hint: 'Copy it and send it. Anyone who has it can look.' });

  // Runs a copy; when files are not on this device, asks first. Gives the row, or null if the owner said no.
  async function whole(app, run) {
    let out = await run(false);
    if (!out.row) {
      const text = `${out.missing} ${out.missing === 1 ? 'file is' : 'files are'} not on this device, so the link would be without ${out.missing === 1 ? 'it' : 'them'}.`;
      if (!(await app.ui.ask({ text, yes: 'Share without them' }))) return null;
      out = await run(true);
    }
    return out.row;
  }
  async function create(app, label) {
    app.ui.toast('Making the copy and the link…');
    const row = await whole(app, (anyway) => V.share.make(app, { label, anyway }));
    if (row) await show(app, row.token);
    return !!row;
  }
  async function update(app, row) {
    const text = `Update ${row.label ? `the link for “${row.label}”` : 'this link'}? Anyone who has it will see the project as it is now. ` +
      'It stays open to them without signing in.';
    if (!(await app.ui.ask({ text, yes: 'Update' }))) return false;
    app.ui.toast('Updating the copy…');
    const done = await whole(app, (anyway) => V.share.update(app, row, { anyway }));
    if (done) app.ui.toast('The link now shows the project as it is. The address is the same.');
    return !!done;
  }
  async function revoke(app, row) {
    const text = `Revoke ${row.label ? `the link for “${row.label}”` : 'this link'}? It stops working for everyone. What was already opened cannot be taken back.`;
    if (!(await app.ui.ask({ text, yes: 'Revoke', danger: true }))) return false;
    await V.share.revoke(app, row);
    app.ui.toast('The link is revoked.');
    return true;
  }

  // ---------- the sub panel ----------
  function form(app, made) {
    const h = app.ui.el, who = h('input', { class: 'field', maxlength: 80, placeholder: 'Who is it for? (only you see this)', 'aria-label': 'Who is the link for' });
    const agree = h('input', { type: 'checkbox' });
    const go = h('button', { class: 'btn main', disabled: true, click: () => {
      go.disabled = true;
      create(app, who.value).then((done) => { if (done) made(); else go.disabled = !agree.checked; }, (err) => { go.disabled = !agree.checked; app.fail(err); });
    } }, app.ui.icon('link'), 'Make a share link');
    agree.addEventListener('change', () => { go.disabled = !agree.checked; });
    return [h('p', { class: 'soft' }, 'A copy of this project as it is now. Later changes show only when you press Update. Recordings, spoken words and notes are left out.'),
      who, h('label', { class: 'agree' }, agree, h('span', null, AGREE)), go];
  }
  function links(app, box) {
    const h = app.ui.el, id = app.doc.project().id;
    const again = () => links(app, box);
    V.share.list(app, id).then((rows) => {
      box.replaceChildren(...rows.map((r) => h('div', { class: 'link', 'data-share': r.id },
        h('span', null, r.label || 'Link', h('small', null, about(r))),
        !r.revoked_at && h('button', { class: 'btn', click: () => show(app, r.token) }, 'Copy'),
        !r.revoked_at && h('button', { class: 'btn', click: () => update(app, r).then((done) => done && again()).catch(app.fail) }, 'Update'),
        !r.revoked_at && h('button', { class: 'btn', click: () => revoke(app, r).then((done) => done && again()).catch(app.fail) }, 'Revoke'))));
      if (!rows.length) box.replaceChildren(h('p', { class: 'soft' }, 'No links yet.'));
    }, () => box.replaceChildren(h('p', { class: 'soft' }, 'The links could not be fetched just now.'), h('button', { class: 'btn', click: again }, 'Try again')));
  }
  // What the sub panel holds, for the open project.
  function inside(app) {
    const h = app.ui.el, p = app.doc.project(), same = V.commands.get('project.link');
    if (p.shared) return [h('p', { class: 'soft' }, 'This is a shared copy, to look at.')];
    const copyLink = h('button', { class: 'btn', 'data-command': same.id, click: () => app.run(same.id) }, app.ui.icon(same.icon), same.name);
    if (!app.data.signedIn()) {
      return [h('p', { class: 'soft' }, 'Sign in to share a link. The copy is kept in your database.'),
        h('button', { class: 'btn main', click: () => app.run('app.signin') }, 'Sign in'), copyLink];
    }
    if (!app.data.exists(p.id)) return [h('p', { class: 'soft' }, 'This is an example. Draw on it, or start a project, then share it.')];
    const box = h('div', { class: 'links', 'aria-live': 'polite' }, h('p', { class: 'soft' }, 'Fetching the links…'));
    links(app, box);
    return [...form(app, () => links(app, box)), h('h4', null, 'Links to this project'), box, copyLink];
  }
  // Used by the Projects panel: { el, refresh }.
  V.sharePanel = function (app) {
    const el = app.ui.el('div', { class: 'projects share' });
    const refresh = app.ui.live(el, () => [app.doc.project() && app.doc.project().id, app.data.signedIn(), app.data.exists(app.doc.project().id)],
      () => app.ui.group({ id: 'p.share', name: 'Share project', now: '', kids: inside(app) }));
    return { el, refresh };
  };

  V.command({ id: 'project.share', name: 'Share project', icon: 'link', group: 'file', phone: true,
    help: 'Makes a link that shows a copy of this project to someone who does not sign in. You can see how often it was opened, and revoke it.',
    run: (app) => {
      app.ui.keep('groups', Object.assign({}, app.ui.pref('groups', {}), { 'p.share': true }));
      app.ui.open(null);
      app.ui.open('projects');
    } });

  // ---------- the visitor ----------
  function start(app) {
    const token = V.share.tokenIn(root.location.hash);
    if (!token) return;
    let asked = false;
    app.data.on('ready', async () => {
      if (asked) return;
      asked = true;
      app.ui.toast('Opening the shared project…');
      try {
        const p = await V.share.open(app, token);
        app.ui.toast(`“${p.name}” is a shared copy. Look around: nothing you do here is saved.`);
      } catch (err) {
        app.fail(err);
      }
    });
  }
  V.feature({ id: 'share', start });
})(typeof window !== 'undefined' ? window : globalThis);
