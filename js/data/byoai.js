/* Drawing on Vellum: bring your own AI. The page stays a viewer: it never sends a drawing anywhere. It gives a prompt that
   points the person's own AI at AI.md (how to read a .vellum file and hand back changes) and at their own copy of the
   project, kept where they choose (Dropbox, Box, Google Drive, GitHub), and it takes back a changes file, whose parts come
   in as proposals to accept or turn down. Pure: tests/test_byoai.js. The screen is features/byoai.js.                  */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) require('../core/package.js');
  const REPO = 'https://github.com/ShimmyCane/Drawing-on-Vellum';
  const GUIDE = 'https://raw.githubusercontent.com/ShimmyCane/Drawing-on-Vellum/main/AI.md';
  const KIND = 'vellum changes 1', INLINE = 60000;

  // A link as the person copies it, turned into the address of the file itself where the service allows that.
  function direct(link) {
    let u;
    try { u = new URL(String(link || '').trim()); } catch (e) { return null; }
    if (!/^https?:$/.test(u.protocol)) return null;
    if (/(^|\.)dropbox\.com$/.test(u.hostname) && !/dropboxusercontent/.test(u.hostname)) {
      u.hostname = 'dl.dropboxusercontent.com';
      u.searchParams.delete('dl'); u.searchParams.delete('raw');
      return u.href;
    }
    if (u.hostname === 'github.com') {
      const m = /^\/([^/]+)\/([^/]+)\/blob\/(.+)$/.exec(u.pathname);
      if (m) return `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${m[3]}`;
    }
    const drive = u.hostname === 'drive.google.com' && /\/file\/d\/([\w-]+)/.exec(u.pathname);
    if (drive) return `https://drive.google.com/uc?export=download&id=${drive[1]}`;
    if (/(^|\.)box\.com$/.test(u.hostname) && /^\/s\/\w+/.test(u.pathname)) {
      return `https://${u.hostname}/shared/static/${u.pathname.split('/')[2]}`;
    }
    return u.href;
  }
  const hostOf = (link) => { try { return new URL(link).hostname; } catch (e) { return ''; } };

  // The words the button copies. o: { name, id, link (their copy, or ''), drawings (V.package.whole, or null) }.
  function prompt(o) {
    const words = o.drawings ? JSON.stringify(o.drawings) : '';
    const fits = words && words.length <= INLINE;
    return [
      `Please help me with my Drawing on Vellum project “${o.name || 'Project'}” (project id ${o.id}).`,
      '',
      `1. Read the instructions for AIs first: ${GUIDE}`,
      `   The app and its tools are at ${REPO} (public). The page there only shows drawings; you do the modelling.`,
      o.link ? `2. My copy of the project (a .vellum file): ${o.link}`
        : '2. I will attach my copy of the project (a .vellum file), or use the drawings below.',
      '   It is private to me: do not share it, and do not put it, or anything in it, into a public place or a commit.',
      fits ? '3. My drawings in words and the model so far, as JSON, are at the end of this message.'
        : '3. The drawings are in the file; read them with the tool that AI.md names.',
      '4. Send back your changes as the changes file that AI.md describes. Nothing changes in my model until I accept',
      '   each part, so build what the sheets show and ask about what they do not.',
      '',
      'What I would like:',
      '',
      fits ? `\n${words}` : '',
    ].join('\n').trimEnd() + '\n';
  }

  // A changes file: { vellum: "vellum changes 1", project, reply, operations }, or a plain reply { reply, operations }, in a
  // code block or not. Checked against the model as it is, with its proposals: { project, reply, ops, refused }.
  function changes(model, text) {
    const block = /```(?:json)?\s*([\s\S]*?)```/i.exec(String(text));
    let data;
    try { data = JSON.parse((block ? block[1] : String(text)).trim()); } catch (e) { throw new Error('That is not a changes file. It should be JSON.'); }
    const r = V.package.readReply(model, JSON.stringify(data));
    return Object.assign(r, { project: data && !Array.isArray(data) && typeof data.project === 'string' ? data.project : null });
  }
  // The AI's own proposals in a .vellum copy of this project, as a reply: entries that are not here yet, oldest first,
  // and the words the first of them carries (tools/vellum_ai.js propose puts them there).
  function fromCopy(here, theirs) {
    const have = new Set(here.map((e) => e.id));
    const fresh = theirs.filter((e) => !e.deleted && !have.has(e.id) && e.status === 'proposed' && e.op && typeof e.op === 'object').sort((a, b) => a.seq - b.seq);
    return { reply: String((fresh.find((e) => e.reply) || {}).reply || ''), operations: fresh.map((e) => e.op) };
  }
  // What the tools write: a changes file for this project.
  const file = (project, reply, ops) => ({ vellum: KIND, project, reply: reply || '', operations: ops });

  V.byoai = { REPO, GUIDE, KIND, INLINE, direct, hostOf, prompt, changes, fromCopy, file };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
