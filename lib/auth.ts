// Login for Indy (password -> signed cookie) and API keys for agents (Bearer token).
// Uses Web Crypto so it runs in middleware (edge) and in route handlers (node).

export const SESSION_COOKIE = 'llc_session';
const SESSION_DAYS = 30;

const enc = new TextEncoder();

async function hmac(secret: string, msg: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(msg));
  let bin = '';
  for (const b of new Uint8Array(sig)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

function secret() {
  return process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || '';
}

export async function makeSessionToken() {
  const exp = Date.now() + SESSION_DAYS * 864e5;
  return `${exp}.${await hmac(secret(), `session:${exp}`)}`;
}

export async function verifySessionToken(token: string | undefined | null) {
  if (!token || !secret()) return false;
  const [exp, sig] = token.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return safeEqual(sig, await hmac(secret(), `session:${exp}`));
}

export function checkPassword(pw: string) {
  const want = process.env.ADMIN_PASSWORD || '';
  return !!want && safeEqual(pw, want);
}

export function checkBearer(header: string | null) {
  const key = process.env.AGENT_API_KEY || '';
  if (!key || !header) return false;
  const m = header.match(/^Bearer\s+(.+)$/i);
  return !!m && safeEqual(m[1].trim(), key);
}

export const sessionMaxAge = SESSION_DAYS * 86400;
