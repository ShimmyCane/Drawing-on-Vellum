// New project, a name, Start: a blank project. Then tools/make_project.js on PDFs made here: the file is read back whole
// and Open a copy shows it. Run: node tests/smoke_make_project.js [screenshot dir]
const assert = require('assert'),
  fs = require('fs'),
  os = require('os'),
  path = require('path');
const { execFileSync } = require('child_process');
const P = require('./page.js');
const V = require('../js/data/vellumfile.js');
const leaf = (t) =>
  `<section style="width:10.6in;height:8in;page-break-after:always;font:60px sans-serif;border:4px solid #000;box-sizing:border-box;padding:40px">${t}</section>`;
async function pdf(browser, file, words) {
  const page = await browser.newPage();
  await page.setContent(`<style>body{margin:0}@page{size:11in 8.5in;margin:0.2in}</style>${words.map(leaf).join('')}`);
  await page.pdf({ path: file, preferCSSPageSize: true });
  await page.close();
}
const script = (args) => execFileSync('node', [path.join(P.root, 'tools/make_project.js'), ...args], { encoding: 'utf8', stdio: 'pipe' });

async function blank(open, shot) {
  const d = await open({ size: 'ipad' });
  await d.page.click('[data-panel="projects"]');
  await d.page.click('[data-command="project.new"]');
  await d.page.fill('.dialog.ask input', 'Garden shed');
  await d.page.click('.dialog.ask button:has-text("Start")');
  await d.page.waitForFunction(() => window.vellum.doc.project().name === 'Garden shed');
  const got = await d.app(() => {
    const a = window.vellum;
    return {
      sheets: a.doc.sheets().map((s) => [s.number || '', s.kind]),
      items: a.doc.all('items').length,
      ops: a.doc.all('ops').length,
      media: a.doc.all('media').length,
    };
  });
  assert.deepStrictEqual(got, {
    sheets: [
      ['A', 'blank'],
      ['', 'view'],
    ],
    items: 0,
    ops: 0,
    media: 0,
  });
  await shot(d, 'blank');
  await d.done();
}

P.run('make_project', async ({ browser, open, shot }) => {
  await blank(open, shot);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vl-make-')),
    from = path.join(dir, 'Made up set'),
    list = path.join(dir, 'sheets.csv'),
    out = path.join(dir, 'made.vellum');
  fs.mkdirSync(from);
  await pdf(browser, path.join(from, '2.pdf'), ['PLAN', 'ROOF']);
  await pdf(browser, path.join(from, '10.pdf'), ['SECTION']);
  fs.writeFileSync(list, 'number,name\nA101,Floor plan\n');
  assert.throws(() => script([from, list, out]), /names 1 sheets and the PDFs have 3 pages/);
  assert.ok(!fs.existsSync(out));
  fs.writeFileSync(list, 'number,name\nA101,Floor plan\nA102,Roof plan\nA301,Section\n');
  script([from, list, out, 'Made up shed']);

  const got = await V.vellumFile.read(new Blob([fs.readFileSync(out)]));
  const { sheets, media } = got.records;
  assert.deepStrictEqual(
    sheets.map((s) => [s.number, s.name, s.kind]),
    [
      ['A101', 'Floor plan', 'prints'],
      ['A102', 'Roof plan', 'prints'],
      ['A301', 'Section', 'prints'],
    ],
  );
  assert.deepStrictEqual([media.length, got.files.size], [9, 9]);
  const d = await open({ size: 'pc' });
  for (const s of sheets) {
    const [page] = s.set.pages;
    assert.ok(Math.abs(page.w - 11) < 0.1 && Math.abs(page.h - 8.5) < 0.1);
    for (const [end, long] of [
      ['-t', 320],
      ['-s', 1200],
      ['', 2200],
    ]) {
      // 200 dots an inch, at most 4500
      const size = await d.app(
        async (text) => {
          const b = await createImageBitmap(new Blob([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], { type: 'image/jpeg' }));
          return Math.max(b.width, b.height);
        },
        Buffer.from(await got.files.get(page.id + end).arrayBuffer()).toString('base64'),
      );
      assert.ok(Math.abs(size - long) <= 2, `${s.number}${end}: ${size} px`);
    }
  }

  const [chooser] = await Promise.all([
    d.page.waitForEvent('filechooser'),
    d.app(() => {
      window.vellum.run('file.open');
    }),
  ]);
  await chooser.setFiles(out);
  await d.page.waitForFunction(() => window.vellum.doc.project().name === 'Made up shed');
  assert.deepStrictEqual(await d.app(() => window.vellum.doc.shown().map((s) => [s.number, s.set.pages.length])), [
    ['A101', 1],
    ['A102', 1],
    ['A301', 1],
  ]);
  const kept = await d.app(async () => {
    const a = window.vellum,
      all = a.doc.all('media');
    const files = await Promise.all(all.map((m) => a.data.media.get(m.id)));
    return [all.length, files.filter((f) => f && f.size).length];
  });
  assert.deepStrictEqual(kept, [9, 9], 'every picture is on the device');
  await d.app(() => window.vellum.board.fit(null));
  await d.page.waitForTimeout(1500);
  await shot(d, 'opened');
  const dark = await d.app(() => {
    const v = window.vellum,
      f = v.board.frame(v.doc.shown()[0]).body,
      k = devicePixelRatio,
      q = v.board.el
        .querySelector('canvas')
        .getContext('2d')
        .getImageData(f.x * k, f.y * k, f.w * k, f.h * k).data;
    let n = 0;
    for (let i = 0; i < q.length; i += 4) if (q[i] + q[i + 1] + q[i + 2] < 400) n++;
    return n;
  });
  assert.ok(dark > 50, 'the page is painted');
  await d.done();
  fs.rmSync(dir, { recursive: true, force: true });
});
