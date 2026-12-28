/* Drawing on Vellum: a link to a project. An address ending ?project=<id> opens that project once this device knows its
   projects. "Copy a link" shows the address of the project that is open. Who may see a project is the database's rule
   (owner only): a project that is not on this account is not found. Pure parts: tests/smoke_open_link.js. */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const KEY = 'project';
  // The id in a search string (?project=...), or null if there is none that looks like an id.
  const idIn = (search) => {
    const id = new URLSearchParams(search || '').get(KEY);
    return id && /^[\w.-]{1,80}$/.test(id) ? id : null;
  };
  // The address of a project on the page at href: the same page, with ?project=<id> and nothing else.
  const linkTo = (href, id) => {
    const u = new URL(href);
    u.search = '';
    u.hash = '';
    u.searchParams.set(KEY, id);
    return u.href;
  };
  V.openLink = { idIn, linkTo };

  function start(app) {
    const id = idIn(root.location.search);
    if (!id) return;
    let asked = false;
    app.data.on('ready', async () => {
      if (asked) return;
      asked = true;
      if (app.doc.project() && app.doc.project().id === id) return;
      const p = app.data.projects().find((q) => q.id === id);
      if (!p) {
        app.ui.toast(app.data.signedIn() ? 'That project is not on this account, so it cannot be opened here.' : 'That project is not on this device. Sign in to bring it down.');
        return;
      }
      try {
        await app.data.openProject(id);
        app.ui.toast(`“${p.name}” is open.`);
      } catch (err) {
        app.fail(err);
      }
    });
  }

  V.command({
    id: 'project.link',
    name: 'Copy a link to this project',
    icon: 'link',
    group: 'file',
    phone: true,
    when: (app) => !app.doc.project().shared,
    help: 'Shows an address that opens this project. It works for whoever is signed in to the account the project is on.',
    run: (app) => {
      const p = app.doc.project();
      const value = linkTo(root.location.href, p.id);
      return app.ui.prompt({ text: 'Link to this project', value, hint: 'Copy it. It opens this project when it is signed in to the same account.' });
    },
  });
  V.feature({ id: 'open_link', start });
})(window);
