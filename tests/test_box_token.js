// The box-token function: who may ask, what it sends Box, and what it gives back. node tests/test_box_token.js
const test = require('node:test'), assert = require('assert'), path = require('path');
const load = () => import(path.join(__dirname, '..', 'supabase', 'functions', 'box-token', 'handler.mjs'));
const SITE = 'https://shimmycane.github.io', BACK = `${SITE}/Drawing-on-Vellum/js/data/box.html`;
const ask = (body, origin = SITE, method = 'POST') => new Request('https://f.example.com', {
  method, headers: origin ? { origin, 'content-type': 'application/json' } : {}, body: method === 'POST' ? JSON.stringify(body) : undefined,
});
function env(reply = { access_token: 'pass', expires_in: 3900, refresh_token: 'keep-out' }, ok = true) {
  const sent = [];
  return { sent, clientId: 'id', secret: 's3cret', fetch: async (url, init) => { sent.push([url, String(init.body)]); return new Response(JSON.stringify(reply), { status: ok ? 200 : 400 }); } };
}

test('only the return page of an allowed site counts', async () => {
  const { returnPage, allowed } = await load();
  assert.ok(returnPage(BACK));
  assert.ok(returnPage(`${SITE}/Index/03%20Projects/ShimmyPDF/js/cloud/box.html`));
  assert.ok(returnPage('http://localhost:8000/js/data/box.html'));
  assert.ok(!returnPage('https://evil.example.com/js/data/box.html'));
  assert.ok(!returnPage(`${SITE}/js/data/other.html`));
  assert.ok(!returnPage(`${BACK}?x=1`));
  assert.ok(!returnPage('not a url'));
  assert.ok(allowed(SITE) && !allowed('https://shimmycane.github.io.evil.example.com') && !allowed(null));
});
test('a good code becomes a pass, and the refresh token stays behind', async () => {
  const { handle, BOX_TOKEN } = await load(), e = env();
  const res = await handle(ask({ code: 'abc123DEF', redirect_uri: BACK }), e);
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(await res.json(), { access_token: 'pass', expires_in: 3900 });
  assert.strictEqual(res.headers.get('access-control-allow-origin'), SITE);
  assert.strictEqual(e.sent[0][0], BOX_TOKEN);
  const form = new URLSearchParams(e.sent[0][1]);
  assert.deepStrictEqual([form.get('grant_type'), form.get('code'), form.get('client_id'), form.get('client_secret'), form.get('redirect_uri')],
    ['authorization_code', 'abc123DEF', 'id', 's3cret', BACK]);
});
test('anything else never reaches Box', async () => {
  const { handle } = await load(), e = env();
  assert.strictEqual((await handle(ask({ code: 'abc123DEF', redirect_uri: BACK }, 'https://evil.example.com'), e)).status, 403);
  assert.strictEqual((await handle(ask({ code: 'abc123DEF', redirect_uri: BACK }, null), e)).status, 403);
  assert.strictEqual((await handle(ask({ code: '../x', redirect_uri: BACK }), e)).status, 400);
  assert.strictEqual((await handle(ask({ code: 'abc123DEF', redirect_uri: 'https://evil.example.com/box.html' }), e)).status, 400);
  assert.strictEqual((await handle(ask(null, SITE, 'GET'), e)).status, 405);
  assert.strictEqual(e.sent.length, 0);
  const pre = await handle(ask(null, SITE, 'OPTIONS'), e);
  assert.strictEqual(pre.status, 204);
  const missing = await handle(ask({ code: 'abc123DEF', redirect_uri: BACK }), Object.assign(env(), { secret: '' }));
  assert.strictEqual(missing.status, 500);
});
test('a refused code says so in plain words', async () => {
  const { handle } = await load();
  const res = await handle(ask({ code: 'abc123DEF', redirect_uri: BACK }), env({ error: 'invalid_grant' }, false));
  assert.strictEqual(res.status, 502);
  assert.match((await res.json()).error, /Sign in to Box again/);
});
