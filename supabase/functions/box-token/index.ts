// Public on purpose (deploy with verify_jwt off): the page asks before anyone is signed in. All the deciding is in handler.mjs.
// BOX_CLIENT_ID and BOX_CLIENT_SECRET are Edge Function secrets, set by the owner in Supabase. Never in this repo.
// BOX_ALLOWED_ORIGINS (optional): sites allowed to ask, comma separated. Default https://shimmycane.github.io.
import { handle, ORIGINS } from './handler.mjs';

const origins = (Deno.env.get('BOX_ALLOWED_ORIGINS') || '').split(',').map((s) => s.trim()).filter(Boolean);
Deno.serve((request: Request) => handle(request, {
  clientId: Deno.env.get('BOX_CLIENT_ID') || '', secret: Deno.env.get('BOX_CLIENT_SECRET') || '', fetch,
  origins: origins.length ? origins : ORIGINS,
}));
