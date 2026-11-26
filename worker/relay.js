const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const hash=async token=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)))).map(b=>b.toString(16).padStart(2,'0')).join('');
const token=()=>crypto.randomUUID()+crypto.randomUUID();
const validSeq=n=>Number.isSafeInteger(n)&&n>0;
export async function relay(request,env){
 const url=new URL(request.url),parts=url.pathname.split('/').filter(Boolean),now=Date.now();
 if(!url.pathname.startsWith('/api/coop/'))return null;
 if(request.method!=='POST')return json({error:'Use POST'},405);
 if(request.headers.get('Origin')&&request.headers.get('Origin')!==url.origin)return json({error:'Origin rejected'},403);
 let body;try{const raw=await request.text();if(raw.length>350000)return json({error:'Mission update too large'},413);body=JSON.parse(raw);}catch{return json({error:'Invalid JSON'},400);}
 if(!body||typeof body!=='object')return json({error:'Invalid request'},400);
 const db=env.DB;if(!db)return json({error:'Co-op storage unavailable'},503);
 if(parts.length===3&&parts[2]==='rooms'){
  const key=token(),code=Array.from(crypto.getRandomValues(new Uint8Array(8))).map(n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('');
  await db.prepare('DELETE FROM coop_rooms WHERE expires < ?').bind(now).run();
  await db.prepare('INSERT INTO coop_rooms (code,host_token,host_seen,expires) VALUES (?,?,?,?)').bind(code,await hash(key),now,now+7200000).run();
  return json({code,token:key,role:'host'},201);
 }
 const code=parts[3];if(!/^[A-Z2-9]{8}$/.test(code||''))return json({error:'Enter the eight-character room code'},400);
 let room=await db.prepare('SELECT * FROM coop_rooms WHERE code=?').bind(code).first();
 if(!room||room.expires<now)return json({error:'Room not found or expired'},404);
 if(now-room.host_seen>45000)return json({error:'Lion disconnected. Ask the host to create a new room.'},410);
 if(parts[4]==='join'){
  const key=token();const result=await db.prepare('UPDATE coop_rooms SET guest_token=?,guest_seen=? WHERE code=? AND guest_token IS NULL').bind(await hash(key),now,code).run();
  if(!result.meta.changes)return json({error:'This room already has two players'},409);
  return json({code,token:key,role:'guest'},201);
 }
 const key=await hash(request.headers.get('X-Coop-Token')||''),role=key===room.host_token?'host':key===room.guest_token?'guest':null;
 if(!role)return json({error:'Invalid room credentials'},403);
 if(parts[4]==='leave'){
  if(role==='host')await db.prepare('DELETE FROM coop_rooms WHERE code=?').bind(code).run();
  else await db.prepare("UPDATE coop_rooms SET guest_token=NULL,guest_state='{}',guest_actions='[]',guest_seq=0,guest_seen=0,ack=0 WHERE code=?").bind(code).run();
  return json({ok:true});
 }
 if(parts[4]!=='sync')return json({error:'Not found'},404);
 if(!validSeq(body.seq)||!body.state||typeof body.state!=='object'||Array.isArray(body.state))return json({error:'Invalid update'},400);
 if(role==='host'){
  if(!Number.isSafeInteger(body.ack)||body.ack<0)return json({error:'Invalid acknowledgement'},400);
  await db.prepare('UPDATE coop_rooms SET host_state=?,host_seq=?,ack=MAX(ack,?),host_seen=?,expires=? WHERE code=? AND host_seq < ?').bind(JSON.stringify(body.state),body.seq,body.ack,now,now+7200000,code,body.seq).run();
 }else{
  if(!Array.isArray(body.actions)||body.actions.length>80||body.actions.some(a=>!validSeq(a.seq)||!['fire','grenade','door','loot','drop','revive','treasure','retry'].includes(a.kind)))return json({error:'Invalid actions'},400);
  await db.prepare('UPDATE coop_rooms SET guest_state=?,guest_actions=?,guest_seq=?,guest_seen=? WHERE code=? AND guest_seq < ?').bind(JSON.stringify(body.state),JSON.stringify(body.actions),body.seq,now,code,body.seq).run();
 }
 room=await db.prepare('SELECT * FROM coop_rooms WHERE code=?').bind(code).first();
 if(!room)return json({error:'Room closed'},410);
 return json({state:JSON.parse(role==='host'?room.guest_state:room.host_state),actions:role==='host'?JSON.parse(room.guest_actions).filter(a=>a.seq>room.ack):[],ack:room.ack,connected:role==='host'?!!room.guest_token&&now-room.guest_seen<12000:now-room.host_seen<12000,peerId:role==='host'?room.guest_token?.slice(0,12):'host'});
}
