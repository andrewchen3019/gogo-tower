import {ROOM_TYPES,SIZE_CLASS,departmentFor} from './departments.js';
import {PROPS,RECIPES,partsOf} from './furnish.js';
// Deterministic floor plans on a 4 m grid. Each floor picks a different plan archetype
// (corridor spine, ring, comb, atrium, open plan ...), then carves rooms of varied size and
// shape, connects them with doors and archways, and furnishes them with solid props.
export const CELL=4,COLS=12,ROWS=10,WIDTH=48,DEPTH=40,STOREY=5.4,ROOF=9.8,CEILING=4.42;
export function seededRandom(seed){let a=seed>>>0;return()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
export const cellX=c=>-WIDTH/2+CELL*(c+.5),cellZ=r=>-DEPTH/2+CELL*(r+.5);
export function cellOf(x,z){if(x< -24||x>=24||z< -20||z>=20)return null;return{c:Math.floor((x+24)/CELL),r:Math.floor((z+20)/CELL)};}
export function insideFootprint(x,z){return x>=-24&&x<=24&&z>=-20&&z<=20;}
// One express elevator shaft runs the full height of the tower outside the north-west corner,
// where no stair tower can attach. Its door is in the north facade at x = -22.
export const ELEVATOR={x:-22,z:-21.7,x0:-23.7,x1:-20.3,z0:-23.4,z1:-20,door:{x:-22,z:-20},floor:0,ceiling:3};
export function insideElevator(x,z){return x>=ELEVATOR.x0&&x<=ELEVATOR.x1&&z>=ELEVATOR.z0&&z<-20;}

// ---------- Stair towers ----------
// Stair towers are attached outside the facade. Tower N rises from floor N to floor N+1, so the
// tower you climb on one floor is the same tower you arrive in on the next.
export const SLOTS=(()=>{const s=[];for(const x of [-16,-8,0,8,16]){s.push({side:'n',x,z:-20,nx:0,nz:-1});if(x!==0)s.push({side:'s',x,z:20,nx:0,nz:1});}for(const z of [-12,-4,4,12]){s.push({side:'e',x:24,z,nx:1,nz:0});s.push({side:'w',x:-24,z,nx:-1,nz:0});}return s.map((v,i)=>({...v,id:i,tx:-v.nz,tz:v.nx}));})();
const DEPARTURE=[];
{let prev={side:'s',x:0,z:20};for(let f=1;f<=99;f++){const rand=seededRandom(0x51ab+f*7919);const options=SLOTS.filter(s=>!(s.side===prev.side&&Math.hypot(s.x-prev.x,s.z-prev.z)<16));const other=options.filter(s=>s.side!==prev.side);const list=rand()<.75?other:options;const s=list[Math.floor(rand()*list.length)];DEPARTURE[f]=s;prev=s;}}
export const departureSlot=f=>f>=1&&f<=99?DEPARTURE[f]:null;
export const arrivalSlot=f=>f>=2&&f<=100?DEPARTURE[f-1]:null;
export function toLocal(slot,x,z){const dx=x-slot.x,dz=z-slot.z;return{u:dx*slot.tx+dz*slot.tz,w:dx*slot.nx+dz*slot.nz};}
export function toWorld(slot,u,w){return{x:slot.x+slot.tx*u+slot.nx*w,z:slot.z+slot.tz*u+slot.nz*w};}
export const TOWER={half:4,depth:14.8,landing:2.4,run:9,rise:2.7};
export function insideTower(u,w){return u>=-4&&u<=4&&w>=0&&w<=14.8;}
// Walking surface inside a tower, relative to the tower's own base.
export function towerHeight(u,w,feet=0){
 if(!insideTower(u,w))return null;
 if(w<=2.4)return feet>=2.6?STOREY:0;
 if(w>=11.4)return 2.7;
 if(u<=-.3)return (w-2.4)*.3;
 if(u>=.3)return STOREY-(w-2.4)*.3;
 return null;
}
export function towerCeiling(u,w,feet=0){if(!insideTower(u,w))return null;return w<=2.4&&feet<2.6?5.1:ROOF;}
// Patrol / navigation chain: 0 is the floor side of the lower door, 7 the floor side of the upper door.
export function towerNodes(slot,offset=0){return [[-2,-1.3,0],[-2,1.3,0],[-2,6.9,1.35],[-2,12.9,2.7],[2,12.9,2.7],[2,6.9,4.05],[2,1.3,5.4],[2,-1.3,5.4]].map(([u,w,y],i)=>({...toWorld(slot,u,w),y:y+offset,i}));}
export function layoutTowers(layout){const t=[];if(layout.departure)t.push({role:'departure',slot:layout.departure,offset:0});if(layout.arrival)t.push({role:'arrival',slot:layout.arrival,offset:-STOREY});return t;}
// Surface heights of the whole interior: the floor plate plus any attached towers.
export function supportHeight(x,z,currentY=0,towers=[]){
 for(const t of towers){const l=toLocal(t.slot,x,z);if(l.w>0&&insideTower(l.u,l.w)){const h=towerHeight(l.u,l.w,currentY-t.offset);return h===null?null:h+t.offset;}}
 return insideFootprint(x,z)||insideElevator(x,z)?0:null;
}

// ---------- Occupancy grid (0.25 m) shared by furnishing, navigation and tests ----------
export const RES=.25,GW=192,GH=160;
export const gridIndex=(x,z)=>{const gx=Math.floor((x+24)/RES),gz=Math.floor((z+20)/RES);return gx<0||gz<0||gx>=GW||gz>=GH?-1:gz*GW+gx;};
const gcx=i=>-24+((i%GW)+.5)*RES,gcz=i=>-20+(Math.floor(i/GW)+.5)*RES;
function eachCell(x0,z0,x1,z1,fn){const a=Math.max(0,Math.ceil((x0+24)/RES-.5)),b=Math.min(GW-1,Math.floor((x1+24)/RES-.5)),c=Math.max(0,Math.ceil((z0+20)/RES-.5)),d=Math.min(GH-1,Math.floor((z1+20)/RES-.5));for(let gz=c;gz<=d;gz++)for(let gx=a;gx<=b;gx++)fn(gz*GW+gx);}
const OPEN_TYPES=new Set(['door','open','entrance','elevator']);
function rasterWalls(layout,occ){
 for(const e of [...layout.edges,...layout.facade]){if(e.type==='none')continue;const along=e.axis==='x',pieces=OPEN_TYPES.has(e.type)?[[-2.1,-1.2],[1.2,2.1]]:[[-2.1,2.1]];
  for(const [s0,s1]of pieces){if(along)eachCell(e.x+s0,e.z-.2,e.x+s1,e.z+.2,i=>occ[i]=1);else eachCell(e.x-.2,e.z+s0,e.x+.2,e.z+s1,i=>occ[i]=1);}}
}
function rasterProp(prop,occ,value=2){for(const p of partsOf(prop))eachCell(p.x-p.w/2,p.z-p.d/2,p.x+p.w/2,p.z+p.d/2,i=>occ[i]=value);}
export function rasterize(layout){const occ=new Uint8Array(GW*GH);rasterWalls(layout,occ);for(const p of layout.props)rasterProp(p,occ);return occ;}
const blockedCell=v=>v===1||v===2;
function walkable(occ,i){if(i<0||blockedCell(occ[i]))return false;const gx=i%GW,gz=(i/GW)|0;if(gx<1||gz<1||gx>=GW-1||gz>=GH-1)return false;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)if(blockedCell(occ[i+dz*GW+dx]))return false;return true;}

