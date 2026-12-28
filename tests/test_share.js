// Share links: the token, the address, what a copy leaves out, and what the function answers. node tests/test_share.js
const test = require('node:test'), assert = require('assert'), path = require('path');
const V = require('../js/data/share.js');
const token = 'a'.repeat(43);

test('the address carries the token after the #', () => {
  const link = V.share.linkTo('https://example.com/app/?project=p-1#x', token);
  assert.strictEqual(link, `https://example.com/app/#share=${token}`);
  assert.strictEqual(V.share.tokenIn(new URL(link).hash), token);
  assert.strictEqual(V.share.tokenIn('#share=short'), null);
  assert.strictEqual(V.share.tokenIn(''), null);
});
test('a copy for visitors has no words, notes or recordings', () => {
  const out = V.share.forVisitors({ sheets: [1], words: [{}], notes: [{}], media: [{ kind: 'recording' }, { kind: 'page' }] });
  assert.deepStrictEqual(out, { sheets: [1], words: [], notes: [], media: [{ kind: 'page' }] });
});
test('the function gives an address for a live link only', async () => {
  const { handle } = await import(path.join(__dirname, '..', 'supabase', 'functions', 'vl2-share', 'handler.mjs'));
  const asked = [];
  const env = (rows) => ({ url: 'https://db.example.com', key: 'k', fetch: async (url, init) => {
    asked.push([url, init.body]);
    return new Response(JSON.stringify(url.includes('/rpc/') ? rows : { signedURL: '/object/sign/vl-media/shares/a.vellum?token=s' }));
  } });
  const ask = (t, rows) => handle(new Request('https://f.example.com', { method: 'POST', body: JSON.stringify({ t }) }), env(rows));
  const ok = await ask(token, [{ path: 'shares/a.vellum', name: 'House' }]);
  assert.strictEqual(ok.status, 200);
  assert.deepStrictEqual(await ok.json(), { name: 'House', url: 'https://db.example.com/storage/v1/object/sign/vl-media/shares/a.vellum?token=s' });
  assert.strictEqual(JSON.parse(asked[1][1]).expiresIn, 60);
  assert.strictEqual((await ask(token, [])).status, 404);                 // revoked, or never made
  const before = asked.length;
  assert.strictEqual((await ask('../etc', [])).status, 404);
  assert.strictEqual(asked.length, before);                              // a bad token never reaches the database
  assert.strictEqual((await handle(new Request('https://f.example.com'), env([]))).status, 405);
});
