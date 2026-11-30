import {seededRandom} from './layout.js';
import {departmentFor} from './departments.js';
// ---------- Gogo City military base (pure layout data) ----------
// The base is a walled compound 300 m across with Gogo Tower at its centre. Roads, buildings,
// zones and navigation nodes are plain data so the map, the AI and the tests share them.
export const BASE={x0:-150,x1:150,z0:-150,z1:160,gate:{x0:-9,x1:9,z:160},walk:{x0:-182,x1:182,z0:-182,z1:304},spawn:{x:0,z:282}};
export const ROADS=[[[0,158],[0,28]],[[-140,150],[140,150]],[[-140,120],[140,120]],[[-140,60],[140,60]],[[-140,28],[140,28]],[[-140,-40],[140,-40]],[[-140,-72],[140,-72]],[[-140,-140],[140,-140]],[[-140,150],[-140,-140]],[[140,150],[140,-140]],[[-75,150],[-75,-140]],[[75,150],[75,-140]],[[-30,28],[-30,-40]],[[30,28],[30,-40]]];
export const CITY_ROADS=[[[0,162],[0,304]],[[-178,172],[178,172]],[[-178,172],[-178,-178]],[[178,172],[178,-178]],[[-178,-178],[178,-178]]];
export const ZONES=[
 {name:'Main gate',x0:-40,x1:40,z0:140,z1:170},{name:'Barracks',x0:-140,x1:-75,z0:62,z1:150},{name:'Training yard',x0:-75,x1:-6,z0:62,z1:118},{name:'Armory bunker',x0:-75,x1:-6,z0:118,z1:150},
 {name:'Field hospital',x0:6,x1:75,z0:118,z1:150},{name:'Supply warehouse',x0:6,x1:75,z0:62,z1:118},{name:'Motor pool',x0:75,x1:140,z0:62,z1:150},
 {name:'Parade ground',x0:-75,x1:-6,z0:28,z1:62},{name:'Gun emplacements',x0:6,x1:75,z0:28,z1:62},{name:'West power station',x0:-140,x1:-75,z0:-40,z1:62},{name:'Radar station',x0:75,x1:140,z0:-40,z1:62},
 {name:'Tower plaza',x0:-75,x1:75,z0:-40,z1:28},{name:'Communications',x0:-140,x1:-75,z0:-140,z1:-40},{name:'Headquarters',x0:-75,x1:-6,z0:-140,z1:-40},{name:'Helipad',x0:6,x1:75,z0:-140,z1:-40},{name:'Fuel depot',x0:75,x1:140,z0:-140,z1:-40},
 {name:'Gogo City',x0:-999,x1:999,z0:160,z1:999}
];
// Enterable buildings: doors are [side, offset]; props are [kind, x, z, rot] relative to the centre.
const bunkRow=(z,rot,from,to)=>{const out=[];for(let x=from;x<=to;x+=4)out.push(['bunk',x,z,rot]);return out;};
export const BUILDINGS=[
 {id:'barracks-a',name:'BARRACKS A',x:-107,z:90,w:40,d:14,h:4.2,color:0x8c8a7a,doors:[['n',-17],['s',17]],props:[...bunkRow(-5.7,0,-13,13),...bunkRow(5.7,2,-13,13),['lockers',-17,5.5,2],['lockers',17,-5.5,0]]},
 {id:'barracks-b',name:'BARRACKS B',x:-107,z:135,w:40,d:10,h:4,color:0x8c8a7a,doors:[['n',-17],['n',17]],props:[...bunkRow(3.8,2,-13,13),['lockers',-8,-4.55,0],['lockers',-4,-4.55,0],['lockers',4,-4.55,0],['lockers',8,-4.55,0]]},
 {id:'armory',name:'ARMORY',x:-38,z:135,w:30,d:10,h:3.6,color:0x6f7469,doors:[['n',0]],props:[['weapon_rack',-10,4.5,2],['weapon_rack',-5,4.5,2],['weapon_rack',5,4.5,2],['weapon_rack',10,4.5,2],['crates',-12,-2,0],['crates',12,-2,0],['workbench',-9,-3.7,0]]},
 {id:'hospital',name:'FIELD HOSPITAL',x:38,z:135,w:26,d:10,h:3.4,color:0x6f8a62,tent:true,doors:[['n',0]],props:[['bed',-9,3.8,2],['bed',-5.5,3.8,2],['bed',5.5,3.8,2],['bed',9,3.8,2],['med_cabinet',-11.5,-4.2,0],['med_cabinet',11.5,-4.2,0],['stretcher',-9,-1.5,1]]},
 {id:'warehouse',name:'SUPPLY WAREHOUSE',x:38,z:90,w:34,d:20,h:5.5,color:0x7d7f76,doors:[['n',-10],['s',10]],props:[['shelf_supply',-16.5,-5,1],['shelf_supply',-16.5,0,1],['shelf_supply',-16.5,5,1],['shelf_supply',16.5,-5,3],['shelf_supply',16.5,0,3],['shelf_supply',16.5,5,3],['pallet',-8,5,0],['pallet',-3,6.5,0],['pallet',8,-5,0],['pallet',3,-6.5,0],['crates',-11,-6,0],['crates',11,6,0]]},
 {id:'garage',name:'MOTOR POOL GARAGE',x:107,z:135,w:36,d:14,h:5,color:0x7a7f80,doors:[['n',-10],['n',10]],props:[['workbench',-12,5.4,2],['workbench',0,5.4,2],['workbench',12,5.4,2],['tool_cart',-6,3,0],['tool_cart',6,3,0],['crates',-16,-5,0],['crates',16,-5,0]]},
 {id:'radar',name:'RADAR CONTROL',x:100,z:10,w:16,d:10,h:3.6,color:0x758792,doors:[['s',0]],props:[['console',-4,-4.4,0],['console',4,-4.4,0],['rack',-7.3,1,1],['workstation',5,3.5,2]]},
 {id:'hq',name:'BASE HEADQUARTERS',x:-38,z:-105,w:40,d:24,h:4.4,color:0x8a8476,doors:[['s',0]],partitions:{z:-2,openings:[-13.5,0,13.5],walls:[-7,7]},props:[['desk_exec',-13.5,-9.5,0],['safe',-17.5,-10,0],['map_table',0,-8,0],['console',0,-11,0],['desk_exec',13.5,-9.5,0],['cabinet',17.5,-6,3],['sofa',-15,10.5,2],['plant',-18.5,10.8,0],['plant',18.5,10.8,0],['statue',12,7,0],['filing',-18.6,2,1]]},
 {id:'comms',name:'COMMUNICATIONS',x:-107,z:-105,w:18,d:10,h:3.6,color:0x758792,doors:[['e',0]],props:[['console',-3,-4.4,0],['console',3,-4.4,0],['rack',-8.3,2,1],['rack',-5,4.4,2]]}
];
export const GENERATORS=[{id:'gen:0',name:'West power station',x:-112,z:-12},{id:'gen:1',name:'Radar station',x:112,z:-24},{id:'gen:2',name:'Fuel depot',x:100,z:-112}];
export const TOWER_BLOCK={x0:-17.5,x1:17.5,z0:-19,z1:13};
export const WATCHTOWERS=[[-145,155],[145,155],[-145,-145],[145,-145],[-145,5],[145,5]];
export function zoneAt(x,z){return ZONES.find(o=>x>=o.x0&&x<=o.x1&&z>=o.z0&&z<=o.z1)?.name||'Gogo City';}
export function insideBuilding(x,z,pad=0){return BUILDINGS.find(b=>Math.abs(x-b.x)<=b.w/2+pad&&Math.abs(z-b.z)<=b.d/2+pad)||null;}
export function doorPoint(b,[side,offset],out){const n=side==='n'?[0,-1]:side==='s'?[0,1]:side==='e'?[1,0]:[-1,0],along=side==='n'||side==='s';const x=b.x+(along?offset:n[0]*b.w/2),z=b.z+(along?n[1]*b.d/2:offset);return{x:x+n[0]*out,z:z+n[1]*out};}
export function outdoorLayout(seed){
 const rand=seededRandom(seed),rooms=[],links=[],keyed=new Map();
 const node=(x,z,tag='road')=>{const k=Math.round(x)+','+Math.round(z);if(keyed.has(k))return keyed.get(k);const r={id:rooms.length,x,y:0,z,tag};rooms.push(r);keyed.set(k,r.id);return r.id;};
 const link=(a,b)=>{if(a!==b&&!links.some(([p,q])=>(p===a&&q===b)||(p===b&&q===a)))links.push([a,b]);};
 // Road graph: every road is split at intersections and roughly every 24 m.
 for(const [[x0,z0],[x1,z1]]of ROADS){const cuts=new Set([0,1]);for(const [[a0,b0],[a1,b1]]of ROADS){if(x0===x1&&b0===b1){const t=(b0-z0)/(z1-z0);if(t>=0&&t<=1&&x0>=Math.min(a0,a1)&&x0<=Math.max(a0,a1))cuts.add(+t.toFixed(4));}if(z0===z1&&a0===a1){const t=(a0-x0)/(x1-x0);if(t>=0&&t<=1&&z0>=Math.min(b0,b1)&&z0<=Math.max(b0,b1))cuts.add(+t.toFixed(4));}}
  const len=Math.hypot(x1-x0,z1-z0);for(let t=24;t<len;t+=24)cuts.add(+(t/len).toFixed(4));const ts=[...cuts].sort((a,b)=>a-b);let prev=null;for(const t of ts){const id=node(x0+(x1-x0)*t,z0+(z1-z0)*t);if(prev!==null)link(prev,id);prev=id;}}
 const nearestRoad=(x,z)=>rooms.filter(r=>r.tag==='road').sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0].id;
 // Buildings: an outside node at each door and an inside node behind it, joined through the door.
 const buildings=BUILDINGS.map(b=>{const inside=node(b.x,b.z+(b.partitions?6:0),'inside');const doors=b.doors.map(d=>{const out=doorPoint(b,d,2.4),inn=doorPoint(b,d,-2.4),o=node(out.x,out.z,'door'),i=node(inn.x,inn.z,'inside');link(o,i);link(i,inside);link(o,nearestRoad(out.x,out.z));return{side:d[0],offset:d[1]};});
  if(b.partitions)for(const x of b.partitions.openings){const front=node(b.x+x,b.z+b.partitions.z+2.5,'inside'),room=node(b.x+x,b.z+b.partitions.z-5,'inside');link(inside,front);link(front,room);}
  return{...b,doors:b.doors};});
 const yard=(x,z)=>{const id=node(x,z,'yard');link(id,nearestRoad(x,z));return id;};
 const yards={gate:yard(0,142),training:yard(-38,90),motor:yard(102,92),power:yard(-107,6),radar:yard(112,-8),hq:yard(-38,-80),helipad:yard(38,-92),fuel:yard(100,-92),comms:yard(-107,-86),parade:yard(-40,44),guns:yard(40,44),plazaW:yard(-50,-6),plazaE:yard(50,-6),plazaFront:yard(0,20)};
 const room=id=>id;
 const groups=[
  {id:'gate',room:yards.gate,count:3},{id:'barracks',room:yard(-107,112),count:2},{id:'training',room:yards.training,count:2},{id:'warehouse',room:yards.motor===null?0:yard(38,72),count:2},
  {id:'motor',room:yards.motor,count:2},{id:'power',room:yards.power,count:3},{id:'radar',room:yards.radar,count:3},{id:'hq',room:yards.hq,count:2},{id:'fuel',room:yards.fuel,count:3},{id:'plaza',room:yards.plazaFront,count:2}
 ].map(g=>({...g,count:g.count+(rand()<.35?1:0),stairs:false}));
 groups.push({id:'sentries',room:yards.gate,count:4,stairs:false,stationary:true,posts:[[-145,155],[145,155],[-145,-145],[145,-145]].map(([x,z])=>({x:x+(x<0?1:-1)*.6,z:z+(z<0?1:-1)*.6,y:6.23,tower:{x,z}}))});
 const loot=[{id:'approach-potion',type:'potions',x:-3,z:276},{id:'approach-grenade',type:'grenades',x:3,z:275},{id:'gate-potion',type:'potions',x:-14,z:150},
  {id:'armory-weapon',type:'weapon',weapon:'smg',x:-38,z:137.5,quantity:1},{id:'armory-ammo',type:'ammo',quantity:24,x:-33,z:136},{id:'armory-grenades',type:'grenades',x:-43,z:136},
  {id:'hospital-potion-1',type:'potions',x:34,z:136},{id:'hospital-potion-2',type:'potions',x:42,z:136},{id:'hospital-armor',type:'armor',quantity:25,x:38,z:133},
  {id:'warehouse-ammo-1',type:'ammo',quantity:24,x:33,z:88},{id:'warehouse-ammo-2',type:'ammo',quantity:24,x:43,z:92},{id:'warehouse-grenades',type:'grenades',x:38,z:96},
  {id:'garage-grenades',type:'grenades',x:107,z:133},{id:'hq-coins-1',type:'coins',quantity:40,x:-51.5,z:-112},{id:'hq-coins-2',type:'coins',quantity:40,x:-24.5,z:-112},{id:'hq-armor',type:'armor',quantity:25,x:-38,z:-110},
  {id:'comms-coins',type:'coins',quantity:20,x:-107,z:-105},{id:'radar-coins',type:'coins',quantity:20,x:100,z:11}];
 for(const [i,id]of [yards.training,yards.parade,yards.guns,yards.helipad,yards.power,yards.plazaW,yards.plazaE,yards.motor,yards.fuel,yards.comms].entries()){const r=rooms[id];loot.push({id:'base-coins-'+i,type:'coins',quantity:10+(i%4)*4,x:r.x+1.2,z:r.z+1.6});if(i%2===0)loot.push({id:'base-ammo-'+i,type:'ammo',quantity:24,x:r.x-1.4,z:r.z+1.2});}
 // Extra pickups: coins along the roads, a stash in every building, and potions/armor in the yards.
 const roads=rooms.filter(r=>r.tag==='road');roads.forEach((r,i)=>{if(i%4===0&&Math.abs(r.z)<150&&!(Math.abs(r.x)<20&&r.z<20&&r.z>-30))loot.push({id:'road-coins-'+i,type:'coins',quantity:6+(i%5)*2,x:r.x+2.6,z:r.z+2.6});});
 for(const b of BUILDINGS){const cz=b.z+(b.partitions?5:0);loot.push({id:b.id+'-coins-a',type:'coins',quantity:15,x:b.x-1.6,z:cz},{id:b.id+'-coins-b',type:'coins',quantity:15,x:b.x+1.6,z:cz},{id:b.id+'-potion',type:'potions',x:b.x,z:cz+1.4});}
 for(const [i,id]of Object.values(yards).entries()){const r=rooms[id];loot.push({id:'yard-potion-'+i,type:'potions',x:r.x+1.6,z:r.z-1.4});if(i%3===0)loot.push({id:'yard-armor-'+i,type:'armor',quantity:25,x:r.x-1.6,z:r.z-1.6});}
 const barrels=[[118,100],[121,98],[96,84],[-118,-2],[-100,-20],[120,-96],[122,-102],[86,-128],[44,98],[-60,96]].map(([x,z])=>({x,z}));
 return{outdoor:true,rooms,links,groups,edges:[],facade:[],props:[],loot,barrels,buildings,roads:ROADS,cityRoads:CITY_ROADS,roadWidth:9,zones:ZONES,generators:GENERATORS,department:departmentFor(11),speakers:[[0,100],[-75,20],[75,20],[0,-60],[-107,60],[107,60]]};
}
export function outdoorNavigation(layout){
 const nodes=new Map(layout.rooms.map(r=>['r'+r.id,{...r,id:'r'+r.id}])),links=new Map([...nodes.keys()].map(k=>[k,new Set()]));
 for(const [a,b]of layout.links){links.get('r'+a).add('r'+b);links.get('r'+b).add('r'+a);}
 function nearest(p){let id='r0',best=Infinity;for(const n of nodes.values()){const d=(p.x-n.x)**2+(p.z-n.z)**2+(insideBuilding(p.x,p.z)&&n.tag!=='inside'?400:0);if(d<best){best=d;id=n.id;}}return id;}
 // Dijkstra by distance over the waypoint graph.
 function route(from,to){const a=typeof from==='string'?from:nearest(from),b=typeof to==='string'?to:nearest(to);if(!nodes.has(a)||!nodes.has(b))return[];const dist=new Map([[a,0]]),prev=new Map(),open=new Set([a]);
  while(open.size){let at=null,best=Infinity;for(const k of open){const d=dist.get(k);if(d<best){best=d;at=k;}}open.delete(at);if(at===b)break;const p=nodes.get(at);for(const n of links.get(at)){const q=nodes.get(n),d=best+Math.hypot(p.x-q.x,p.z-q.z);if(d<(dist.get(n)??Infinity)){dist.set(n,d);prev.set(n,at);open.add(n);}}}
  if(!dist.has(b))return[];const out=[];for(let n=b;n!==undefined;n=prev.get(n))out.unshift(nodes.get(n));return out;}
 return{nodes,links,nearest,route};
}
