#!/usr/bin/env node
// A small stand-in for Supabase Auth (GoTrue) when running without Docker. It implements only
// what this app calls: password sign-in, refresh, current user, logout, and the admin endpoints
// for account creation, password change and deactivation. Sign-ups are refused, as in
// production. Passwords stay bcrypt hashes in auth.users; tokens are HS256 JWTs signed with
// SUPABASE_JWT_SECRET, which the API verifies. Development convenience only.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { jwtVerify, SignJWT } from 'jose';

const root = path.resolve(import.meta.dirname, '../..');
const env = Object.fromEntries(
  readFileSync(path.join(root, 'api/.env'), 'utf8')
    .split('\n')
    .map((l) => l.match(/^([A-Z_]+)=(.*)$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]]),
);
const port = 54321;
const issuer = `${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1`;
const secret = new TextEncoder().encode(env.SUPABASE_JWT_SECRET);
const pool = new pg.Pool({ connectionString: env.DATABASE_URL, max: 3 });
const ACCESS_TTL = 3600;

function userJson(u) {
  return {
    id: u.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: u.email,
    email_confirmed_at: u.email_confirmed_at,
    phone: '',
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: u.raw_user_meta_data ?? {},
    identities: [],
    created_at: u.created_at,
    updated_at: u.updated_at,
  };
}

async function session(u) {
  const now = Math.floor(Date.now() / 1000);
  const access_token = await new SignJWT({ email: u.email, role: 'authenticated', aal: 'aal1', session_id: randomUUID() })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(u.id)
    .setAudience('authenticated')
    .setIssuer(issuer)
    .setIssuedAt(now)
    .setExpirationTime(now + ACCESS_TTL)
    .sign(secret);
  // Refresh tokens are signed too, so they survive a restart of this server.
  const refresh_token = await new SignJWT({ typ: 'refresh' }).setProtectedHeader({ alg: 'HS256' }).setSubject(u.id).setIssuedAt(now).setExpirationTime('30d').sign(secret);
  return { access_token, token_type: 'bearer', expires_in: ACCESS_TTL, expires_at: now + ACCESS_TTL, refresh_token, user: userJson(u) };
}

const USER_COLS = 'id, email, email_confirmed_at, raw_user_meta_data, created_at, updated_at, banned_until';
const banned = (u) => u.banned_until && new Date(u.banned_until) > new Date();

async function byId(id) {
  const { rows } = await pool.query(`select ${USER_COLS} from auth.users where id = $1`, [id]);
  return rows[0];
}

function send(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info, x-supabase-api-version',
    'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
  });
  res.end(body === undefined ? '' : JSON.stringify(body));
}
const authError = (res, status, code, msg) => send(res, status, { code: status, error_code: code, msg, error: code, error_description: msg });

async function bearerUser(req) {
  const token = (req.headers.authorization ?? '').replace(/^Bearer /, '');
  try {
    const { payload } = await jwtVerify(token, secret, { issuer, audience: 'authenticated' });
    return await byId(payload.sub);
  } catch {
    return undefined;
  }
}

const isServiceRole = (req) => (req.headers.authorization ?? '') === `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`;

async function readBody(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

const routes = async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = url.pathname.replace(/^\/auth\/v1/, '');
  if (req.method === 'OPTIONS') return send(res, 204);

  if (p === '/health' || p === '/settings') return send(res, 200, { disable_signup: true, external: { email: true } });
  if (p === '/.well-known/jwks.json') return send(res, 200, { keys: [] });
  if (p === '/signup') return authError(res, 422, 'signup_disabled', 'Signups not allowed for this instance');

  if (p === '/token' && req.method === 'POST') {
    const body = await readBody(req);
    const grant = url.searchParams.get('grant_type');
    if (grant === 'password') {
      const { rows } = await pool.query(
        `select ${USER_COLS}, encrypted_password = extensions.crypt($2, encrypted_password) as ok from auth.users where lower(email) = lower($1)`,
        [String(body.email ?? ''), String(body.password ?? '')],
      );
      const u = rows[0];
      if (!u || !u.ok) return authError(res, 400, 'invalid_credentials', 'Invalid login credentials');
      if (banned(u)) return authError(res, 400, 'user_banned', 'User is banned');
      await pool.query('update auth.users set last_sign_in_at = now() where id = $1', [u.id]);
      return send(res, 200, await session(u));
    }
    if (grant === 'refresh_token') {
      try {
        const { payload } = await jwtVerify(String(body.refresh_token ?? ''), secret);
        const u = payload.typ === 'refresh' ? await byId(payload.sub) : undefined;
        if (!u || banned(u)) throw new Error('gone');
        return send(res, 200, await session(u));
      } catch {
        return authError(res, 400, 'refresh_token_not_found', 'Invalid Refresh Token');
      }
    }
    return authError(res, 400, 'unsupported_grant_type', 'Unsupported grant type');
  }

  if (p === '/user' && req.method === 'GET') {
    const u = await bearerUser(req);
    if (!u || banned(u)) return authError(res, 401, 'bad_jwt', 'Invalid token');
    return send(res, 200, userJson(u));
  }
  if (p === '/logout') return send(res, 204);

  // Admin API (service-role key only), used by the API's user accounts module.
  if (p === '/admin/users' && req.method === 'POST') {
    if (!isServiceRole(req)) return authError(res, 401, 'no_authorization', 'This endpoint requires a service role key');
    const b = await readBody(req);
    const exists = await pool.query('select 1 from auth.users where lower(email) = lower($1)', [b.email]);
    if (exists.rowCount) return authError(res, 422, 'email_exists', 'A user with this email address has already been registered');
    const id = randomUUID();
    await pool.query(
      `insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data,
         raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change, email_change_token_new,
         email_change_token_current, phone_change, phone_change_token, reauthentication_token)
       values ('00000000-0000-0000-0000-000000000000', $1, 'authenticated', 'authenticated', $2,
         extensions.crypt($3, extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', $4, now(), now(),
         '', '', '', '', '', '', '', '')`,
      [id, b.email, b.password, JSON.stringify(b.user_metadata ?? {})],
    );
    await pool.query(
      `insert into auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at)
       values (gen_random_uuid(), $1, $1::text, $2, 'email', now(), now())`,
      [id, JSON.stringify({ sub: id, email: b.email, email_verified: true })],
    );
    return send(res, 200, userJson(await byId(id)));
  }
  const m = p.match(/^\/admin\/users\/([0-9a-f-]{36})$/);
  if (m && req.method === 'PUT') {
    if (!isServiceRole(req)) return authError(res, 401, 'no_authorization', 'This endpoint requires a service role key');
    const b = await readBody(req);
    if (b.password) await pool.query(`update auth.users set encrypted_password = extensions.crypt($2, extensions.gen_salt('bf')), updated_at = now() where id = $1`, [m[1], b.password]);
    if (b.ban_duration) {
      await pool.query(`update auth.users set banned_until = case when $2 = 'none' then null else now() + interval '100 years' end, updated_at = now() where id = $1`, [m[1], b.ban_duration]);
    }
    const u = await byId(m[1]);
    return u ? send(res, 200, userJson(u)) : authError(res, 404, 'user_not_found', 'User not found');
  }

  return authError(res, 404, 'not_found', 'Not found');
};

createServer((req, res) => {
  routes(req, res).catch((e) => {
    console.error(e);
    authError(res, 500, 'unexpected_failure', 'Unexpected failure');
  });
}).listen(port, '127.0.0.1', () => console.log(`local auth on http://127.0.0.1:${port}/auth/v1 (sign-ups disabled)`));
