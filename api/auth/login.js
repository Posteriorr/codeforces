import { promisify } from 'node:util';
import { scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { sqlClient, ensureSchema, send, readBody, checkMethod, checkOrigin, setSession } from '../../lib/server.js';
const scrypt = promisify(scryptCallback);
export default async function handler(req, res) {
  if (!checkMethod(req, res, 'POST') || !checkOrigin(req, res)) return;
  try {
    const sql = sqlClient(); await ensureSchema(sql);
    const { username, password } = readBody(req), name = String(username || '').trim().toLowerCase();
    if (typeof password !== 'string' || !name) return send(res, 400, { error: 'Enter your username and password.' });
    const rows = await sql`SELECT id, username, password_hash, cf_handle FROM cf_users WHERE username = ${name} LIMIT 1`;
    if (!rows.length) return send(res, 401, { error: 'Incorrect username or password.' });
    const [saltHex, hashHex] = rows[0].password_hash.split(':'), salt = Buffer.from(saltHex, 'hex'), expected = Buffer.from(hashHex, 'hex');
    const actual = Buffer.from(await scrypt(password, salt, expected.length));
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return send(res, 401, { error: 'Incorrect username or password.' });
    setSession(res, rows[0].id);
    return send(res, 200, { user: { username: rows[0].username, cfHandle: rows[0].cf_handle } });
  } catch (e) { console.error('login:', e); return send(res, 500, { error: 'Could not sign in. Please try again.' }); }
}
