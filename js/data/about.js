/* Drawing on Vellum: what Projects > About says of a project: how big it is, whether an AI had a hand in it, and who
   changed it last (supabase/005_vl2_edits.sql; the database reads the address itself). Pure (tests/test_about.js).    */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  // Sheets an AI session writes into the database say by: 'ai'. The first ones are known by their ids.
  const DRAWN = /^(trace|massing)-/;

  // What kind of device and browser this is. A browser cannot read the computer's own name.
  function kind(agent, touches) {
    const a = agent || '';
    const device = /iPad/.test(a) || (/Macintosh/.test(a) && touches > 1) ? 'iPad' : /iPhone/.test(a) ? 'iPhone'
      : /Android/.test(a) ? (/Mobile/.test(a) ? 'Android phone' : 'Android tablet') : /Macintosh/.test(a) ? 'Mac'
        : /Windows/.test(a) ? 'Windows computer' : /CrOS/.test(a) ? 'Chromebook' : /Linux/.test(a) ? 'Linux computer' : 'Unknown device';
    const browser = /Edg(e|A|iOS)?\//.test(a) ? 'Edge' : /(Firefox|FxiOS)\//.test(a) ? 'Firefox' : /(Chrome|CriOS)\//.test(a) ? 'Chrome'
      : /Safari\//.test(a) ? 'Safari' : '';
    return browser ? `${device}, ${browser}` : device;
  }
  const bytes = (n) => (n < 1024 * 1024 ? `${Math.max(n ? 1 : 0, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`);
  // records: { sheets, items, ops, words, media, notes }, those not deleted. Files that do not say their size are counted.
  function size(records) {
    const text = new TextEncoder().encode(JSON.stringify(records)).length;
    let files = 0, unknown = 0;
    for (const m of records.media || []) if (m.bytes > 0) files += m.bytes; else unknown++;
    return { text, files, unknown, total: text + files };
  }
  // In words, one line for each thing that is recorded. An AI chat pasted in by hand shows only as its proposals.
  function aiUse(records) {
    const count = (n, one, many) => `${n} ${n === 1 ? one : many}`, out = [];
    const drawn = (records.sheets || []).filter((s) => s.by === 'ai' || DRAWN.test(s.id)).length;
    const parts = (records.ops || []).filter((o) => o.author === 'ai'), kept = parts.filter((o) => o.status === 'accepted').length;
    const sent = (records.sheets || []).filter((s) => s.status === 'sent' || s.reply).length;
    if (drawn) out.push(`${count(drawn, 'sheet', 'sheets')} drawn by AI`);
    if (parts.length) out.push(`${count(parts.length, 'model part', 'model parts')} proposed by AI, ${kept} accepted`);
    if (sent) out.push(`${count(sent, 'sheet', 'sheets')} sent to an AI session`);
    return out;
  }
  // After records reached the database: says which device sent them. A failure is not worth stopping for.
  async function touch(cloud, projects, device, browser) {
    if (!projects.length) return false;
    const sent = { p_projects: projects, p_device: device || '', p_kind: kind(browser.userAgent, browser.maxTouchPoints) };
    try { await cloud.call('vl2_touch', sent); return true; } catch (e) { return false; }
  }
  const last = async (cloud, id) => (await cloud.list(`/rest/v1/vl2_edits?select=*&project_id=eq.${encodeURIComponent(id)}`))[0] || null;

  V.about = { kind, bytes, size, aiUse, touch, last };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