// ---------- Plan archetypes ----------
export const ARCHETYPES=['spine','ring','comb','cross','atrium','open','double','zigzag'];
// Largest room (cells) each archetype carves; rooms are at least two cells wide where space allows.
const FILL={spine:[4,3],ring:[4,3],comb:[4,3],cross:[4,3],atrium:[4,3],open:[4,4],double:[5,3],zigzag:[4,3]};
export function archetypeFor(floor){return ARCHETYPES[(floor*5+Math.floor(floor/7))%ARCHETYPES.length];}

export function generateLayout(floor,seed){
 const department=departmentFor(Math.max(1,floor));
 const rand=seededRandom(((seed>>>0)^Math.imul(floor+1,0x9e3779b1))>>>0),int=(a,b)=>a+Math.floor(rand()*(b-a+1)),pick=a=>a[Math.floor(rand()*a.length)],chance=p=>rand()<p;
 const archetype=archetypeFor(Math.max(1,floor)),arrival=arrivalSlot(floor),departure=departureSlot(floor);
 const grid=Array.from({length:ROWS},()=>Array(COLS).fill(-1)),regions=[];
 const region=(kind,type=null)=>{const r={id:regions.length,kind,type,cells:[]};regions.push(r);return r;};
 const free=(c,r)=>c>=0&&r>=0&&c<COLS&&r<ROWS&&grid[r][c]===-1;
 const claim=(reg,c,r)=>{grid[r][c]=reg.id;reg.cells.push([c,r]);};
 const rect=(reg,c0,r0,c1,r1)=>{for(let r=r0;r<=r1;r++)for(let c=c0;c<=c1;c++)if(free(c,r))claim(reg,c,r);};
 if(floor===1)rect(region('room','lobby'),4,7,7,9);
 const hallCells=new Set(),hall=(c0,r0,c1,r1)=>{for(let r=Math.max(0,Math.min(r0,r1));r<=Math.min(ROWS-1,Math.max(r0,r1));r++)for(let c=Math.max(0,Math.min(c0,c1));c<=Math.min(COLS-1,Math.max(c0,c1));c++)if(free(c,r))hallCells.add(c+','+r);};
 switch(archetype){
  case 'spine':{const r0=int(3,6);hall(0,r0,11,r0);if(chance(.8)){const c=int(2,9);chance(.5)?hall(c,0,c,r0):hall(c,r0,c,9);}if(chance(.4)){const c=int(1,10);hall(c,r0,c,chance(.5)?0:9);}break;}
  case 'ring':{const ra=int(1,3),rb=int(6,8),ca=int(1,3),cb=int(8,10);hall(ca,ra,cb,ra);hall(ca,rb,cb,rb);hall(ca,ra,ca,rb);hall(cb,ra,cb,rb);if(chance(.45)){const c=int(ca+2,cb-2);hall(c,ra,c,rb);}break;}
  case 'comb':{const c0=pick([0,1,10,11]),dir=c0<6?1:-1;hall(c0,0,c0,9);for(let r=int(0,2);r<10;r+=int(3,4))hall(c0,r,c0+dir*int(6,10),r);break;}
  case 'cross':{const r=int(3,6),c=int(3,8);hall(0,r,11,r);hall(c,0,c,9);if(chance(.35)){const c2=c<6?int(c+3,10):int(1,c-3);hall(c2,0,c2,r);}break;}
  case 'atrium':{const iw=int(2,3),ih=int(2,3),c0=int(1,COLS-iw-2),r0=int(0,ROWS-ih-2);rect(region('room','atrium'),c0+1,r0+1,c0+iw,r0+ih);const c1=c0+iw+1,r1=r0+ih+1;hall(c0,r0,c1,r0);hall(c0,r1,c1,r1);hall(c0,r0,c0,r1);hall(c1,r0,c1,r1);if(chance(.7)){const c=pick([c0,c1]);hall(c,r1,c,9);}if(chance(.5)){const r=pick([r0,r1]);hall(chance(.5)?0:11,r,c0,r);}break;}
  case 'open':{const w=int(3,4),h=int(2,3),c0=int(0,COLS-w),r0=int(0,ROWS-h);rect(region('room','cubicles'),c0,r0,c0+w-1,r0+h-1);break;}
  case 'double':{const r1=int(1,3),r2=int(6,8);hall(0,r1,11,r1);hall(0,r2,11,r2);const c=int(2,9);hall(c,r1,c,r2);if(chance(.5)){const c2=c<6?int(c+3,10):int(1,c-3);hall(c2,r1,c2,r2);}break;}
  case 'zigzag':{const r1=int(1,3),c1=int(3,8),r2=int(6,8);hall(0,r1,c1,r1);hall(c1,r1,c1,r2);hall(c1,r2,11,r2);if(chance(.6)){const c=int(0,2);hall(c,r1,c,9);}if(chance(.5)){const c=int(9,11);hall(c,0,c,r2);}break;}
 }
 // Split the corridor cells into connected hallway regions.
 for(const key of hallCells){const [c,r]=key.split(',').map(Number);if(!free(c,r))continue;const reg=region('hall','hall'),q=[[c,r]];claim(reg,c,r);while(q.length){const [x,y]=q.pop();for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy;if(hallCells.has(nx+','+ny)&&free(nx,ny)){claim(reg,nx,ny);q.push([nx,ny]);}}}}
 // Carve the remaining space into rooms of varying size.
 const [maxW,maxH]=FILL[archetype],sx=chance(.5)?1:-1,sy=chance(.5)?1:-1;
 for(let i=0;i<ROWS;i++)for(let j=0;j<COLS;j++){const r=sy>0?i:ROWS-1-i,c=sx>0?j:COLS-1-j;if(!free(c,r))continue;let w=int(2,maxW),h=int(chance(.3)?1:2,maxH);let ww=0;while(ww<w&&free(c+sx*ww,r))ww++;let hh=1;while(hh<h){let ok=true;for(let k=0;k<ww;k++)if(!free(c+sx*k,r+sy*hh))ok=false;if(!ok)break;hh++;}const reg=region('room');for(let y=0;y<hh;y++)for(let k=0;k<ww;k++)claim(reg,c+sx*k,r+sy*y);}
 // Merge small rooms into neighbours: no cramped closets, and more L- and T-shaped spaces.
 const neighbours=reg=>{const s=new Set();for(const [c,r]of reg.cells)for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const n=grid[r+dy]?.[c+dx];if(n!==undefined&&n!==-1&&n!==reg.id)s.add(n);}return[...s];};
 const merge=(a,b)=>{for(const [c,r]of b.cells){grid[r][c]=a.id;a.cells.push([c,r]);}b.cells=[];};
 for(const reg of regions){if(reg.kind!=='room'||reg.type||!reg.cells.length)continue;const small=reg.cells.length<=3;if(!small||!chance(reg.cells.length===1?1:reg.cells.length===2?.5:.15))continue;const options=neighbours(reg).map(i=>regions[i]).filter(o=>o.kind==='room'&&!o.type&&o.cells.length&&o.cells.length+reg.cells.length<=10);if(options.length)merge(pick(options),reg);}
 const live=regions.filter(r=>r.cells.length),remap=new Map(live.map((r,i)=>[r.id,i]));live.forEach((r,i)=>r.id=i);for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++)grid[r][c]=remap.get(grid[r][c]);regions.length=0;regions.push(...live);
 // Facade segments, including the stair-tower doors and the lobby entrance.
 const facade=[];const facadeAt=(x,z)=>facade.find(f=>Math.abs(f.x-x)<.01&&Math.abs(f.z-z)<.01);
 for(let c=0;c<COLS;c++){facade.push({id:'fn'+c,a:grid[0][c],b:-1,side:'n',x:cellX(c),z:-20,axis:'x',type:chance(.82)?'window':'wall'});facade.push({id:'fs'+c,a:grid[ROWS-1][c],b:-1,side:'s',x:cellX(c),z:20,axis:'x',type:chance(.82)?'window':'wall'});}
 for(let r=0;r<ROWS;r++){facade.push({id:'fw'+r,a:grid[r][0],b:-1,side:'w',x:-24,z:cellZ(r),axis:'z',type:chance(.82)?'window':'wall'});facade.push({id:'fe'+r,a:grid[r][COLS-1],b:-1,side:'e',x:24,z:cellZ(r),axis:'z',type:chance(.82)?'window':'wall'});}
 const towerSegments=(slot,doorU,role)=>{for(const u of [-2,2]){const p=toWorld(slot,u,0),f=facadeAt(p.x,p.z);if(u===doorU){f.type='door';f.role=role;}else f.type='blank';}};
 if(departure)towerSegments(departure,-2,'departure');if(arrival)towerSegments(arrival,2,'arrival');
 if(floor===1)for(const x of [-2,2]){const f=facadeAt(x,20);f.type='entrance';f.role='entrance';}
 if(floor>=1){const f=facadeAt(ELEVATOR.door.x,ELEVATOR.door.z);f.type='elevator';f.role='elevator';}
 // Interior partitions.
 const edges=[];
 for(let r=0;r<ROWS;r++)for(let c=0;c<COLS;c++){
  if(c<COLS-1&&grid[r][c]!==grid[r][c+1])edges.push({id:`v${c+1}-${r}`,a:grid[r][c],b:grid[r][c+1],x:-24+CELL*(c+1),z:cellZ(r),axis:'z',type:'wall'});
  if(r<ROWS-1&&grid[r][c]!==grid[r+1][c])edges.push({id:`h${c}-${r+1}`,a:grid[r][c],b:grid[r+1][c],x:cellX(c),z:-20+CELL*(r+1),axis:'x',type:'wall'});
 }
 // Name rooms by size; department favourites claim the largest spaces first.
 const used=new Set(['lobby','atrium','cubicles'].filter(t=>regions.some(r=>r.type===t)));
 const rooms=regions.filter(r=>r.kind==='room'&&!r.type).sort((a,b)=>b.cells.length-a.cells.length||a.id-b.id);
 if(floor===100&&rooms.length){const far=arrival?toWorld(arrival,0,-20):{x:0,z:0};const best=[...rooms].sort((a,b)=>b.cells.length*8+dist(b,far)-a.cells.length*8-dist(a,far))[0];best.type='vault';used.add('vault');}
 function dist(reg,p){const [c,r]=reg.cells[0];return Math.hypot(cellX(c)-p.x,cellZ(r)-p.z);}
 for(const reg of rooms){if(reg.type)continue;const n=reg.cells.length,cls=n<=2?'small':n<=6?'mid':'big';const pool=SIZE_CLASS[cls].filter(t=>!used.has(t)&&t!=='vault');const fav=pool.filter(t=>department.favorites.includes(t));let type=(fav.length&&chance(.75)?pick(fav):pool.length?pick(pool):null);
  // A class that has run out of fresh purposes borrows from the neighbouring size before repeating one.
  if(!type){const near={small:['mid'],mid:['big','small'],big:['mid']}[cls].flatMap(k=>SIZE_CLASS[k]).filter(t=>!used.has(t)&&t!=='vault'&&t!=='atrium'&&t!=='lobby');type=near.length?pick(near):null;}
  if(!type)type=pick(SIZE_CLASS[cls].filter(t=>t!=='vault'&&t!=='atrium'));used.add(type);reg.type=type;}
 // Doors: rooms open onto halls, then components are joined, then the department adds loops.
 const parent=regions.map((_,i)=>i),find=i=>parent[i]===i?i:(parent[i]=find(parent[i])),union=(a,b)=>{parent[find(a)]=find(b);};
 const open=(e,type)=>{e.type=type;union(e.a,e.b);};
 const kindOf=i=>regions[i].kind;
 for(const reg of regions){if(reg.kind!=='room')continue;const toHall=edges.filter(e=>(e.a===reg.id&&kindOf(e.b)==='hall')||(e.b===reg.id&&kindOf(e.a)==='hall'));if(!toHall.length)continue;const first=pick(toHall);open(first,chance(.86)?'door':'open');if(reg.cells.length>=5&&chance(.5)){const far=toHall.filter(e=>Math.hypot(e.x-first.x,e.z-first.z)>=8);if(far.length)open(pick(far),'door');}}
 for(let guard=0;guard<400;guard++){const roots=new Set(regions.map(r=>find(r.id)));if(roots.size<=1)break;const main=find(regions.reduce((a,b)=>b.cells.length>a.cells.length?b:a).id);const candidates=edges.filter(e=>e.type==='wall'&&find(e.a)!==find(e.b));const touching=candidates.filter(e=>find(e.a)===main||find(e.b)===main);const e=pick(touching.length?touching:candidates);open(e,chance(.7)?'door':'open');}
 const pairs=new Map();for(const e of edges){const k=Math.min(e.a,e.b)+'-'+Math.max(e.a,e.b);if(!pairs.has(k))pairs.set(k,[]);pairs.get(k).push(e);}
 for(const list of pairs.values()){if(list.some(e=>e.type!=='wall'))continue;if(chance(department.loops*.7))open(pick(list),chance(.6)?'door':'open');}
 // Hub points and the furnished props.
 for(const reg of regions){const cx=reg.cells.reduce((s,[c])=>s+cellX(c),0)/reg.cells.length,cz=reg.cells.reduce((s,[,r])=>s+cellZ(r),0)/reg.cells.length;const [c,r]=[...reg.cells].sort((a,b)=>Math.hypot(cellX(a[0])-cx,cellZ(a[1])-cz)-Math.hypot(cellX(b[0])-cx,cellZ(b[1])-cz))[0];reg.x=cellX(c);reg.y=0;reg.z=cellZ(r);reg.area=reg.cells.length*CELL*CELL;reg.style=int(0,7);reg.variant=int(0,9999);reg.accent=department.accent;reg.orient=int(0,1);}
 const layout={floor,seed:seed>>>0,department,archetype,grid,rooms:regions,edges,facade,props:[],arrival,departure,groups:[],loot:[]};
 const occ=new Uint8Array(GW*GH);rasterWalls(layout,occ);
 furnish(layout,occ,rand,int,pick,chance);
 const nav=createNavigation(layout,occ);
 // Arrival point: just inside the upper tower door, or inside the lobby entrance on floor 1.
 if(arrival){const p=toWorld(arrival,2,1.4);layout.spawn={x:p.x,z:p.z,feet:0,yaw:Math.atan2(arrival.nx,arrival.nz)};const inside=toWorld(arrival,2,-1.6);layout.entryRoom=roomIndex(layout,inside.x,inside.z);layout.entryPoint=inside;}
 else{layout.spawn={x:0,z:18.4,feet:0,yaw:0};layout.entryRoom=roomIndex(layout,0,18);layout.entryPoint={x:0,z:17.6};}
 const safe=new Set([layout.entryRoom]);for(const e of edges)if(e.type!=='wall'&&(e.a===layout.entryRoom||e.b===layout.entryRoom))safe.add(e.a===layout.entryRoom?e.b:e.a);
 const candidates=regions.filter(r=>!safe.has(r.id)&&r.type!=='vault').map(r=>r.id),groupCount=int(3,4)+Math.floor(Math.min(80,floor)/40);
 for(let i=0;i<groupCount&&candidates.length;i++){const room=candidates.splice(int(0,candidates.length-1),1)[0];layout.groups.push({id:i,room,count:int(2,floor<40?3:4),stairs:false});}
 if(departure)layout.groups.push({id:layout.groups.length,room:roomIndex(layout,...Object.values(toWorld(departure,-2,-1.6))),count:int(1,3),stairs:true});
 const spot=(x,z,r=3)=>nav.freeSpot(x,z,r);
 const e1=spot(layout.entryPoint.x,layout.entryPoint.z,4),near=(p,a)=>spot(p.x+Math.cos(a)*1.3,p.z+Math.sin(a)*1.3,3);
 if(e1){const a=near(e1,0),b=near(e1,2.4);if(a)layout.loot.push({id:'entry-potion',type:'potions',...a});if(b)layout.loot.push({id:'entry-grenades',type:'grenades',...b});}
 for(let i=0;i<9;i++){const room=pick(regions),p=spot(room.x+(chance(.5)?-1:1)*int(1,3)*.5,room.z+(chance(.5)?-1:1)*int(1,3)*.5);if(p)layout.loot.push({id:'loot-'+i,type:i%3===0?'grenades':'potions',...p});}
 regions.forEach((r,i)=>{if(i%3===0){const p=spot(r.x+.7,r.z+.5);if(p)layout.loot.push({id:'coins-'+r.id,type:'coins',quantity:8+(r.id%4)*3,...p});}if(i%5===0){const p=spot(r.x-.7,r.z+.5);if(p)layout.loot.push({id:'ammo-'+r.id,type:'ammo',quantity:24,...p});}});
 for(const l of layout.loot){l.x=Math.round(l.x*100)/100;l.z=Math.round(l.z*100)/100;}
 if(floor===100){const v=regions.find(r=>r.type==='vault'),ped=layout.props.find(p=>p.kind==='pedestal');layout.vault={room:v?.id??0,x:v?.x??0,z:v?.z??0,treasure:ped?{x:ped.x,z:ped.z}:{x:v?.x??0,z:(v?.z??0)+1.5}};}
 delete layout.grid;layout.cells=grid.map(row=>row.join(',')).join(';');
 return layout;
}
export function roomIndex(layout,x,z){const c=cellOf(x,z);if(!c)return null;if(layout.grid)return layout.grid[c.r][c.c];layout._grid??=layout.cells.split(';').map(r=>r.split(',').map(Number));return layout._grid[c.r][c.c];}
export const roomAt=roomIndex;

