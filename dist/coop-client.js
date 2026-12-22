// Co-op networking. The host simulates the world; the guest sends commands and receives snapshots.
// Default transport: a direct WebRTC data channel between the two browsers (PeerJS). It needs no
// game server or database, so it works on Vercel or any static host. The room code is the host's
// peer ID on the public PeerJS broker. Add ?relay to the URL to use the original HTTP relay
// (npm run dev / Cloudflare Worker with D1) instead. ?peerserver=host:port points at a self-hosted
// PeerJS server (used by the local tests).
const CODE_CHARS='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',PREFIX='gogo-tower-v2-',TICK=150;
const randomCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>CODE_CHARS[n%32]).join('');
// PeerJS's built-in TURN hosts no longer exist, so supply our own list. /api/ice adds a TURN relay
// when the deployment has one configured (see README); static hosts simply use STUN.
const STUN=[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302','stun:stun.cloudflare.com:3478']}];
async function iceServers(){try{const r=await fetch('/api/ice',{signal:AbortSignal.timeout(5000)});if(!r.ok)return STUN;const extra=(await r.json()).iceServers;return Array.isArray(extra)?[...STUN,...extra]:STUN;}catch{return STUN;}}
let peerLibrary=null;
function loadPeer(){if(window.Peer)return Promise.resolve(window.Peer);return peerLibrary??=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='vendor/peerjs.min.js';s.onload=()=>window.Peer?resolve(window.Peer):reject(new Error('The multiplayer library failed to load.'));s.onerror=()=>{peerLibrary=null;reject(new Error('The multiplayer library failed to load. Check your connection.'));};document.head.append(s);});}
const withTimeout=(promise,ms,message)=>Promise.race([promise,new Promise((_,reject)=>setTimeout(()=>reject(new Error(message)),ms))]);

class PeerClient{
 constructor({capture,receive,status}){Object.assign(this,{capture,receive,status,role:null,code:'',seq:0,command:0,ack:0,pending:[],timer:null,stopped:true,peer:null,conn:null,lastSeen:0});}
 async open(code){
  const [Peer,ice]=await Promise.all([loadPeer(),iceServers()]);this.role=code?'guest':'host';this.seq=this.command=this.ack=0;this.pending=[];
  const server=new URLSearchParams(location.search).get('peerserver'),options={debug:0,config:{iceServers:ice},...(server?{host:server.split(':')[0],port:Number(server.split(':')[1]||9000),path:'/',secure:false}:{})};
  const makePeer=id=>new Promise((resolve,reject)=>{const peer=id?new Peer(id,options):new Peer(options);peer.once('open',()=>resolve(peer));peer.once('error',e=>{peer.destroy();reject(e);});});
  if(this.role==='host'){
   for(let attempt=0;attempt<4&&!this.peer;attempt++){const candidate=randomCode();try{this.peer=await withTimeout(makePeer(PREFIX+candidate),12000,'Could not reach the multiplayer service. Check your connection and try again.');this.code=candidate;}catch(e){if(e.type!=='unavailable-id')throw friendly(e);}}
   if(!this.peer)throw new Error('Could not create a room. Try again.');
   this.peer.on('connection',conn=>{if(this.conn?.open&&Date.now()-this.lastSeen<6000){conn.on('open',()=>{conn.send({type:'full'});setTimeout(()=>conn.close(),400);});return;}
    // The previous guest went silent (lost network, crashed tab): let them back in.
    const stale=this.conn;this.attach(conn);try{stale?.close();}catch{}});
  }else{
   this.code=code;this.peer=await withTimeout(makePeer(null),12000,'Could not reach the multiplayer service. Check your connection and try again.');
   const conn=this.peer.connect(PREFIX+code,{reliable:true});
   await withTimeout(new Promise((resolve,reject)=>{conn.once('open',resolve);this.peer.once('error',e=>reject(friendly(e)));conn.once('error',e=>reject(friendly(e)));}),20000,'Could not reach that room. Check the code, and make sure the host’s game is still open.').catch(e=>{const answered=!!conn.peerConnection?.remoteDescription;this.peer.destroy();this.peer=null;throw answered?friendly({type:'negotiation-failed'}):e;});
   this.attach(conn);
  }
  this.peer.on('disconnected',()=>{if(!this.stopped&&!this.peer.destroyed)this.peer.reconnect();});
  this.peer.on('error',()=>{});
  this.stopped=false;this.lastSeen=Date.now();return{code:this.code,role:this.role};
 }
 attach(conn){this.conn=conn;conn.on('data',m=>this.onData(conn,m));conn.on('close',()=>{if(this.conn!==conn)return;this.conn=null;if(!this.stopped)this.status(this.role==='guest'?'closed':'waiting');});conn.on('error',()=>{});}
 onData(conn,m){
  if(this.stopped||!m||typeof m!=='object')return;
  if(m.type==='full'){this.status('closed');this.close();return;}
  if(m.type==='bye'&&conn===this.conn){this.conn=null;try{conn.close();}catch{}this.status(this.role==='guest'?'closed':'waiting');return;}
  if(m.type!=='sync'||conn!==this.conn)return;this.lastSeen=Date.now();
  if(this.role==='host')this.receive({connected:true,peerId:conn.peer,state:m.state||{},actions:Array.isArray(m.actions)?m.actions.filter(a=>a&&Number.isInteger(a.seq)).slice(0,120):[]});
  else{const ack=Number(m.ack)||0;this.pending=this.pending.filter(a=>a.seq>ack);this.receive({connected:true,state:m.state||{},ack});}
 }
 start(){this.tick();}
 send(kind,data={}){if(this.pending.length>=80){this.status('Connection busy — wait for synchronization');return false;}this.pending.push({...data,kind,seq:++this.command});return true;}
 tick(){
  if(this.stopped)return;
  try{const open=!!this.conn?.open;if(open){const state=this.capture();this.conn.send(this.role==='host'?{type:'sync',seq:++this.seq,state,ack:this.ack}:{type:'sync',seq:++this.seq,state,actions:this.pending});}
   const fresh=Date.now()-this.lastSeen<6000;this.status(open?(fresh?'connected':'reconnecting'):this.role==='host'?'waiting':'closed');}
  catch(e){console.warn('co-op sync',e);this.status('reconnecting');}
  if(!this.stopped)this.timer=setTimeout(()=>this.tick(),TICK);
 }
 close(){if(this.stopped&&!this.peer)return;this.stopped=true;clearTimeout(this.timer);try{if(this.conn?.open)this.conn.send({type:'bye'});}catch{}const conn=this.conn,peer=this.peer;setTimeout(()=>{try{conn?.close();}catch{}try{peer?.destroy();}catch{}},150);this.conn=null;this.peer=null;this.role=null;this.pending=[];}
}
function friendly(e){if(e?.type==='negotiation-failed'||e?.type==='webrtc')return new Error('Found the room, but your two networks blocked a direct connection. Try the same Wi-Fi, a phone hotspot, or turning off any VPN.');if(e?.type==='peer-unavailable')return new Error('No room with that code is open. Check the code with your friend.');if(e?.type==='network'||e?.type==='server-error'||e?.type==='socket-error')return new Error('Could not reach the multiplayer service. Check your connection and try again.');if(e?.type==='browser-incompatible')return new Error('This browser does not support peer-to-peer play.');return e instanceof Error?e:new Error('Connection failed.');}

