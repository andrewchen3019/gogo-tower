// Vercel function: returns short-lived TURN credentials so co-op also works between networks that
// block direct peer-to-peer connections. Set TURN_KEY_ID and TURN_KEY_API_TOKEN (Cloudflare Realtime
// TURN) in the Vercel project. Without them the game connects directly, using STUN only.
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(){
 const id=process.env.TURN_KEY_ID,token=process.env.TURN_KEY_API_TOKEN;
 if(!id||!token)return json({iceServers:[]});
 try{
  const response=await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(id)}/credentials/generate-ice-servers`,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({ttl:14400}),signal:AbortSignal.timeout(4000)});
  if(!response.ok)throw new Error('TURN service answered '+response.status);
  const {iceServers}=await response.json();
  return json({iceServers:[iceServers].flat().filter(Boolean)});
 }catch(error){console.error('TURN credentials failed:',error.message);return json({iceServers:[]},502);}
}