function furnish(layout,occ,rand,int,pick,chance){
 const {rooms,edges,facade}=layout,regionAt=(x,z)=>{const c=cellOf(x,z);return c?layout.grid[c.r][c.c]:-1;};
 // Keep door approaches and each room's hub clear.
 const reserve=(x0,z0,x1,z1,id)=>eachCell(x0,z0,x1,z1,i=>{if(occ[i]===0&&regionAt(gcx(i),gcz(i))===id)occ[i]=3;});
 const approach=[];
 for(const e of [...edges,...facade]){if(!OPEN_TYPES.has(e.type))continue;for(const side of [-1,1]){const id=side<0?e.a:e.b;if(id===-1||id===undefined)continue;let nx=0,nz=0;if(e.axis==='x')nz=side<0?-1:1;else nx=side<0?-1:1;if(e.b===-1){nx=e.side==='e'?-1:e.side==='w'?1:0;nz=e.side==='s'?-1:e.side==='n'?1:0;}const cx=e.x+nx*.9,cz=e.z+nz*.9;reserve(Math.min(e.x,e.x+nx*1.8)-(nx?0:1.4),Math.min(e.z,e.z+nz*1.8)-(nz?0:1.4),Math.max(e.x,e.x+nx*1.8)+(nx?0:1.4),Math.max(e.z,e.z+nz*1.8)+(nz?0:1.4),id);approach.push({id,x:cx+nx*.4,z:cz+nz*.4});}}
 for(const r of rooms)if(r.kind==='room'&&r.type!=='atrium'&&r.type!=='vault')reserve(r.x-.9,r.z-.9,r.x+.9,r.z+.9,r.id);
 const windowSide=new Set(facade.filter(f=>f.type==='window').map(f=>f.id));
 let nextId=0;const placedParts=[];
 for(const room of rooms){
  const recipe=[...(room.kind==='hall'?RECIPES.hall:RECIPES[room.type]||RECIPES.office)];if(layout.floor===100&&room.type==='vault')recipe.unshift(['pedestal','center',[1,1]]);
  const area=room.cells.length*16,targets=approach.filter(a=>a.id===room.id).map(a=>gridIndex(a.x,a.z)).filter(i=>i>=0);const hub=gridIndex(room.x,room.z);
  const sides=[];for(const [c,r]of room.cells)for(const [side,dc,dr]of [['n',0,-1],['s',0,1],['w',-1,0],['e',1,0]]){const n=layout.grid[r+dr]?.[c+dc];if(n===room.id)continue;const fid=n===undefined?'f'+side+(side==='n'||side==='s'?c:r):null;sides.push({c,r,side,window:fid&&windowSide.has(fid)});}
  let placed=0;const limit=Math.max(2,Math.round(area/(room.kind==='hall'?30:7)));
  for(const [kind,place,count]of recipe){
   const def=PROPS[kind];let n=Array.isArray(count)?int(count[0],count[1]):Math.max(1,Math.round(area/count.per*(.7+rand()*.4)));
   for(let k=0;k<n&&placed<limit;k++){
    for(let attempt=0;attempt<16;attempt++){
     let prop;
     if(place==='wall'){if(!sides.length)break;const s=pick(sides);if(s.window&&def.h>1.15)continue;const span=2-def.w/2-.1;if(span<0)break;const along=Math.round((rand()*2-1)*span*4)/4,cx=cellX(s.c),cz=cellZ(s.r),inset=def.d/2+.14;
      if(s.side==='n')prop={x:cx+along,z:cz-2+inset,rot:0};else if(s.side==='s')prop={x:cx+along,z:cz+2-inset,rot:2};else if(s.side==='w')prop={x:cx-2+inset,z:cz+along,rot:1};else prop={x:cx+2-inset,z:cz+along,rot:3};}
     else{const [c,r]=pick(room.cells);prop={x:Math.round((cellX(c)+(rand()*2-1)*1.7)*4)/4,z:Math.round((cellZ(r)+(rand()*2-1)*1.7)*4)/4,rot:room.orient+2*int(0,1)};if(kind==='fountain'||kind==='planter'||kind==='pedestal'){prop.x=room.x;prop.z=room.z+(kind==='pedestal'?0:0);if(kind==='planter'){prop.x=Math.round((prop.x+(rand()*2-1)*4)*4)/4;prop.z=Math.round((prop.z+(rand()*2-1)*4)*4)/4;}}}
     prop.kind=kind;prop.room=room.id;
     const parts=partsOf(prop);let ok=true;
     if(parts.some(p=>Math.abs(p.x)+p.w/2>23.8||Math.abs(p.z)+p.d/2>19.8))continue;
     if(parts.some(p=>placedParts.some(q=>Math.abs(p.x-q.x)<(p.w+q.w)/2+.02&&Math.abs(p.z-q.z)<(p.d+q.d)/2+.02)))continue;
     for(const p of parts){eachCell(p.x-p.w/2+.02,p.z-p.d/2+.02,p.x+p.w/2-.02,p.z+p.d/2-.02,i=>{if(occ[i]!==0||regionAt(gcx(i),gcz(i))!==room.id)ok=false;});if(!ok)break;}
     if(!ok)continue;
     const saved=[];for(const p of parts)eachCell(p.x-p.w/2,p.z-p.d/2,p.x+p.w/2,p.z+p.d/2,i=>{saved.push([i,occ[i]]);occ[i]=2;});
     if(!roomConnected(occ,room.id,hub,targets,regionAt)){for(let s=saved.length-1;s>=0;s--)occ[saved[s][0]]=saved[s][1];continue;}
     prop.id='p'+(nextId++);layout.props.push(prop);placedParts.push(...parts);placed++;break;
    }
   }
  }
  // Re-anchor the room's hub on a walkable spot every doorway can reach.
  if(!walkable(occ,gridIndex(room.x,room.z))||!roomConnected(occ,room.id,gridIndex(room.x,room.z),targets,regionAt)){const start=targets.find(t=>walkable(occ,t));if(start!==undefined){floodGen++;const seen=floodSeen,mark=floodGen,q=[start];seen[start]=mark;let best=start,bd=Infinity;for(let k=0;k<q.length;k++){const i=q[k],d=Math.hypot(gcx(i)-room.x,gcz(i)-room.z);if(d<bd&&walkable(occ,i)&&nearAll(occ,i)){bd=d;best=i;}for(const dd of [1,-1,GW,-GW]){const n=i+dd;if(n<0||n>=GW*GH||seen[n]===mark||!walkable(occ,n)||regionAt(gcx(n),gcz(n))!==room.id)continue;seen[n]=mark;q.push(n);}}room.x=gcx(best);room.z=gcz(best);}}
 }
}
// Flood fill from the hub on body-clearance cells; every door approach must stay reachable.
function roomConnected(occ,id,hub,targets,regionAt){
 let start=walkable(occ,hub)?hub:targets.find(t=>walkable(occ,t));if(start===undefined)return targets.length===0;
 floodGen++;const seen=floodSeen,mark=floodGen,q=[start];seen[start]=mark;
 for(let k=0;k<q.length;k++){const i=q[k];for(const d of [1,-1,GW,-GW]){const n=i+d;if(n<0||n>=GW*GH||seen[n]===mark||!walkable(occ,n)||regionAt(gcx(n),gcz(n))!==id)continue;seen[n]=mark;q.push(n);}}
 return targets.every(t=>seen[t]===mark||!walkable(occ,t)&&nearSeen(seen,t,mark));
}
function nearAll(occ,i){for(const d of [2,-2,2*GW,-2*GW])if(!walkable(occ,i+d))return false;return true;}
let floodGen=0;const floodSeen=new Uint32Array(GW*GH);
function nearSeen(seen,t,mark){for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){const n=t+dz*GW+dx;if(n>=0&&n<seen.length&&seen[n]===mark)return true;}return false;}
PROPS.pedestal={kind:'pedestal',w:1.5,d:1.5,h:.7,parts:[[0,0,1.5,1.5,.7]],fuel:2};

