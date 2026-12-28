// Makes a project file from PDFs: one print sheet for each page, ready for Projects → Open a copy.
// Usage: node tools/make_project.js <folder of PDFs, or one PDF> <sheets.csv> <out.vellum> [project name]
//   sheets.csv  one line for each page, in order: number,name   (A101,Floor plan). The name may be left out.
//               Files are taken in the order of their names (2 before 10), and the pages of each as they come.
// Pages are read by the app itself in a headless Chromium (NODE_PATH=$(npm root -g) finds Playwright); nothing is sent
// anywhere. Keep real PDFs, lists and .vellum files out of this public repo.
'use strict';
const fs = require('fs');
const path = require('path');
require('../js/core/build.js');
require('../js/core/numbers.js');
require('../js/board/pages.js');
const V = require('../js/data/vellumfile.js');

const ACROSS = 4;

// The list as [{ number, name }]. A heading line "number,name", empty lines and lines starting with # are passed over.
function readList(text) {
  const out = [],
    seen = new Set();
  text.split(/\r?\n/).forEach((line, i) => {
    const l = line.replace(/^\uFEFF/, '').trim();
    if (!l || l.startsWith('#') || /^number\s*([,\t]|$)/i.test(l)) return;
    const [, first, rest = ''] = /^([^,\t]*)(?:[,\t](.*))?$/.exec(l);
    const number = V.numbers.clean(first),
      name = rest
        .trim()
        .replace(/^"(.*)"$/, '$1')
        .replace(/""/g, '"')
        .replace(/\s+/g, ' ')
        .slice(0, 80);
    if (!number) throw new Error(`Line ${i + 1} of the list: “${first.trim()}” is not a sheet number (A, A101, A1.2).`);
    if (seen.has(number)) throw new Error(`Line ${i + 1} of the list: ${number} is there twice.`);
    seen.add(number);
    out.push({ number, name });
  });
  return out;
}

// leaves: [{ number, name, w, h (inches of paper), files: [[suffix, Blob], ...] }] as { project, records, files }.
function build(projectName, leaves) {
  const updated = new Date().toISOString(),
    project = { id: V.uid('p'), name: String(projectName).replace(/\s+/g, ' ').trim().slice(0, 80) || 'Project', updated },
    records = Object.fromEntries(V.records.IN_PROJECT.map((t) => [t, []])),
    files = new Map(),
    own = { project: project.id, updated };
  leaves.forEach((leaf, i) => {
    const id = V.uid('s'),
      page = { id: V.uid('p'), w: leaf.w, h: leaf.h },
      frame = V.pages.frameFor(page),
      spot = V.sheets.freeSpot(records.sheets, Object.assign({ x: 0, y: 0, across: ACROSS }, frame)),
      set = { name: leaf.name || leaf.number, at: 0, pages: [page] },
      window = V.pages.windowOf(page, frame.w / frame.h);
    records.sheets.push(V.sheets.make(Object.assign({ id, kind: 'prints', number: leaf.number, name: leaf.name, z: i + 1, set, window }, frame, spot, own)));
    for (const [end, blob] of leaf.files) {
      const media = page.id + end;
      records.media.push(Object.assign({ id: media, sheet: id, kind: 'page', mime: blob.type, bytes: blob.size, path: `2/${project.id}/${media}` }, own));
      files.set(media, blob);
    }
  });
  return { project, records, files };
}

function pdfsAt(from) {
  if (!fs.statSync(from).isDirectory()) return [from];
  const order = new Intl.Collator('en', { numeric: true }).compare;
  const found = fs
    .readdirSync(from)
    .filter((f) => /\.pdf$/i.test(f))
    .sort(order);
  if (!found.length) throw new Error(`There is no PDF in ${from}.`);
  return found.map((f) => path.join(from, f));
}

