/* Drawing on Vellum: share links. A link holds a copy of the project as it was when the link was made: one .vellum file in
   the private bucket, and one row in vl2_shares (supabase/004_vl2_shares.sql). Voice recordings, spoken words and notes are
   left out. A visitor sends the link's token to the function vl2-share and gets the file for a minute; they open it to
   look, and nothing is kept or sent. Revoking marks the row and removes the file. Tested by tests/smoke_share.js.      */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  const MOST = 25 * 1024 * 1024, TOKEN = /[#&]share=([\w-]{40,80})(&|$)/;
  const random = () => btoa(String.fromCharCode(...root.crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

  const tokenIn = (hash) => { const m = TOKEN.exec(hash || ''); return m ? m[1] : null; };
  // The address of the page, with the token after the #, which a browser never sends to the page's host.
  const linkTo = (href, token) => { const u = new URL(href); u.search = ''; u.hash = `share=${token}`; return u.href; };
  // What a visitor may see: the drawings, the model and their pictures. Not what was said or noted.
  const forVisitors = (records) => Object.assign({}, records, { words: [], notes: [], media: records.media.filter((m) => m.kind !== 'recording') });

  // Makes the copy and the row. Gives { row, missing }: with files missing and no `anyway`, nothing is made.
  async function make(app, { label, anyway }) {
    const { data } = app, got = await data.readProject(app.doc.project().id), records = forVisitors(got.records), files = new Map();
    let missing = 0;
    for (const m of records.media) {
      const blob = await data.media.get(m.id).catch(() => null);
      if (blob) files.set(m.id, blob); else missing++;
    }
    if (missing && !anyway) return { missing };
    const project = Object.assign({}, got.project);
    delete project.example; delete project.archived;
    const file = await V.vellumFile.write(project, records, files);
    if (file.size > MOST) throw new Error(`This project is ${Math.ceil(file.size / 1048576)} MB. A link holds 25 MB at most. Use “Save a copy” and send the file.`);
    const id = V.uid('h'), now = new Date().toISOString();
    const row = { id, token: random(), project_id: project.id, name: project.name || 'Project', label: String(label || '').trim().slice(0, 80),
      path: `shares/${id}-${random().slice(0, 12)}.vellum`, bytes: file.size, acknowledged_at: now };
    await data.cloud.upload(row.path, file);
    await data.cloud.upsert('vl2_shares', [row]);
    return { row, missing };
  }
  const list = (app, projectId) => app.data.cloud.list(`/rest/v1/vl2_shares?select=*&project_id=eq.${encodeURIComponent(projectId)}&order=created_at.desc,id`);
  // The row first: from then on the link gives nothing. Then the file goes.
  async function revoke(app, row) {
    await app.data.cloud.patch('vl2_shares', row.id, { revoked_at: new Date().toISOString() });
    await app.data.cloud.removeFile(row.path);
  }
  const revokeAll = async (app, projectId) => { for (const row of await list(app, projectId)) if (!row.revoked_at) await revoke(app, row); };
  // Fetches what a link holds and shows it. Nothing is stored on this device.
  async function open(app, token) {
    const blob = await app.data.cloud.shared(token), got = await V.vellumFile.read(blob);
    const { project, records, ids } = V.vellumFile.renew(got.project, got.records, { id: V.uid('p'), updated: new Date().toISOString() });
    const files = new Map([...got.files].map(([id, file]) => [ids.get(id) || id, file]));
    await app.data.view(project, records, files);
    return project;
  }
  V.share = { tokenIn, linkTo, forVisitors, make, list, revoke, revokeAll, open };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
