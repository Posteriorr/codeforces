import { neon } from '@neondatabase/serverless';
import { createHmac, timingSafeEqual } from 'node:crypto';

export const COOKIE = 'cf150_session';
const WEEK = 7 * 24 * 60 * 60;
let db;
export function sqlClient() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not configured in Vercel environment variables.');
  if (!db) db = neon(process.env.DATABASE_URL);
  return db;
}
export async function ensureSchema(sql) {
  await sql`CREATE TABLE IF NOT EXISTS cf_users (
    id BIGSERIAL PRIMARY KEY,
    username VARCHAR(20) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    cf_handle VARCHAR(40),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS cf_progress (
    user_id BIGINT NOT NULL REFERENCES cf_users(id) ON DELETE CASCADE,
    problem_n INTEGER NOT NULL CHECK (problem_n BETWEEN 1 AND 150),
    is_completed BOOLEAN NOT NULL DEFAULT TRUE,
    source VARCHAR(20) NOT NULL DEFAULT 'manual',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, problem_n)
  )`;
}
export function send(res, status, data) { return res.status(status).setHeader('Cache-Control', 'no-store').json(data); }
export function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch {} }
  return {};
}
export function checkMethod(req, res, method) {
  if (req.method !== method) { send(res, 405, { error: 'Method not allowed.' }); return false; }
  return true;
}
export function checkOrigin(req, res) {
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (origin && host) {
    try { if (new URL(origin).host !== host) { send(res, 403, { error: 'Request origin not allowed.' }); return false; } }
    catch { send(res, 403, { error: 'Invalid request origin.' }); return false; }
  }
  return true;
}
function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters and configured in Vercel.');
  return s;
}
function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', secret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}
function verify(token) {
  if (!token || token.length > 2048) return null;
  const [body, signature] = token.split('.');
  if (!body || !signature) return null;
  const expected = createHmac('sha256', secret()).update(body).digest();
  let actual;
  try { actual = Buffer.from(signature, 'base64url'); } catch { return null; }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch { return null; }
}
export function setSession(res, userId) {
  const token = sign({ sub: String(userId), exp: Math.floor(Date.now() / 1000) + WEEK });
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${WEEK}`);
}
export function clearSession(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`);
}
export async function requireUser(req, res, sql) {
  const raw = req.headers.cookie || '';
  const pair = raw.split(';').map(x => x.trim()).find(x => x.startsWith(COOKIE + '='));
  const payload = verify(pair ? pair.slice(COOKIE.length + 1) : '');
  if (!payload) { send(res, 401, { error: 'Please sign in again.' }); return null; }
  const rows = await sql`SELECT id, username, cf_handle FROM cf_users WHERE id = ${payload.sub} LIMIT 1`;
  if (!rows.length) { send(res, 401, { error: 'Please sign in again.' }); return null; }
  return rows[0];
}
