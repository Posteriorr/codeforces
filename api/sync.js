import { sqlClient, ensureSchema, send, checkMethod, checkOrigin, requireUser } from '../lib/server.js';
const lookup = new Map([["4-A", 1], ["71-A", 2], ["231-A", 3], ["282-A", 4], ["50-A", 5], ["158-A", 6], ["263-A", 7], ["266-A", 8], ["112-A", 9], ["339-A", 10], ["617-A", 11], ["546-A", 12], ["977-A", 13], ["116-A", 14], ["734-A", 15], ["110-A", 16], ["467-A", 17], ["520-A", 18], ["59-A", 19], ["266-B", 20], ["785-A", 21], ["791-A", 22], ["732-A", 23], ["427-A", 24], ["41-A", 25], ["136-A", 26], ["236-A", 27], ["405-A", 28], ["160-A", 29], ["271-A", 30], ["144-A", 31], ["151-A", 32], ["228-A", 33], ["469-A", 34], ["155-A", 35], ["61-A", 36], ["200-B", 37], ["275-A", 38], ["268-A", 39], ["381-A", 40], ["580-A", 41], ["230-A", 42], ["479-A", 43], ["1-A", 44], ["1352-A", 45], ["1328-A", 46], ["486-A", 47], ["499-A", 48], ["448-A", 49], ["344-A", 50], ["466-A", 51], ["490-A", 52], ["734-B", 53], ["339-B", 54], ["510-A", 55], ["58-A", 56], ["96-A", 57], ["131-A", 58], ["122-A", 59], ["337-A", 60], ["118-A", 61], ["580-B", 62], ["617-B", 63], ["676-A", 64], ["677-A", 65], ["699-A", 66], ["707-A", 67], ["709-A", 68], ["732-B", 69], ["750-A", 70], ["1352-B", 71], ["139-A", 72], ["451-A", 73], ["467-B", 74], ["474-A", 75], ["996-A", 76], ["977-B", 77], ["1030-A", 78], ["1005-B", 79], ["1352-C", 80], ["230-B", 81], ["520-B", 82], ["702-A", 83], ["777-A", 84], ["489-B", 85], ["492-B", 86], ["474-B", 87], ["706-B", 88], ["433-B", 89], ["459-B", 90], ["450-A", 91], ["5-A", 92], ["1399-C", 93], ["1411-B", 94], ["1490-A", 95], ["1490-B", 96], ["1367-C", 97], ["1472-D", 98], ["1520-C", 99], ["1560-C", 100], ["279-B", 101], ["474-C", 102], ["363-B", 103], ["371-C", 104], ["448-B", 105], ["16-B", 106], ["313-B", 107], ["433-A", 108], ["476-B", 109], ["479-B", 110], ["545-C", 111], ["580-C", 112], ["489-C", 113], ["466-C", 114], ["474-D", 115], ["706-C", 116], ["1367-D", 117], ["1520-D", 118], ["1520-E", 119], ["1611-C", 120], ["1702-C", 121], ["1791-D", 122], ["1850-D", 123], ["1862-C", 124], ["1873-E", 125], ["474-E", 126], ["580-D", 127], ["706-D", 128], ["977-C", 129], ["1114-C", 130], ["1201-C", 131], ["1249-C2", 132], ["1294-C", 133], ["1353-E", 134], ["1374-D", 135], ["1385-C", 136], ["1398-C", 137], ["1418-C", 138], ["1490-D", 139], ["1512-C", 140], ["1538-C", 141], ["1593-C", 142], ["1613-C", 143], ["1676-E", 144], ["1741-C", 145], ["1760-E", 146], ["1791-E", 147], ["1851-C", 148], ["1872-D", 149], ["1899-C", 150]]);
export default async function handler(req,res){
 if(!checkMethod(req,res,'POST')||!checkOrigin(req,res))return;
 try{
  const sql=sqlClient();await ensureSchema(sql);const u=await requireUser(req,res,sql);if(!u)return;
  const rows=await sql`SELECT cf_handle FROM cf_users WHERE id=${u.id}`;const handle=rows[0]?.cf_handle;
  if(!handle)return send(res,400,{error:'Save your Codeforces handle first.'});
  const accepted=new Set();let scanned=0,from=1;
  for(let page=0;page<5;page++){
   const url=`https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}&from=${from}&count=1000`;
   const response=await fetch(url,{headers:{'User-Agent':'CF150-Roadmap/1.0'}});
   if(!response.ok)return send(res,502,{error:'Codeforces is temporarily unavailable. Try again in a little while.'});
   const data=await response.json();if(data.status!=='OK')return send(res,400,{error:data.comment||'Could not read that Codeforces handle. Check it and try again.'});
   const batch=data.result||[];scanned+=batch.length;
   for(const sub of batch){if(sub.verdict==='OK'&&sub.problem?.contestId&&sub.problem?.index){const n=lookup.get(`${sub.problem.contestId}-${sub.problem.index}`);if(n)accepted.add(n)}}
   if(accepted.size===150||batch.length<1000)break;from+=1000;
  }
  for(const n of accepted)await sql`INSERT INTO cf_progress(user_id,problem_n,is_completed,source) VALUES(${u.id},${n},TRUE,'codeforces') ON CONFLICT(user_id,problem_n) DO UPDATE SET is_completed=TRUE,updated_at=NOW()`;
  const progress=await sql`SELECT problem_n FROM cf_progress WHERE user_id=${u.id} AND is_completed=TRUE ORDER BY problem_n`;
  return send(res,200,{completed:progress.map(r=>Number(r.problem_n)),matched:accepted.size,scanned});
 }catch(e){console.error('sync:',e);return send(res,500,{error:'Sync failed. Please try again.'})}
}