// In the page: opens the PDF now in the input, and gives how many pages it has.
const openPdf = async () => {
  const file = document.querySelector('#make-in').files[0];
  window.made = await window.VL.pdf.open(file, (err) => console.error(String(err)));
  return window.made.count;
};
// In the page: page n as the app keeps it, with each picture as base64.
const takePage = async (n) => {
  const got = await window.made.page(n);
  const text = (blob) =>
    new Promise((ok, no) => {
      const r = new FileReader();
      r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1));
      r.onerror = () => no(r.error);
      r.readAsDataURL(blob);
    });
  const files = [];
  for (const [end, blob] of await window.VL.pdf.three(got.canvas)) files.push([end, await text(blob)]);
  await window.made.tidy();
  return { w: got.w, h: got.h, files };
};

async function withPdf(page, file, work) {
  await page.setInputFiles('#make-in', file);
  try {
    return await work(await page.evaluate(openPdf));
  } catch (err) {
    throw new Error(`${path.basename(file)}: ${err.message.split('\n')[0]}`);
  } finally {
    await page.evaluate(() => {
      if (window.made) window.made.close();
      window.made = null;
    });
  }
}

// Every page is counted before any is drawn, so a list that does not fit is said at once.
async function render(page, pdfs, list, say) {
  await page.evaluate(() => document.body.append(Object.assign(document.createElement('input'), { type: 'file', id: 'make-in', hidden: true })));
  const counts = [];
  for (const file of pdfs) counts.push(await withPdf(page, file, async (count) => count));
  const total = counts.reduce((a, b) => a + b, 0);
  if (total !== list.length) {
    const each = pdfs.map((f, i) => `${path.basename(f)}: ${counts[i]}`).join(', ');
    throw new Error(`The list names ${list.length} sheets and the PDFs have ${total} pages (${each}). There must be one line for each page.`);
  }
  const leaves = [];
  for (let i = 0; i < pdfs.length; i++) {
    await withPdf(page, pdfs[i], async (count) => {
      for (let n = 1; n <= count; n++) {
        const at = list[leaves.length];
        say(`${at.number}: page ${n} of ${path.basename(pdfs[i])}`);
        const got = await page.evaluate(takePage, n);
        const files = got.files.map(([end, b64]) => [end, new Blob([Buffer.from(b64, 'base64')], { type: 'image/jpeg' })]);
        leaves.push(Object.assign({ w: got.w, h: got.h, files }, at));
      }
    });
  }
  return leaves;
}

// o: { from, list (a file), out, name, say }. Gives the number of sheets written.
async function make(o) {
  const list = readList(fs.readFileSync(o.list, 'utf8')),
    pdfs = pdfsAt(o.from);
  const { chromium } = require('playwright');
  const { device } = require('../tests/page.js'); // the app with a stand-in database: nothing leaves this computer
  const browser = await chromium.launch();
  try {
    const d = await device(browser, {});
    const leaves = await render(d.page, pdfs, list, o.say || (() => {}));
    const fallback = path.basename(path.resolve(o.from)).replace(/\.pdf$/i, '');
    const { project, records, files } = build(o.name || fallback, leaves);
    fs.writeFileSync(o.out, Buffer.from(await (await V.vellumFile.write(project, records, files)).arrayBuffer()));
    return records.sheets.length;
  } finally {
    await browser.close();
  }
}

module.exports = { readList, build, make };
if (require.main === module) {
  const [from, list, out, name] = process.argv.slice(2);
  if (!out) {
    console.error('usage: node tools/make_project.js <folder of PDFs, or one PDF> <sheets.csv> <out.vellum> [project name]');
    process.exit(2);
  }
  make({ from, list, out, name, say: (t) => console.log(t) })
    .then((n) => console.log(`${n} ${n === 1 ? 'sheet' : 'sheets'} in ${out}. In the app: Projects, Open a copy.`))
    .catch((err) => {
      console.error(err.message);
      process.exit(1);
    });
}