// ---------- Navigation: A* on the occupancy grid plus stair-tower chains ----------
export function createNavigation(layout,base=null){
 const occ=base?base:rasterize(layout),towers=layoutTowers(layout);
 const chains=towers.map(t=>({...t,nodes:towerNodes(t.slot,t.offset),entry:t.role==='departure'?0:7,range:t.role==='departure'?[0,6]:[1,7]}));
 const N=GW*GH,g=new Float32Array(N),stamp=new Uint32Array(N),from=new Int32Array(N),closed=new Uint32Array(N);let gen=0;
 const walk=i=>walkable(occ,i);
 function nearestWalk(x,z,max=10){const i0=gridIndex(Math.max(-23.9,Math.min(23.9,x)),Math.max(-19.9,Math.min(19.9,z)));if(i0>=0&&walk(i0))return i0;const gx=i0%GW,gz=(i0/GW)|0;for(let r=1;r<=max;r++)for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){if(Math.max(Math.abs(dx),Math.abs(dz))!==r)continue;const x2=gx+dx,z2=gz+dz;if(x2<0||z2<0||x2>=GW||z2>=GH)continue;const i=z2*GW+x2;if(walk(i))return i;}return -1;}
 function clearLine(a,b){const ax=gcx(a),az=gcz(a),bx=gcx(b),bz=gcz(b),len=Math.hypot(bx-ax,bz-az),steps=Math.ceil(len/(RES*.5));for(let s=1;s<steps;s++){const t=s/steps;if(!walk(gridIndex(ax+(bx-ax)*t,az+(bz-az)*t)))return false;}return true;}
 function astar(p,q){
  const s=nearestWalk(p.x,p.z),t=nearestWalk(q.x,q.z,18);if(s<0||t<0)return null;if(s===t)return[{x:q.x,y:0,z:q.z}];
  gen++;const heap=[],tx=t%GW,tz=(t/GW)|0;const h=i=>{const dx=Math.abs(i%GW-tx),dz=Math.abs(((i/GW)|0)-tz);return(Math.max(dx,dz)+.414*Math.min(dx,dz));};
  const push=(i,f)=>{heap.push([f,i]);let k=heap.length-1;while(k>0){const p=(k-1)>>1;if(heap[p][0]<=heap[k][0])break;[heap[p],heap[k]]=[heap[k],heap[p]];k=p;}};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let k=0;for(;;){const l=2*k+1,r=l+1;let m=k;if(l<heap.length&&heap[l][0]<heap[m][0])m=l;if(r<heap.length&&heap[r][0]<heap[m][0])m=r;if(m===k)break;[heap[m],heap[k]]=[heap[k],heap[m]];k=m;}}return top;};
  g[s]=0;stamp[s]=gen;from[s]=-1;push(s,h(s));let found=false,expanded=0;
  while(heap.length&&expanded<40000){const [,i]=pop();if(closed[i]===gen)continue;closed[i]=gen;expanded++;if(i===t){found=true;break;}const gx=i%GW,gz=(i/GW)|0;
   for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;const x=gx+dx,z=gz+dz;if(x<0||z<0||x>=GW||z>=GH)continue;const n=z*GW+x;if(closed[n]===gen||!walk(n))continue;if(dx&&dz&&(!walk(gz*GW+x)||!walk(z*GW+gx)))continue;const cost=g[i]+(dx&&dz?1.414:1);if(stamp[n]!==gen||cost<g[n]){stamp[n]=gen;g[n]=cost;from[n]=i;push(n,cost+h(n));}}}
  if(!found)return null;const cells=[];for(let i=t;i!==-1;i=from[i])cells.unshift(i);
  const out=[];let a=0;while(a<cells.length-1){let b=cells.length-1;while(b>a+1&&!clearLine(cells[a],cells[b]))b=Math.max(a+1,a+Math.floor((b-a)/2));out.push(cells[b]);a=b;}
  const pts=out.map(i=>({x:gcx(i),y:0,z:gcz(i)}));if(pts.length&&walk(gridIndex(q.x,q.z)))pts[pts.length-1]={x:q.x,y:0,z:q.z};return pts;
 }
 function where(p){for(let k=0;k<chains.length;k++){const t=chains[k],l=toLocal(t.slot,p.x,p.z);if(l.w>0&&insideTower(l.u,l.w)){let best=t.range[0],d=Infinity;for(let i=t.range[0];i<=t.range[1];i++){const n=t.nodes[i],dd=(n.x-p.x)**2+(n.z-p.z)**2+((p.y||0)-n.y)**2*4;if(dd<d){d=dd;best=i;}}return{tower:k,node:best};}}return null;}
 function chain(t,a,b){const out=[],step=a<b?1:-1;for(let i=a+step;step>0?i<=b:i>=b;i+=step)out.push({...t.nodes[i]});return out;}
 function route(p,q){
  const a=where(p),b=where(q);
  if(!a&&!b)return astar(p,q)||[];
  if(a&&b&&a.tower===b.tower)return[...chain(chains[a.tower],a.node,b.node),{x:q.x,y:q.y??0,z:q.z}];
  const out=[];let start=p;
  if(a){const t=chains[a.tower];out.push(...chain(t,a.node,t.entry));start=t.nodes[t.entry];}
  if(b){const t=chains[b.tower],e=t.nodes[t.entry];const leg=astar(start,e);if(!leg)return out;out.push(...leg.slice(0,-1),{...e},...chain(t,t.entry,b.node),{x:q.x,y:q.y??0,z:q.z});return out;}
  const leg=astar(start,q);return leg?[...out,...leg]:out;
 }
 function nearest(p){const w=where(p);if(w)return't'+w.tower+':'+w.node;return'g'+Math.floor((p.x+24)/4)+','+Math.floor((p.z+20)/4);}
 function freeSpot(x,z,max=3){const i=nearestWalk(x,z,Math.round(max/RES));return i<0?null:{x:gcx(i),z:gcz(i)};}
 function clearArea(x0,z0,x1,z1){eachCell(x0,z0,x1,z1,i=>{if(occ[i]===1||occ[i]===2)occ[i]=0;});}
 function blockArea(x0,z0,x1,z1){eachCell(x0,z0,x1,z1,i=>{occ[i]=2;});}
 return{occ,towers:chains,route,nearest,freeSpot,clearArea,blockArea,walkable:(x,z)=>walk(gridIndex(x,z)),astar};
}
