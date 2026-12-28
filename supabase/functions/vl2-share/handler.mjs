// What the vl2-share function does, apart from Deno: a token comes in, and for a live link a download address that lasts
// a minute goes back. Tested by tests/test_share.js. env: { url, key (service), fetch }
const BUCKET = 'vl-media';
export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'apikey, authorization, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const gone = () => answer(404, { error: 'This link is not working. It may have been revoked.' });

export async function handle(request, env) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'POST') return answer(405, { error: 'Not allowed.' });
  const token = await request.json().then((b) => b && b.t, () => null);
  if (typeof token !== 'string' || !/^[\w-]{40,80}$/.test(token)) return gone();
  const headers = { apikey: env.key, Authorization: `Bearer ${env.key}`, 'Content-Type': 'application/json' };
  const post = (path, body) => env.fetch(env.url + path, { method: 'POST', headers, body: JSON.stringify(body) });
  const found = await post('/rest/v1/rpc/vl2_share_open', { p_token: token });
  if (!found.ok) return answer(502, { error: 'The database did not answer. Try again.' });
  const row = (await found.json())[0];
  if (!row) return gone();
  const signed = await post(`/storage/v1/object/sign/${BUCKET}/${row.path.split('/').map(encodeURIComponent).join('/')}`, { expiresIn: 60 });
  if (!signed.ok) return gone();
  return answer(200, { name: row.name, url: `${env.url}/storage/v1${(await signed.json()).signedURL}` });
}
