// What the box-token function does, apart from Deno. Box hands out a pass only in exchange for its Client Secret, and a
// secret can never be in a web page, so the page sends the code Box gave it here, and this swaps it for a pass.
// Sent { code, redirect_uri } by POST; answers { access_token, expires_in }, never the refresh token.
// env: { clientId, secret, fetch, origins } where origins are the sites allowed to ask. Tested by tests/test_box_token.js.
export const BOX_TOKEN = 'https://api.box.com/oauth2/token';
export const ORIGINS = ['https://shimmycane.github.io'];
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

export const allowed = (origin, origins = ORIGINS) => typeof origin === 'string' && (origins.includes(origin) || LOCAL.test(origin));
// The return page of an allowed site, ending in /box.html (Vellum: js/data/box.html; ShimmyPDF: js/cloud/box.html).
export function returnPage(uri, origins = ORIGINS) {
  let u;
  try { u = new URL(uri); } catch (e) { return false; }
  return allowed(u.origin, origins) && /\/box\.html$/.test(u.pathname) && !u.search && !u.hash && !u.username && !u.password;
}
const headers = (origin, origins) => Object.assign({
  'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin',
}, allowed(origin, origins) ? { 'Access-Control-Allow-Origin': origin } : {});

export async function handle(request, env) {
  const origin = request.headers.get('origin'), origins = env.origins || ORIGINS;
  const answer = (status, body) => new Response(JSON.stringify(body), {
    status, headers: Object.assign(headers(origin, origins), { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }),
  });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: headers(origin, origins) });
  if (request.method !== 'POST') return answer(405, { error: 'Not allowed.' });
  if (!allowed(origin, origins)) return answer(403, { error: 'This site may not ask for a Box pass.' });
  if (!env.clientId || !env.secret) return answer(500, { error: 'Box is not set up yet: BOX_CLIENT_ID and BOX_CLIENT_SECRET are missing.' });
  const body = await request.json().catch(() => null);
  const code = body && body.code, back = body && body.redirect_uri;
  if (typeof code !== 'string' || !/^[\w-]{8,200}$/.test(code) || !returnPage(back, origins)) return answer(400, { error: 'Box did not send a code that can be used.' });
  const form = new URLSearchParams({ grant_type: 'authorization_code', code, client_id: env.clientId, client_secret: env.secret, redirect_uri: back });
  const res = await env.fetch(BOX_TOKEN, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form }).catch(() => null);
  const got = res && res.ok ? await res.json().catch(() => null) : null;
  if (!got || typeof got.access_token !== 'string') return answer(502, { error: 'Box did not give a pass. Sign in to Box again.' });
  return answer(200, { access_token: got.access_token, expires_in: Number(got.expires_in) || 3600 });
}
