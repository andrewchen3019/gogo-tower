import {ROOM_TYPES,departmentFor} from './departments.js';
// Deterministic geometry and navigation; a new run supplies a fresh random seed.
export const COLS=6, ROWS=5, CELL=8, WIDTH=48, DEPTH=40;
export const ENTRY=24, STAIR_ROOM=5;
export function seededRandom(seed){let a=seed>>>0;return()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
export function center(id){return{x:(id%COLS)*CELL-WIDTH/2+CELL/2,y:0,z:Math.floor(id/COLS)*CELL-DEPTH/2+CELL/2};}
export function roomAt(x,z){if(x< -24||x>=24||z< -20||z>=20)return null;return Math.floor((z+20)/8)*COLS+Math.floor((x+24)/8);}
export const STAIR_NODES=[{id:'s0',x:18,y:0,z:-19},{id:'s1',x:18,y:1.35,z:-25.5},{id:'s2',x:18,y:2.7,z:-31.5},{id:'s3',x:22,y:2.7,z:-31.5},{id:'s4',x:22,y:4.05,z:-25.5},{id:'s5',x:22,y:5.4,z:-19.5}];
export function floorHeight(x,z){
 if(x>=16.3&&x<=23.7&&z<=-20&&z>=-33.5){
  if(z<=-30)return 2.7;
  if(x<19.7)return Math.max(0,Math.min(2.7,(-z-21)*.3));
  if(x>20.3)return 2.7+Math.max(0,Math.min(2.7,(z+30)*.3));
  return z>=-21?0:null;
 }
 if(x>=20.3&&x<=23.7&&z>=-21&&z<=-18.5)return 5.4;
 if(x>=-24&&x<=24&&z>=-20&&z<=20)return 0;
 return null;
}
// Pick the correct walkable surface when the upper landing overlaps the ground floor.
export function supportHeight(x,z,currentY=0){const h=floorHeight(x,z);if(x>=20.3&&x<=23.7&&z>=-20&&z<=-18.5&&currentY<3)return 0;return h;}
export function generateLayout(floor,seed){
 const department=departmentFor(Math.max(1,floor));
 const rand=seededRandom((seed^Math.imul(floor,0x9e3779b1))>>>0),integer=(a,b)=>a+Math.floor(rand()*(b-a+1));
 const types=[...ROOM_TYPES];for(let i=types.length-1;i>0;i--){const j=integer(0,i);[types[i],types[j]]=[types[j],types[i]];}
 const place=(type,id)=>{const at=types.indexOf(type);[types[id],types[at]]=[types[at],types[id]];};place('reception',ENTRY);place(floor===100?'vault':'security',STAIR_ROOM);
 const rooms=Array.from({length:30},(_,id)=>({id,...center(id),type:types[id],style:integer(0,7),rotation:integer(0,3),accent:department.accent,variant:integer(0,9999)}));
 const edges=[];for(let id=0;id<30;id++){const c=id%6,r=Math.floor(id/6);if(c<5)edges.push({id:`${id}-${id+1}`,a:id,b:id+1,x:center(id).x+4,z:center(id).z,axis:'z',type:'wall'});if(r<4)edges.push({id:`${id}-${id+6}`,a:id,b:id+6,x:center(id).x,z:center(id).z+4,axis:'x',type:'wall'});}
 const seen=new Set([ENTRY]),stack=[ENTRY];while(stack.length){const at=stack[stack.length-1],options=edges.filter(e=>(e.a===at&&!seen.has(e.b))||(e.b===at&&!seen.has(e.a)));if(!options.length){stack.pop();continue;}const edge=options[integer(0,options.length-1)],next=edge.a===at?edge.b:edge.a;edge.type=rand()<.68?'door':'open';seen.add(next);stack.push(next);}
 for(const e of edges)if(e.type==='wall'&&rand()<department.loops)e.type=rand()<.5?'door':'open';
 edges.find(e=>e.id==='18-24').type='open';edges.find(e=>e.id==='24-25').type='door';
 const safeRooms=new Set([ENTRY,18,25]);const candidates=rooms.filter(r=>!safeRooms.has(r.id)&&r.id!==STAIR_ROOM);
 const groups=[];const groupCount=integer(3,4)+Math.floor(Math.min(80,floor)/40);const available=[...candidates];
 for(let i=0;i<groupCount;i++){const r=available.splice(integer(0,available.length-1),1)[0];groups.push({id:i,room:r.id,count:integer(2,floor<40?3:4),stairs:false});}
 groups.push({id:groups.length,room:STAIR_ROOM,count:integer(1,3),stairs:true});
 const loot=[{id:'entry-potion',type:'potions',x:-21.8,z:17.8},{id:'entry-grenades',type:'grenades',x:-21.8,z:14.5}];
 for(let i=0;i<9;i++){const room=rooms[integer(0,29)];loot.push({id:'loot-'+i,type:i%3===0?'grenades':'potions',x:room.x+(rand()<.5?-.8:.8),z:room.z+(rand()<.5?-.8:.8)});}
 return{floor,seed,department,rooms,edges,groups,loot};
}
export function createNavigation(layout){
 const nodes=new Map(),links=new Map();function add(node){nodes.set(node.id,node);links.set(node.id,new Set());}function link(a,b){links.get(a).add(b);links.get(b).add(a);}
 for(const r of layout.rooms)add({...r,id:'r'+r.id});for(const s of STAIR_NODES)add({...s});
 function passage(e,x=e.x,z=e.z){const id='p'+e.id;if(nodes.has(id))return;add({id,x,y:0,z,edge:e});link('r'+e.a,id);link(id,'r'+e.b);}
 for(const e of layout.edges)if(e.type!=='wall')passage(e);link('r5','s0');for(let i=0;i<5;i++)link('s'+i,'s'+(i+1));
 function nearest(p){const room=roomAt(p.x,p.z);if(room!==null&&p.y<1.5)return'r'+room;let best=null,d=Infinity;for(const [id,n]of nodes){const dist=(p.x-n.x)**2+(p.z-n.z)**2+((p.y||0)-n.y)**2*5;if(dist<d){best=id;d=dist;}}return best;}
 function route(from,to){const a=typeof from==='string'?from:nearest(from),b=typeof to==='string'?to:nearest(to);if(!nodes.has(a)||!nodes.has(b))return[];const q=[a],prev=new Map([[a,null]]);for(let i=0;i<q.length;i++){const at=q[i];if(at===b)break;for(const n of links.get(at))if(!prev.has(n)){prev.set(n,at);q.push(n);}}if(!prev.has(b))return[];const result=[];for(let p=b;p!==null;p=prev.get(p))result.unshift(nodes.get(p));return result;}
 return{nodes,links,route,nearest,passage};
}
