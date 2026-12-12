import { promisify } from 'node:util';
import { randomBytes, scrypt as scryptCallback } from 'node:crypto';
import { sqlClient, ensureSchema, send, readBody, checkMethod, checkOrigin, setSession } from '../../lib/server.js';
const scrypt = promisify(scryptCallback);
export default async function handler(req, res) {
  if (!checkMethod(req, res, 'POST') || !checkOrigin(req, res)) return;
  try {
    const sql = sqlClient(); await ensureSchema(sql);
    const { username, password } = readBody(req);
    const name = String(username || '').trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(name)) return send(res, 400, { error: 'Username must be 3–20 characters: letters, numbers, or underscores.' });
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) return send(res, 400, { error: 'Password must be between 8 and 128 characters.' });
    const salt = randomBytes(16), derived = await scrypt(password, salt, 64);
    const hash = `${salt.toString('hex')}:${Buffer.from(derived).toString('hex')}`;
    let rows;
    try { rows = await sql`INSERT INTO cf_users (username, password_hash) VALUES (${name}, ${hash}) RETURNING id, username, cf_handle`; }
    catch (e) { if (e.code === '23505') return send(res, 409, { error: 'That username is already taken. Try another one.' }); throw e; }
    setSession(res, rows[0].id);
    return send(res, 201, { user: { username: rows[0].username, cfHandle: rows[0].cf_handle } });
  } catch (e) { console.error('register:', e); return send(res, 500, { error: e.message || 'Could not create account.' }); }
}
