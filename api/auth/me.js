import { sqlClient, ensureSchema, send, checkMethod, requireUser } from '../../lib/server.js';
export default async function handler(req, res) {
  if (!checkMethod(req, res, 'GET')) return;
  try { const sql=sqlClient(); await ensureSchema(sql); const u=await requireUser(req,res,sql); if(!u)return; return send(res,200,{user:{username:u.username,cfHandle:u.cf_handle}}); }
  catch(e){console.error('me:',e);return send(res,500,{error:'Could not load your account.'})}
}
