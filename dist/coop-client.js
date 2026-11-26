// The host simulates the world; commands and snapshots travel over a same-origin room relay.
export class CoopClient {
 constructor({capture,receive,status}){Object.assign(this,{capture,receive,status,role:null,code:'',token:'',seq:0,command:0,ack:0,pending:[],timer:null,stopped:true,lastOK:0});}
 async rpc(path,data={},authenticated=true){const response=await fetch('/api/coop/'+path,{method:'POST',headers:{'Content-Type':'application/json',...(authenticated?{'X-Coop-Token':this.token}:{})},body:JSON.stringify(data),signal:AbortSignal.timeout(6000)});const value=await response.json();if(!response.ok){const error=new Error(value.error||'Connection failed');error.status=response.status;throw error;}return value;}
 async open(code){const result=await this.rpc(code?'rooms/'+code+'/join':'rooms',{},false);Object.assign(this,result);this.seq=0;this.command=0;this.ack=0;this.pending=[];this.stopped=false;this.lastOK=Date.now();return result;}
 start(){this.tick();}
 send(kind,data={}){if(this.pending.length>=80){this.status('Connection busy — wait for synchronization');return false;}this.pending.push({...data,kind,seq:++this.command});return true;}
 async tick(){if(this.stopped)return;try{const result=await this.rpc('rooms/'+this.code+'/sync',{seq:++this.seq,state:this.capture(),ack:this.ack,actions:this.pending});if(this.stopped)return;this.lastOK=Date.now();if(this.role==='guest')this.pending=this.pending.filter(a=>a.seq>result.ack);this.receive(result);this.status(result.connected?'connected':'waiting');}catch(error){if(this.stopped)return;this.status(error.status===410||error.status===404?'closed':Date.now()-this.lastOK>12000?'disconnected':'reconnecting');}if(!this.stopped)this.timer=setTimeout(()=>this.tick(),220);}
 close(){if(this.stopped)return;this.stopped=true;clearTimeout(this.timer);this.rpc('rooms/'+this.code+'/leave').catch(()=>{});this.role=null;this.pending=[];}
}
