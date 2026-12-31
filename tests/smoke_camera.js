// A camera on a plan makes a linked 3-D view; its dots are dragged on the plan and on elevations. Made-up content.
// Run: node tests/smoke_camera.js [folder for pictures]
const { run } = require('./page.js'), assert = require('assert');

// The plan (a sheet not defined yet, called Plan) and a front elevation side by side, nothing else on the table.
function setUp(d) {
  return d.app(() => {
    const a = window.vellum, make = (o, window) => Object.assign(VL.sheets.make(o), { window });
    a.doc.change('Test sheets', (tx) => {
      for (const s of tx.sheets()) tx.patch('sheets', s.id, { archived: true });
      tx.put('sheets', make({ id: 'plan1', kind: 'blank', number: 'T1', name: 'Plan', x: 0, y: 0, w: 640, h: 480 }, { u0: -240, v0: -180, w: 480, h: 360 }));
      tx.put('sheets', make({ id: 'front1', kind: 'front', number: 'T2', name: 'Front', x: 0, y: 560, w: 640, h: 480 }, { u0: -240, v0: -300, w: 480, h: 360 }));
      for (const [i, p] of [[[-200, -150], [200, -150]], [[200, -150], [200, 150]], [[200, 150], [-200, 150]], [[-200, 150], [-200, -150]]].entries())
        tx.put('items', { id: `w${i}`, sheet: 'plan1', kind: 'line', a: p[0], b: p[1] });
    });
    a.session.set({ sheet: 'plan1', items: [], panel: null });
    a.board.fit(null);
  });
}

run('camera', async ({ open, shot }) => {
  for (const size of ['pc', 'ipad', 'phone']) {
    const d = await open({ size }), { page } = d;
    await setUp(d);
    await page.waitForTimeout(300);
    assert.ok(await d.app(() => vellum.run('camera.add')), 'a sheet not defined yet takes a camera');
    await page.waitForTimeout(600);
    const view = () => d.app(() => vellum.doc.all('sheets').find((s) => s.shot));
    let v = await view();
    assert.strictEqual(v.kind, 'view');
    assert.strictEqual(v.name, 'Camera 1');
    assert.strictEqual(v.shot.from, 'plan1');
    assert.strictEqual(v.shot.lens, 24);
    assert.deepStrictEqual([v.shot.eye, v.shot.aim], [[0, -90, 66], [0, 72, 66]]);
    await shot(d, `${size}_added`);

    const look = async (ids) => { await d.app((q) => vellum.board.fit(q.map((i) => vellum.doc.sheet(i))), ids); await page.waitForTimeout(400); };
    // the eye and the target on the plan: u is x, v is -y
    await look(['plan1']);
    await d.draw('plan1', [[0, 90], [-60, 100], [-120, 120]]);
    await d.draw('plan1', [[0, -72], [40, -60], [90, -30]], { kind: 'pen' });
    v = await view();
    const near = (p, q, what) => p.forEach((n, i) => assert.ok(Math.abs(n - q[i]) < 4, `${what}: ${p} is not ${q}`));
    near(v.shot.eye, [-120, -120, 66], 'eye');
    near(v.shot.aim, [90, 30, 66], 'target');
    await shot(d, `${size}_plan`);
    await d.app(() => vellum.run('app.undo'));
    near((await view()).shot.aim, [0, 72, 66], 'one Undo for one drag');
    await d.app(() => vellum.run('app.redo'));
    near((await view()).shot.aim, [90, 30, 66], 'and again');

    // heights on the front elevation: u is x, v is -z
    await look(['front1']);
    v = await view();
    await d.draw('front1', [[v.shot.eye[0], -66], [v.shot.eye[0], -100], [v.shot.eye[0], -130]]);
    await d.draw('front1', [[v.shot.aim[0], -66], [v.shot.aim[0], -40], [v.shot.aim[0], -20]]);
    v = await view();
    near(v.shot.eye, [-120, -120, 130], 'eye height');
    near(v.shot.aim, [90, 30, 20], 'target height');
    await shot(d, `${size}_front`);
    // a camera that looks straight into the elevation: the target's dot is set aside, and both can still be taken
    await d.app(() => vellum.doc.change('t', (tx) => { const s = tx.sheets().find((q) => q.shot);
      tx.patch('sheets', s.id, { shot: Object.assign({}, s.shot, { eye: [0, -90, 66], aim: [0, 72, 66] }) }); }));
    await page.waitForTimeout(200);
    const aside = await d.app(() => 40 * vellum.board.px(vellum.doc.sheet('front1')));
    await d.draw('front1', [[aside, -66], [aside, -96]]);
    v = await view();
    near(v.shot.aim, [0, 72, 96], 'target set aside');
    near(v.shot.eye, [0, -90, 66], 'the eye is left');
    await shot(d, `${size}_aside`);

    // a tap on a dot chooses the view, where the lens and heights are
    await look(['plan1']);
    const [p] = await d.at('plan1', [[0, 90]]);
    await page.mouse.click(...p);
    assert.strictEqual(await d.app(() => vellum.sheet().id), v.id, 'the view is chosen');
    await page.waitForTimeout(300);
    for (const id of ['camera.lens', 'camera.eye', 'camera.target']) assert.ok(await d.app((q) => VL.commands.get(q) && VL.commands.can(vellum, q), id), id);
    const open1 = async (id) => { await d.app((q) => vellum.run(q), id); await page.waitForTimeout(250); };
    await open1('camera.lens');
    await page.locator('.pop input[type="range"]').fill('50');
    await page.waitForTimeout(200);
    await shot(d, `${size}_lens`);
    assert.strictEqual((await view()).shot.lens, 50);
    await page.keyboard.press('Escape');
    await open1('camera.eye');
    const box = page.locator('.pop input');
    await box.fill("7'");
    await box.press('Enter');
    await page.waitForTimeout(200);
    assert.strictEqual((await view()).shot.eye[2], 84);
    await page.keyboard.press('Escape');

    // a view that is taken away leaves no marks to hold
    await d.app((id) => vellum.doc.change('t', (tx) => tx.remove('sheets', id)), v.id);
    await look(['plan1']);
    await d.draw('plan1', [[0, 90], [60, 90]]);
    assert.strictEqual(await view(), undefined);
    await d.done();
  }
});
