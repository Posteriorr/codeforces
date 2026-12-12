import { sqlClient, ensureSchema, send, readBody, checkOrigin, requireUser } from '../lib/server.js';
export default async function handler(req, res) {
  try {
    const sql=sqlClient(); await ensureSchema(sql); const u=await requireUser(req,res,sql); if(!u)return;
    if(req.method==='GET') { const rows=await sql`SELECT problem_n FROM cf_progress WHERE user_id=${u.id} AND is_completed=TRUE ORDER BY problem_n`; return send(res,200,{completed:rows.map(r=>Number(r.problem_n))}); }
    if(req.method==='POST') {
      if(!checkOrigin(req,res))return; const {problemN,completed}=readBody(req); const n=Number(problemN);
      if(!Number.isInteger(n)||n<1||n>150||typeof completed!=='boolean')return send(res,400,{error:'Invalid problem update.'});
      if(completed) await sql`INSERT INTO cf_progress(user_id,problem_n,is_completed,source) VALUES(${u.id},${n},TRUE,'manual') ON CONFLICT(user_id,problem_n) DO UPDATE SET is_completed=TRUE,source=CASE WHEN cf_progress.source='codeforces' THEN 'codeforces' ELSE 'manual' END,updated_at=NOW()`;
      else await sql`DELETE FROM cf_progress WHERE user_id=${u.id} AND problem_n=${n}`;
      return send(res,200,{ok:true});
    }
    return send(res,405,{error:'Method not allowed.'});
  }catch(e){console.error('progress:',e);return send(res,500,{error:'Could not update progress.'})}
}
