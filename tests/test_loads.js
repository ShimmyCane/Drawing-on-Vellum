// Every script of index.html and game/index.html, loaded in their order on a bare page with nothing behind it: each loads,
// each finds the V names it reads while loading, and commands, tools, features and item kinds register in a known order.
// Run: node --test tests/test_loads.js
const { test } = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');

// The scripts a page asks for, in order, as paths from the repo's folder.
function scripts(page) {
  const html = fs.readFileSync(path.join(root, page), 'utf8'), dir = path.dirname(page);
  return [...html.matchAll(/<script src="([^"?]+)/g)].map((m) => path.posix.normalize(path.posix.join(dir, m[1])));
}

// Anything of the browser answers with itself, so a file can reach for the page while it loads. Timers never run.
const nothing = () => new Proxy(function () {}, {
  get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'then' ? undefined : nothing()),
  apply: () => nothing(),
  construct: () => nothing(),
});
const never = () => 0;

// Loads the files into one page. For each file: the V names it read before anything gave them, less the ones it gave itself.
function load(files) {
  const V = {}, asked = new Map();
  let now = null;
  const page = { console, setTimeout: never, clearTimeout: never, setInterval: never, clearInterval: never,
    requestAnimationFrame: never, addEventListener() {}, removeEventListener() {}, scrollTo() {} };
  for (const k of ['document', 'navigator', 'localStorage', 'indexedDB', 'location', 'performance', 'matchMedia', 'CSS',
    'Image', 'Path2D', 'DOMParser', 'ResizeObserver', 'Blob', 'URL', 'fetch']) page[k] = nothing();
  page.VL = new Proxy(V, { get(t, k) {
    if (now && typeof k === 'string' && !(k in t)) asked.get(now).add(k);
    return t[k];
  } });
  page.window = page.self = page.globalThis = page;
  vm.createContext(page);
  const failed = [], missing = [];
  for (const f of files) {
    now = f;
    asked.set(f, new Set());
    try { vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), page, { filename: f }); } catch (err) { failed.push(`${f}: ${err.message}`); }
    for (const k of asked.get(f)) if (!(k in V)) missing.push(`${f} reads V.${k}`); // read while missing, and not given by itself
  }
  now = null;
  return { V, failed, missing };
}

const files = scripts('index.html'), last = files[files.length - 1];
assert.strictEqual(last, 'js/start.js', 'start.js is the last script');
// start.js puts the page together at once, which needs a real page: the browser tests do that. Here: what it asks for.
const app = load(files.slice(0, -1));

test('every script of the page loads', () => assert.deepStrictEqual(app.failed, []));
test('no script reads a V name before a script above it gives it', () => assert.deepStrictEqual(app.missing, []));
test('start.js finds every V name it asks for', () => {
  const used = new Set([...fs.readFileSync(path.join(root, last), 'utf8').matchAll(/\bV\.(\w+)/g)].map((m) => m[1]));
  assert.deepStrictEqual([...used].filter((k) => !(k in app.V)), []);
});
test('every js/core file loads before any other layer, geometry first', () => {
  const core = files.filter((f) => f.startsWith('js/core/'));
  assert.strictEqual(core[0], 'js/core/geometry.js');
  assert.deepStrictEqual(files.slice(0, core.length), core);
});

// The order things register in decides who is asked first (grab, onto, twice) and the order of the tool chest.
// A change here is a choice: look at what moved, then copy the new list in.
const C = () => app.V.commands, ids = (list) => list.map((o) => o.id).join(' ');
test('features register in this order', () => assert.strictEqual(ids(C().features()), [
  'projects linked open_link share look prints prints_import walk layers hands held words.box plates sections slice camera lenses lifted stacks',
  'empty sheets sheet favourites pictures notes keys help welcome usage settings desk inspect lessons talk ai byoai'].join(' ')));
test('tools register in this order', () => assert.strictEqual(ids(C().tools()), [
  'line poly rect circle arc pencil hb h2 b2 fine bold marker cpen shade erase select move text dim hatch measure shield',
  'triangle curve brush cutline lens frame'].join(' ')));
test('item kinds register in this order', () => assert.strictEqual(app.V.items.kinds().join(' '),
  'ink picture line poly rect circle arc text dim hatch measure cutline'));
const COMMANDS = [
  'project.new project.rename project.archive project.delete project.bring file.save file.open link.sheet',
  'link.refresh link.open link.bind cloud.dropbox cloud.drive cloud.box project.link project.share sheet.hide',
  'sheet.show sheet.quickname sheet.overlay look.fit look.in look.out look.sheet look.full look.window prints.back',
  'prints.next prints.page prints.trace prints.snip prints.pull prints.scale prints.import view.back view.next',
  'view.pin view.angle view.reset view.textures view.save view.new view.walk layer.toggle layer.upto layer.all app.layers item.snap item.ortho item.words item.look',
  'item.duplicate item.delete item.copy item.cut item.paste item.mirror item.mirrorup item.turn item.group',
  'item.ungroup item.front item.back item.all item.length section.height section.position section.depth',
  'section.flip section.open section.make section.line slice.cube slice.adjust slice.reset slice.more slice.custom camera.add camera.lens camera.eye camera.target lens.open',
  'lens.back lens.unlink file.dxf stack.lay stack.lift stack.see stack.apart stack.show stack.copy stack.lock',
  'stack.back app.undo app.redo app.tools sheet.new sheet.newplan sheet.newview sheet.name sheet.fold',
  'sheet.foldothers sheet.unfoldall sheet.duplicate sheet.archive sheet.restore sheet.delete sheet.spread',
  'sheet.stagger sheet.next sheet.previous sheet.savelayout sheet.restorelayout app.sheets app.find detail.insert',
  'picture.insert picture.camera picture.underlay picture.look note.new app.keys app.help app.welcome app.settings',
  'app.signin part.hide part.all lesson.meet lesson.meet.again lesson.frame lesson.frame.again lesson.find',
  'lesson.find.again lesson.piece.king lesson.piece.jack lesson.piece.header lesson.piece.sill',
  'lesson.piece.cripple-top lesson.piece.cripple-bottom lesson.takeout lesson.remove lesson.next lesson.copy',
  'lesson.list lesson.open talk ai.copy ai.paste ai.send ai.refresh ai.accept ai.back ai.reject ai.keep ai.byoai ai.take',
];
test('commands register in this order', () => assert.strictEqual(ids(C().list()), COMMANDS.join(' ')));

test('every script of the game page loads, and none reads a V name too soon', () => {
  const game = load(scripts('game/index.html'));
  assert.deepStrictEqual(game.failed, []);
  assert.deepStrictEqual(game.missing, []);
  assert.ok(game.V.game && game.V.game.LEVELS.length, 'the game has its levels');
});
