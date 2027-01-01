/* Drawing on Vellum: the open project, and the one way to change it.

     doc.change('Add a line', (tx) => { tx.put('items', line); tx.patch('sheets', id, { name: 'Porch' }); });

   One change is one step of Undo. Records are never altered in place: a changed record is a new object, so
   `before !== after` says what changed. Saving and painting listen for 'change'. Pure (tests/test_document.js). */
(function (root) {
  'use strict';
  const V = root.VL || (root.VL = {});
  if (typeof module !== 'undefined' && module.exports) { require('../core/records.js'); require('./events.js'); }
  const R = V.records, MOST = 200;

  V.createDocument = function (opts) {
    const now = (opts && opts.now) || (() => new Date().toISOString());
    const events = V.events();
    let project = null, tables = blank(), bySheet = new Map(), past = [], undone = [], count = 0, listCache = null;
    let joinable = false;                           // after an Undo or Redo the next change starts a step of its own
    function blank() { return Object.fromEntries(R.IN_PROJECT.map((t) => [t, new Map()])); }

    // ---------- reading: deleted records are not given ----------
    const raw = (table, id) => tables[table].get(id) || null;
    const get = (table, id) => { const r = raw(table, id); return r && !r.deleted ? r : null; };
    const all = (table) => [...tables[table].values()].filter((r) => !r.deleted);
    const sheets = () => listCache || (listCache = all('sheets'));
    const byZ = (a, b) => (a.z || 0) - (b.z || 0) || (a.id < b.id ? -1 : 1);
    // A sheet's items, lowest first. The same array is given until one of them changes.
    function items(sheetId) {
      const had = bySheet.get(sheetId);
      if (had) return had;
      const lists = new Map([...tables.sheets.keys()].map((id) => [id, []]));
      for (const r of tables.items.values()) if (!r.deleted && !bySheet.has(r.sheet)) { if (!lists.has(r.sheet)) lists.set(r.sheet, []); lists.get(r.sheet).push(r); }
      for (const [id, list] of lists) if (!bySheet.has(id)) bySheet.set(id, list.sort(byZ));
      if (!bySheet.has(sheetId)) bySheet.set(sheetId, []);
      return bySheet.get(sheetId);
    }

    // ---------- changing ----------
    function store(table, record) {
      const before = raw(table, record.id);
      tables[table].set(record.id, record);
      if (table === 'items') { bySheet.delete(record.sheet); if (before) bySheet.delete(before.sheet); }
      if (table === 'sheets') listCache = null;
    }
    // A time later than the record's own, so a change always wins over what it changed.
    function stamp(before) {
      const t = now(), was = before && Date.parse(before.updated);
      return was && was >= Date.parse(t) ? new Date(was + 1).toISOString() : t;
    }
    // Put a record back as it was: `was` null takes it away.
    function putBack(table, id, was) { if (was) store(table, was); else { tables[table].delete(id); bySheet.clear(); listCache = null; } }
    // The change whose run function is running now. A change begun inside it is part of it: no step or event of its own.
    let running = null;
    function begin() {
      const t = { changes: new Map(), marks: [] };   // marks: what each change begun inside had found, to put back if it throws
      const write = (table, id, after) => {
        const key = `${table}:${id}`, had = t.changes.get(key);
        for (const m of t.marks) if (!m.has(key)) m.set(key, { table, id, had, was: raw(table, id) });
        t.changes.set(key, { table, id, before: had ? had.before : raw(table, id), after });
        store(table, after);
      };
      t.tx = {
        get, items, sheets,
        put(table, record) {
          if (!record || !record.id) throw new Error(`a record in ${table} needs an id`);
          write(table, record.id, Object.freeze(Object.assign({}, record, { project: project && project.id, updated: stamp(raw(table, record.id)) })));
          return get(table, record.id);
        },
        patch(table, id, fields) {                   // null takes a field away
          const was = get(table, id);
          if (!was) return null;
          if (fields && 'id' in fields && fields.id !== id) throw new Error(`a record in ${table} keeps its id`);
          const next = Object.assign({}, was, fields, { updated: stamp(was) });
          for (const k of Object.keys(next)) if (next[k] === null || next[k] === undefined) delete next[k];
          write(table, id, Object.freeze(next));
          return next;
        },
        remove(table, id) { const was = get(table, id); if (was) write(table, id, Object.freeze(R.tombstone(table, was, stamp(was)))); },
      };
      return t;
    }
    // Inside another change: its writes are the outer one's. If it throws, only its own writes are put back.
    function within(t, run) {
      const mark = new Map();
      t.marks.push(mark);
      try { return run(t.tx); } catch (err) {
        for (const m of mark.values()) { putBack(m.table, m.id, m.was); if (m.had) t.changes.set(`${m.table}:${m.id}`, m.had); else t.changes.delete(`${m.table}:${m.id}`); }
        throw err;
      } finally { t.marks.splice(t.marks.indexOf(mark), 1); }
    }
    // run gets { put, patch, remove, get, items, sheets }. o: { join: 'key' } adds to the last step when it has the same
    // key (a drag); { undo: false } leaves it out of Undo (a fold, a move of the view). Begun inside another change's run
    // function, it is part of that one (its name and o are not used); begun by a listener after a change, it is its own.
    function change(name, run, o) {
      if (running) return within(running, run);
      const t = running = begin();
      let out;
      try { out = run(t.tx); } catch (err) {         // all or nothing
        for (const c of t.changes.values()) putBack(c.table, c.id, c.before);
        throw err;
      } finally { running = null; }
      if (!t.changes.size) return out;
      const list = [...t.changes.values()];
      if (!o || o.undo !== false) keep(name, list, o && o.join);
      count++;
      events.tell('change', { name, changes: list, source: 'local' });
      return out;
    }
    // One step of Undo, or more of the last one when it is a drag with the same key.
    function keep(name, list, join) {
      const last = past[past.length - 1];
      if (join && joinable && last && last.join === join) {
        const had = new Map(last.changes.map((q) => [`${q.table}:${q.id}`, q]));
        for (const c of list) { const q = had.get(`${c.table}:${c.id}`); if (q) q.after = c.after; else last.changes.push(Object.assign({}, c)); }
      } else past.push({ name, join, changes: list.map((c) => Object.assign({}, c)) });
      if (past.length > MOST) past.shift();
      undone = []; joinable = true;
    }
    // The record as it is now, with the fields that one step changed (from -> want) set to want. Fields changed since by
    // a change left out of Undo (a fold, a turn of the view) stay as they are now.
    function over(is, from, want) {
      if (!is || is.deleted || !from || from.deleted) return Object.assign({}, want);
      const out = Object.assign({}, is);
      for (const k of new Set(Object.keys(from).concat(Object.keys(want)))) {
        if (k === 'updated' || from[k] === want[k]) continue;
        if (want[k] === undefined) delete out[k]; else out[k] = want[k];
      }
      return out;
    }
    // Put one step back, or do it again.
    function step(from, to, back) {
      let s = from.pop();
      while (s && !s.changes.length) s = from.pop();
      if (!s) return null;
      const list = s.changes.map((c) => {
        const is = raw(c.table, c.id), want = back ? c.before : c.after, updated = stamp(is);
        const next = Object.freeze(want && !want.deleted ? Object.assign(over(is, back ? c.after : c.before, want), { updated }) : R.tombstone(c.table, is, updated));
        store(c.table, next);
        return { table: c.table, id: c.id, before: is, after: next };
      });
      to.push(s);
      count++; joinable = false;
      events.tell('change', { name: s.name, changes: list, source: back ? 'undo' : 'redo' });
      return s.name;
    }
    const undo = () => step(past, undone, true), redo = () => step(undone, past, false);

    // ---------- opening, and what arrives from the database ----------
    function open(p, records) {                     // records: { sheets: [...], items: [...], ... }
      if (project) events.tell('leaving', { project });      // what was begun is finished while its project is still here
      project = p; tables = blank(); bySheet = new Map(); listCache = null; past = []; undone = []; joinable = false; count++;
      for (const t of R.IN_PROJECT) for (const r of (records && records[t]) || []) tables[t].set(r.id, Object.freeze(r));
      events.tell('open', { project });
    }
    // Newer records from elsewhere: taken when later than ours. Not a step of Undo, and what they changed leaves the steps
    // already there, so Undo never puts back an old copy over another device's work. Returns what was taken.
    function receive(table, records) {
      const changes = [];
      for (const r of records) {
        const mine = raw(table, r.id);
        if (R.newer(mine, r) === mine || (mine && mine.updated === r.updated)) continue;
        store(table, Object.freeze(r));
        changes.push({ table, id: r.id, before: mine, after: r });
      }
      const theirs = new Set(changes.map((c) => c.id));
      for (const s of past.concat(undone)) s.changes = s.changes.filter((c) => !(c.table === table && theirs.has(c.id)));
      if (changes.length) { count++; events.tell('change', { name: 'From the database', changes, source: 'remote' }); }
      return changes;
    }

    const lastName = (steps) => { const s = steps.filter((q) => q.changes.length).pop(); return s ? s.name : ''; };
    return {
      on: events.on, open, receive, change, undo, redo, get, raw, all, items, sheets,
      sheet: (id) => get('sheets', id), item: (id) => get('items', id),
      shown: () => V.sheets.visible(sheets()),       // what is on the table now
      project: () => project, setProject(p) { project = p; events.tell('project', p); },
      canUndo: () => lastName(past), canRedo: () => lastName(undone),
      version: () => count,                          // goes up with every change: a key for what is worked out from it
    };
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