// Original same-origin HTTP relay (local server or Cloudflare Worker with a D1 database).
class RelayClient {
 constructor({capture,receive,status}){Object.assign(this,{capture,receive,status,role:null,code:'',token:'',seq:0,command:0,ack:0,pending:[],timer:null,stopped:true,lastOK:0});}
 async rpc(path,data={},authenticated=true){const response=await fetch('/api/coop/'+path,{method:'POST',headers:{'Content-Type':'application/json',...(authenticated?{'X-Coop-Token':this.token}:{})},body:JSON.stringify(data),signal:AbortSignal.timeout(6000)});const value=await response.json();if(!response.ok){const error=new Error(value.error||'Connection failed');error.status=response.status;throw error;}return value;}
 async open(code){const result=await this.rpc(code?'rooms/'+code+'/join':'rooms',{},false);Object.assign(this,result);this.seq=0;this.command=0;this.ack=0;this.pending=[];this.stopped=false;this.lastOK=Date.now();return result;}
 start(){this.tick();}
 send(kind,data={}){if(this.pending.length>=80){this.status('Connection busy — wait for synchronization');return false;}this.pending.push({...data,kind,seq:++this.command});return true;}
 async tick(){if(this.stopped)return;try{const result=await this.rpc('rooms/'+this.code+'/sync',{seq:++this.seq,state:this.capture(),ack:this.ack,actions:this.pending});if(this.stopped)return;this.lastOK=Date.now();if(this.role==='guest')this.pending=this.pending.filter(a=>a.seq>result.ack);this.receive(result);this.status(result.connected?'connected':'waiting');}catch(error){if(this.stopped)return;this.status(error.status===410||error.status===404?'closed':Date.now()-this.lastOK>12000?'disconnected':'reconnecting');}if(!this.stopped)this.timer=setTimeout(()=>this.tick(),220);}
 close(){if(this.stopped)return;this.stopped=true;clearTimeout(this.timer);this.rpc('rooms/'+this.code+'/leave').catch(()=>{});this.role=null;this.pending=[];}
}
// Tell the partner straight away when this tab closes.
const live=new Set();if(typeof window!=='undefined')window.addEventListener('pagehide',()=>{for(const c of live)c.close();});
export const COOP_TRANSPORT=typeof location!=='undefined'&&new URLSearchParams(location.search).has('relay')?'relay':'peer';
export class CoopClient{constructor(options){const client=COOP_TRANSPORT==='relay'?new RelayClient(options):new PeerClient(options);live.add(client);return client;}}
