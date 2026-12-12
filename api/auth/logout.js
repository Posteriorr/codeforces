import { send, checkMethod, checkOrigin, clearSession } from '../../lib/server.js';
export default function handler(req, res) {
  if (!checkMethod(req, res, 'POST') || !checkOrigin(req, res)) return;
  clearSession(res); return send(res, 200, { ok: true });
}
