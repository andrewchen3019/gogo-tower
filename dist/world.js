import * as THREE from 'three';
import {box,ell,mesh,cylinder,mat,label} from './models.js';
import {ELEVATOR,insideElevator,generateLayout,createNavigation,supportHeight,seededRandom,layoutTowers,toWorld,toLocal,insideTower,towerCeiling,roomIndex,CEILING,STOREY,ROOF,COLS,ROWS,cellX,cellZ,insideFootprint} from './layout.js';
import {makePanel,intersectsBody,damageCell} from './voxels.js';
import {renderProp,decorateRoom,batchDetails} from './rooms.js';
import {safeStairStep,towerAt} from './movement.js';
const cube=new THREE.BoxGeometry(1,1,1),dummy=new THREE.Object3D(),white=new THREE.Color(0xffffff);cube.userData.shared=true;
const concreteCache=new Map();
function concrete(color){if(concreteCache.has(color))return concreteCache.get(color);const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='#b2b0a6';ctx.fillRect(0,0,128,128);const rand=seededRandom(color);for(let i=0;i<9000;i++){const n=rand()*255;ctx.fillStyle=`rgba(${n},${n},${n},.23)`;ctx.fillRect(rand()*128,rand()*128,1+rand(),1+rand());}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;const m=new THREE.MeshStandardMaterial({color,map:t,bumpMap:t,bumpScale:.023,roughness:.92});concreteCache.set(color,m);return m;}
class Surface{
 constructor(world,cells,material,edge=null,kind='wall'){
  this.world=world;this.cells=cells;this.kind=kind;this.edge=edge;this.lift=0;this.open=false;this.mesh=new THREE.InstancedMesh(cube,material,cells.length);this.mesh.castShadow=kind==='door';this.mesh.receiveShadow=true;this.mesh.userData.surface=this;
  this.bounds={minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity};
  cells.forEach((c,i)=>{this.updateCell(i);this.mesh.setColorAt(i,white);this.bounds.minX=Math.min(this.bounds.minX,c.x-c.sx/2);this.bounds.maxX=Math.max(this.bounds.maxX,c.x+c.sx/2);this.bounds.minZ=Math.min(this.bounds.minZ,c.z-c.sz/2);this.bounds.maxZ=Math.max(this.bounds.maxZ,c.z+c.sz/2);});
  this.mesh.computeBoundingSphere();world.root.add(this.mesh);world.targets.push(this.mesh);world.surfaces.push(this);
 }
 updateCell(i){const c=this.cells[i];dummy.position.set(c.x,c.y,c.z);dummy.rotation.set(0,0,0);dummy.scale.set(c.hp>0?c.sx:0,c.hp>0?c.sy:0,c.hp>0?c.sz:0);dummy.updateMatrix();this.mesh.setMatrixAt(i,dummy.matrix);this.mesh.instanceMatrix.needsUpdate=true;}
 cellPoint(c){return this.hinge?new THREE.Vector3(c.x,c.y,c.z).applyMatrix4(this.mesh.matrixWorld):new THREE.Vector3(c.x,c.y,c.z);}
 blocks(x,z,feet,r=.34,height=1.8){if(this.hinge){const p=new THREE.Vector3(x,feet,z).applyMatrix4(this.mesh.matrixWorld.clone().invert());return this.cells.some(c=>intersectsBody(c,p.x,p.z,p.y,r,height));}const b=this.bounds;if(x+r<b.minX||x-r>b.maxX||z+r<b.minZ||z-r>b.maxZ)return false;return this.cells.some(c=>intersectsBody(c,x,z,feet,r,height,this.lift));}
 damage(i,amount,impact){const c=this.cells[i];if(!c||c.hp<=0||amount<=0||!Number.isFinite(c.max))return;const removed=damageCell(c,amount);this.mesh.setColorAt(i,new THREE.Color().setScalar(.45+.55*c.hp/c.max).multiplyScalar(c.char?.6:1));this.mesh.instanceColor.needsUpdate=true;if(removed){this.updateCell(i);const p=this.cellPoint(c);for(let n=0;n<(this.kind==='glass'?9:4);n++)this.world.effects.particle(p,new THREE.Vector3((Math.random()-.5)*4,Math.random()*3,(Math.random()-.5)*4),this.kind==='glass'?.025+Math.random()*.06:.035+Math.random()*.09,this.kind==='glass'?0xafd8e1:this.kind==='door'?0x756346:0x8f9388,3);this.world.breaches++;this.world.refreshBreach(this,impact||p);this.world.onCellBroken?.(this,c,p);}}
 scorch(i,amount=.7){const c=this.cells[i];if(!c||c.hp<=0)return;c.char=true;const k=this.kind==='glass'?1:Math.max(.25,(.45+.55*c.hp/c.max)*amount);this.mesh.setColorAt(i,new THREE.Color().setScalar(k));this.mesh.instanceColor.needsUpdate=true;}
}
export class MazeWorld{
 // defer: build later in small steps (see step()), so a floor can be prepared in the background
 // a few milliseconds per frame instead of freezing the game while it is built.
 constructor(scene,effects,floor,seed,{defer=false,layout=null}={}){this.presetLayout=layout;this.scene=scene;this.effects=effects;this.floor=floor;this.seed=seed;this.root=new THREE.Group();scene.add(this.root);this.detail=new THREE.Group();this.root.add(this.detail);this.targets=[];this.surfaces=[];this.solids=[];this.doors=[];this.fixtures=[];this.lights=[];this.items=[];this.breaches=0;this.explored=new Set();this.lightingClock=0;this.rand=seededRandom(seed^0x789a);
  this.pending=this.steps();if(!defer)this.finish();}
 *steps(){this.layout=this.presetLayout||this.makeLayout(this.floor,this.seed);this.presetLayout=null;yield;this.navigation=this.makeNavigation();yield;this.towers=layoutTowers(this.layout);
  if(this.build===MazeWorld.prototype.build)yield*this.buildSteps();else this.build();this.root.updateMatrixWorld(true);}
 // Runs construction for up to `budget` ms. Returns true once the floor is complete.
 step(budget=6){if(!this.pending)return true;const end=performance.now()+budget;while(performance.now()<end){if(this.pending.next().done){this.pending=null;return true;}}return false;}
 finish(){while(this.pending&&!this.pending.next().done);this.pending=null;return this;}
 get ready(){return!this.pending;}
 makeLayout(floor,seed){return generateLayout(floor,seed);}
 makeNavigation(){return createNavigation(this.layout);}
 solid(material,p,s,{breakable=false,hp=70,body=true,flammable=false}={}){const m=box(this.root,material,p,s);m.userData.obstacle={x:p[0],y:p[1],z:p[2],sx:s[0],sy:s[1],sz:s[2],hp:breakable?hp:Infinity,max:hp};m.userData.breakable=breakable;if(body)this.solids.push(m);this.targets.push(m);
  // Free-standing scenery (cover, vehicles, booths) can catch fire like furniture.
  if(flammable){const item={id:'solid-'+this.items.length,kind:'scenery',group:m,colliders:[m],hp:breakable?hp:Infinity,fuel:40,burn:0,x:p[0],z:p[2],y:p[1],h:s[1],radius:Math.max(s[0],s[2])/2,flammable:true,destroyed:false,scenery:true};m.userData.item=item;this.items.push(item);}
  return m;}
 panel(x,z,axis,kind='wall',edge=null,options={}){const cells=makePanel({x,z,axis,kind,...options});const material=kind==='door'?concrete(0x7d6d51):kind==='glass'?new THREE.MeshStandardMaterial({color:0x78acbd,transparent:true,opacity:.24,metalness:.3,roughness:.12,depthWrite:false}):options.material||this.wallMaterial;return new Surface(this,cells,material,edge,kind);}
 door(edge,{base=0,locked=false,autoClose=false,label:text=null,strong=false}={}){
  const along=edge.axis==='x',baseAngle=along?0:-Math.PI/2,d={id:edge.id,edge,center:new THREE.Vector3(edge.x,base+1.5,edge.z),base,leaves:[],open:false,angle:0,direction:1,locked,autoClose,idle:0,closing:false,role:edge.role||null};
  for(const side of [-1,1]){const hinge=new THREE.Group();hinge.position.set(edge.x+(along?side*1.18:0),base,edge.z+(along?0:side*1.18));hinge.rotation.y=baseAngle+(side===1?Math.PI:0);this.root.add(hinge);
   const cells=makePanel({x:.59,z:0,axis:'x',width:1.18,height:2.9,kind:'door',hp:strong?Infinity:undefined}),leaf=new Surface(this,cells,concrete(autoClose?0x8a6b45:this.layout.department?.trim??0x425861),edge,'door');leaf.hinge=hinge;leaf.baseAngle=hinge.rotation.y;leaf.side=side;leaf.door=d;this.root.remove(leaf.mesh);hinge.add(leaf.mesh);d.leaves.push(leaf);
   for(const z of [-.14,.14]){box(hinge,mat(0xc6b38b,.3,.65),[.98,1.3,z],[.035,.26,.025]);box(hinge,mat(0xbbb9a8,.25,.8),[.88,1.36,z*1.15],[.22,.035,.035]);for(const x of [.12,1.02])box(hinge,mat(0x6e756d),[x,1.45,z*.9],[.035,2.55,.025]);if(autoClose){box(hinge,mat(0x223236,.1,.6),[.59,2.1,z*.9],[.4,.55,.02]);}}
   for(const y of [.35,1.45,2.55])cylinder(hinge,mat(0xa8afa7,.3,.7),[0,y,0],.035,.035,.2);
   leaf.mesh.userData.keep=true;batchDetails(hinge);hinge.traverse(o=>{if(o.isMesh&&o!==leaf.mesh)o.castShadow=false;});
  }
  this.doorFrame(edge,base);
  if(text){const sign=mesh(this.root,new THREE.PlaneGeometry(2.2,.5),label(text,locked?'#ff9b7a':'#f0d18e','#1b2826'),[edge.x,base+3.35,edge.z]);sign.rotation.y=along?0:Math.PI/2;sign.material.side=THREE.DoubleSide;}
  Object.defineProperty(d,'cells',{get:()=>d.leaves.flatMap(l=>l.cells)});this.doors.push(d);return d;
 }
 doorFrame(edge,base=0){const along=edge.axis==='x',parent=this.detail??this.root;for(const offset of [-1.23,1.23])box(parent,mat(0x39494b),[edge.x+(along?offset:0),base+1.5,edge.z+(along?0:offset)],[along?.08:.3,3,along?.3:.08]);box(parent,mat(0x39494b),[edge.x,base+3.08,edge.z],[along?2.5:.3,.35,along?.3:2.5]);}
 fixture(x,z,y=4.15){this.fixtureSpots.push([x,y,z]);this.fixtures.push(new THREE.Vector3(x,y-.2,z));}
 window(x,z,axis,width=4){this.panel(x,z,axis,'wall',null,{width,windowWidth:width-.82});const glassCells=[];const panes=Math.max(1,Math.round((width-.82)/1.55));const pw=(width-.82)/panes;for(let c=0;c<panes;c++)for(let r=0;r<2;r++){const along=-(width-.82)/2+(c+.5)*pw;glassCells.push({x:x+(axis==='x'?along:0),y:1.1+(r+.5)*1.1,z:z+(axis==='z'?along:0),sx:axis==='x'?pw-.05:.06,sy:1.05,sz:axis==='z'?pw-.05:.06,hp:8,max:8,kind:'glass'});}new Surface(this,glassCells,this.glassMaterial,null,'glass');
  for(let c=0;c<=panes;c++){const along=-(width-.82)/2+c*pw;box(this.detail,mat(0x2f3d3b),[x+(axis==='x'?along:0),2.2,z+(axis==='z'?along:0)],[axis==='x'?.065:.28,2.3,axis==='z'?.065:.28]);}for(const y of [1.1,2.2,3.3])box(this.detail,mat(0x3c4e49),[x,y,z],[axis==='x'?width-.7:.3,.065,axis==='z'?width-.7:.3]);
 }
 build(){for(const _ of this.buildSteps());}
 *buildSteps(){
  const L=this.layout,department=L.department,jitter=new THREE.Color(department.wall).offsetHSL((this.rand()-.5)*.06,(this.rand()-.5)*.1,(this.rand()-.5)*.08);
  this.wallMaterial=concrete(jitter.getHex());yield;this.glassMaterial=new THREE.MeshStandardMaterial({color:0x7aafb9,transparent:true,opacity:.27,roughness:.15,metalness:.3,depthWrite:false});this.fixtureSpots=[];
  const floorMat=concrete(0x737c70);yield;
  const floor=this.solid(floorMat,[0,-.16,0],[48,.32,40],{body:false});floor.castShadow=false;
  const ceiling=this.solid(mat(0x46534a),[0,4.55,0],[48,.25,40],{body:false});ceiling.castShadow=false;yield;
  yield;
  for(const room of L.rooms){decorateRoom(this,room);for(const [c,r]of room.cells)this.fixture(cellX(c),cellZ(r));yield;}
  // Partitions: each grid line becomes long wall panels with door and archway openings.
  const edgeMap=new Map(L.edges.map(e=>[e.id,e]));
  const runLine=(segments)=>{let run=[];const flush=()=>{if(!run.length)return;const first=run[0],last=run[run.length-1],axis=first.axis,cx=(first.x+last.x)/2,cz=(first.z+last.z)/2,width=4*run.length,openings=run.filter(e=>e.type!=='wall').map(e=>({at:axis==='x'?e.x-cx:e.z-cz,width:2.42,bottom:-1,top:3.31}));const s=this.panel(cx,cz,axis,'wall',null,{width,openings});s.edges=run;run=[];};for(const e of segments){if(e)run.push(e);else flush();}flush();};
  for(let k=1;k<COLS;k++)runLine(Array.from({length:ROWS},(_,r)=>edgeMap.get(`v${k}-${r}`)));
  for(let k=1;k<ROWS;k++)runLine(Array.from({length:COLS},(_,c)=>edgeMap.get(`h${c}-${k}`)));
  yield;
  for(const e of L.edges){if(e.type==='door'){this.door(e);yield;}else if(e.type==='open')this.doorFrame(e);}
  // Facade: windows, plain walls, tower doors and the lobby entrance.
  for(const f of L.facade){
   yield;
   if(f.type==='window')this.window(f.x,f.z,f.axis);
   else if(f.type==='entrance'){const at=f.x<0?1:-1;this.panel(f.x,f.z,f.axis,'wall',null,{width:4,openings:[{at,width:2.02,bottom:-1,top:3.31}]});box(this.root,mat(0x39494b),[f.x-at*1.02,1.5,f.z],[.1,3,.3]);for(const dz of [.8,2.6])box(this.detail,new THREE.MeshStandardMaterial({color:0x83b8c4,transparent:true,opacity:.28,roughness:.1,metalness:.4}),[f.x-at*1.45,1.5,f.z+dz*.15],[.85,2.9,.05]);}
   else if(f.type==='elevator'){this.panel(f.x,f.z,f.axis,'wall',null,{width:4,openings:[{at:0,width:1.84,bottom:-1,top:2.62}]});}
   else if(f.type==='door'){this.panel(f.x,f.z,f.axis,'wall',null,{width:4,opening:true});const tower=this.towers.find(t=>t.role===f.role);this.door(f,{autoClose:true,label:f.role==='departure'?'STAIRS ↑ FLOOR '+(this.floor+1):'STAIRS · FLOOR '+(this.floor-1)});if(tower)tower.floorDoor=this.doors.at(-1);}
   else this.panel(f.x,f.z,f.axis,'wall',null,{width:4});
  }
  if(this.floor===1){box(this.root,mat(0x2a3633),[0,4.6,21.4],[8,.25,3]);mesh(this.root,new THREE.PlaneGeometry(5,.7),label('GOGO TOWER · MAIN LOBBY'),[0,3.9,19.86]).rotation.y=Math.PI;}
  let n=0;for(const p of L.props){renderProp(this,p);if(++n%6===0)yield;}
  yield;
  for(const t of this.towers){this.buildTower(t);yield;}
  if(this.layout.facade.some(f=>f.type==='elevator'))this.buildElevator();
  // Ceiling fixtures share two instanced meshes; a small pool of real lights follows the player.
  const housing=new THREE.InstancedMesh(cube,mat(0x323d37),this.fixtureSpots.length),panel=new THREE.InstancedMesh(cube,new THREE.MeshBasicMaterial({color:0xf4dbab}),this.fixtureSpots.length);this.fixtureSpots.forEach(([x,y,z],i)=>{dummy.position.set(x,y,z);dummy.scale.set(1.8,.12,.5);dummy.rotation.set(0,0,0);dummy.updateMatrix();housing.setMatrixAt(i,dummy.matrix);dummy.position.y=y-.07;dummy.scale.set(1.5,.025,.34);dummy.updateMatrix();panel.setMatrixAt(i,dummy.matrix);});this.root.add(housing,panel);
  for(let i=0;i<5;i++){const light=new THREE.PointLight(0xffdeb0,14,13,1.9);this.root.add(light);this.lights.push(light);}
  yield;
  batchDetails(this.detail);this.detail.traverse(o=>{if(o.isMesh)o.castShadow=false;});yield;
  const city=new THREE.Group();this.root.add(city);for(let i=0;i<28;i++){const a=i/28*Math.PI*2,d=55+this.rand()*35,h=10+this.rand()*32,base=-5-Math.min(this.floor*1.2,65),x=Math.cos(a)*d,z=Math.sin(a)*d;box(city,mat(0x24353b),[x,base+h/2,z],[5+this.rand()*8,h,6]);for(let y=base+3;y<base+h;y+=3)box(city,new THREE.MeshBasicMaterial({color:i%3?0x675e40:0x647d7e}),[x,y,z+3.02],[3,.25,.025]);}
 }
 // A scissor stair tower: identical geometry whether it is the tower you climb (offset 0) or
 // the tower you just arrived by (offset -STOREY), so the floor handover is seamless.
 buildTower(t){
  const {slot,offset:o}=t,ns=slot.tx!==0,W=(u,y,w,su,sy,sw)=>{const p=toWorld(slot,u,w);return[[p.x,y,p.z],ns?[su,sy,sw]:[sw,sy,su]];};
  const cement=concrete(0x848b7b),shell=concrete(0x6d746b),rail=mat(0x777b60,.45,.6),yellow=mat(0xe1c377);
  const S=(m,u,y,w,su,sy,sw,opts)=>{const [p,s]=W(u,y,w,su,sy,sw);return this.solid(m,p,s,opts);},V=(m,u,y,w,su,sy,sw,parent=this.root)=>{const [p,s]=W(u,y,w,su,sy,sw);return box(parent,m,p,s);};
  const face=(obj,dirW)=>{obj.rotation.y=Math.atan2(slot.nx*dirW,slot.nz*dirW);return obj;};
  for(const u of [-4,4])S(shell,u,o+4.8,7.42,.24,10.5,14.84);S(shell,0,o+4.8,14.84,8.24,10.5,.24);
  S(mat(0x3e4c43),0,o+ROOF+.1,7.42,8,.2,14.84,{body:false});
  S(cement,0,o-.15,7.4,8,.3,14.8,{body:false});
  S(cement,0,o+STOREY-.15,1.2,7.76,.3,2.4,{body:false});
  S(cement,0,o+1.35,13.05,7.76,2.7,3.3,{body:false});
  for(let i=0;i<15;i++){let h=(i+1)*.18;S(cement,-2.09,o+h/2,2.4+(i+.5)*.6,3.58,h,.6,{body:false});h=2.7+(i+1)*.18;S(cement,2.09,o+h/2,11.4-(i+.5)*.6,3.58,h,.6,{body:false});V(yellow,-2.09,o+(i+1)*.18+.006,2.4+(i+.5)*.6+.27,3.4,.012,.05,this.detail);V(yellow,2.09,o+2.7+(i+1)*.18+.006,11.4-(i+.5)*.6-.27,3.4,.012,.05,this.detail);}
  S(cement,0,o+4.9,6.9,.24,9.8,9,{});
  // Guard rail where the upper landing overlooks the lower flight.
  const guard=S(rail,-2.09,o+STOREY+1.1,2.45,3.6,2.2,.1);guard.visible=false;this.targets=this.targets.filter(x=>x!==guard);
  V(rail,-2.09,o+STOREY+1.05,2.42,3.6,.06,.06,this.detail);for(let u=-3.8;u<-.2;u+=.45)V(rail,u,o+STOREY+.52,2.42,.035,1.05,.035,this.detail);
  for(const [u,dir] of [[-3.82,1],[3.82,-1]])for(let i=0;i<=6;i++){const w=2.4+i*1.5,y=dir>0?(w-2.4)*.3:STOREY-(w-2.4)*.3;V(rail,u,o+y+.5,w,.04,1,.04,this.detail);}
  const beam=(a,b)=>{const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),m=box(this.detail,rail,av.clone().add(bv).multiplyScalar(.5).toArray(),[.06,av.distanceTo(bv),.06]);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),bv.sub(av).normalize());};
  const wp=(u,y,w)=>{const p=toWorld(slot,u,w);return[p.x,y,p.z];};beam(wp(-3.82,o+1,2.4),wp(-3.82,o+3.7,11.4));beam(wp(3.82,o+STOREY+1,2.4),wp(3.82,o+3.7,11.4));
  // Facade wall above (departure) or below (arrival) the floor plate, with the far door locked.
  const fp=toWorld(slot,0,0),axis=ns?'x':'z',at=u=>u*(slot.tx+slot.tz);
  if(t.role==='departure'){this.panel(fp.x,fp.z,axis,'wall',null,{width:8,height:ROOF-CEILING+.1,bottom:CEILING,openings:[{at:at(2),width:2.42,bottom:STOREY-.01,top:STOREY+3.31}],hp:Infinity,material:shell});const p=toWorld(slot,2,0);t.lockedDoor=this.door({id:'tower-top',x:p.x,z:p.z,axis},{base:o+STOREY,locked:true,autoClose:true,strong:true,label:'FLOOR '+(this.floor+1)});}
  else{this.panel(fp.x,fp.z,axis,'wall',null,{width:8,height:5.7,bottom:o-.3,openings:[{at:at(-2),width:2.42,bottom:o-.01,top:o+3.31}],hp:Infinity,material:shell});const p=toWorld(slot,-2,0);t.lockedDoor=this.door({id:'tower-bottom',x:p.x,z:p.z,axis},{base:o,locked:true,autoClose:true,strong:true,label:'FLOOR '+(this.floor-1)});}
  const base=t.role==='departure'?this.floor:this.floor-1;
  const sign=(text,u,y,w,dirW,wd=2.2)=>face(mesh(this.detail,new THREE.PlaneGeometry(wd,.55),label(text,'#f0c777','#1d2b28'),wp(u,y,w)),dirW);
  sign('FLOOR '+base,-2,o+3.6,.2,1);sign('↑ FLOOR '+(base+1),0,o+4.2,14.66,-1,2.8);sign('FLOOR '+(base+1),2,o+STOREY+3.6,.2,1);
  V(mat(0x2f3b38),0,o-.3-20,7.42,8.3,40,14.96,this.root).castShadow=false;
  for(const [u,y,w]of [[0,o+5.0,1.2],[0,o+ROOF-.2,7],[0,o+ROOF-.2,13],[0,o+ROOF-.2,1.2]]){const p=toWorld(slot,u,w);this.fixture(p.x,p.z,y);}
  t.nodes=this.navigation.towers?.find(c=>c.slot===slot)?.nodes;
 }
 // Express elevator car: steel walls, handrail, call panel, floor display and sliding doors.
 buildElevator(){
  const E=ELEVATOR,steel=mat(0x7d8a8f,.35,.75),dark=mat(0x2b3538,.5,.4),brass=mat(0xd7a34b,.35,.7),shaft=concrete(0x5f6862);
  const cx=(E.x0+E.x1)/2,cz=(E.z0+E.z1)/2,w=E.x1-E.x0,d=E.z1-E.z0;
  this.solid(steel,[E.x0-.12,1.6,cz],[.24,3.4,d+.3]);this.solid(steel,[E.x1+.12,1.6,cz],[.24,3.4,d+.3]);this.solid(steel,[cx,1.6,E.z0-.12],[w+.48,3.4,.24]);
  this.solid(mat(0x3a4447,.6,.3),[cx,-.12,cz],[w+.48,.24,d+.3],{body:false});this.solid(mat(0x2f383b),[cx,E.ceiling+.1,cz],[w+.48,.2,d+.3],{body:false});
  box(this.detail,shaft,[cx,-20,cz],[w+.7,39.5,d+.6]).castShadow=false;box(this.detail,shaft,[cx,E.ceiling+3.5,cz],[w+.7,6.6,d+.6]).castShadow=false;
  for(const [x,rz] of [[E.x0+.03,Math.PI/2],[E.x1-.03,-Math.PI/2]]){box(this.detail,mat(0xa7b2b5,.25,.8),[x,1.45,cz],[.02,2.4,d-.3]);}
  box(this.detail,mat(0xa7b2b5,.25,.8),[cx,1.45,E.z0+.03],[w-.3,2.4,.02]);
  for(const x of [E.x0+.12,E.x1-.12])box(this.detail,brass,[x,.95,cz],[.05,.05,d-.6]);box(this.detail,brass,[cx,.95,E.z0+.12],[w-.6,.05,.05]);
  box(this.detail,dark,[E.x1-.04,1.35,E.z1-.65],[.04,.7,.32]);for(let i=0;i<6;i++)ell(this.detail,brass,[E.x1-.07,1.12+i*.09,E.z1-.65],[.012,.03,.03]);
  const floorPlate=mesh(this.root,new THREE.PlaneGeometry(2.4,.55),label('EXPRESS ELEVATOR · 100 COINS / FLOOR','#f0d18e','#1b2826'),[E.door.x,3.05,-19.86]);floorPlate.rotation.y=0;floorPlate.material.side=THREE.DoubleSide;
  const inside=mesh(this.root,new THREE.PlaneGeometry(1.2,.4),label('FLOOR '+String(this.floor).padStart(2,'0'),'#ffb347','#120c08'),[cx,2.75,E.z0+.05]);inside.material.side=THREE.DoubleSide;
  box(this.detail,new THREE.MeshBasicMaterial({color:0xf4e7c7}),[cx,E.ceiling-.02,cz],[1.6,.03,1.6]);this.fixture(cx,cz,E.ceiling-.05);
  // Doors: two sliding leaves that part along x; one invisible collider blocks while closed.
  const leaves=[-1,1].map(side=>{const g=new THREE.Group();this.root.add(g);box(g,mat(0x9aa6aa,.25,.85),[0,1.3,0],[.92,2.6,.06]);box(g,brass,[side*-.42,1.3,.035],[.03,2.4,.01]);g.position.set(E.door.x+side*.46,0,-20.2);return{g,side};});
  const collider=box(this.root,mat(0),[E.door.x,1.3,-20.2],[1.84,2.6,.12]);collider.visible=false;collider.userData.obstacle={x:E.door.x,y:1.3,z:-20.2,sx:1.84,sy:2.6,sz:.12,hp:Infinity,max:Infinity};this.solids.push(collider);
  this.elevator={open:false,amount:0,leaves,collider,center:new THREE.Vector3(E.door.x,1.5,-20.2),inside:(x,z)=>insideElevator(x,z)&&z<-20.45,setOpen:(open)=>{if(this.elevator.open===open)return;this.elevator.open=open;this.onDoor?.({center:this.elevator.center,autoClose:false,elevator:true},open?'slide-open':'slide-close');}};
 }
 height(x,z,current=0){return supportHeight(x,z,current,this.towers);}
 playerGround(x,z,current=0){let h=this.height(x,z,current);for(const m of this.solids){const c=m.userData.obstacle;if(c.hp<=0||!m.parent||!m.visible&&!m.userData.roomProp)continue;const top=c.y+c.sy/2;if(Math.abs(x-c.x)<c.sx/2+.2&&Math.abs(z-c.z)<c.sz/2+.2&&top<=current+.08&&top>(h??-Infinity))h=top;}return h;}
 ceilingAt(x,z,feet=0){if(insideElevator(x,z))return ELEVATOR.ceiling;const t=towerAt(this.towers,x,z);if(t)return towerCeiling(t.u,t.w,feet-t.tower.offset)+t.tower.offset;return CEILING;}
 safeStep(from,to,r=.32){return safeStairStep(from,to,this.towers,r);}
 towerAt(x,z){return towerAt(this.towers,x,z);}
 roomAt(x,z){const i=roomIndex(this.layout,x,z);return i===null||i===undefined?null:this.layout.rooms[i]||null;}
 blocked(x,z,feet=0,r=.34,height=1.8){for(const s of this.surfaces)if(s.blocks(x,z,feet,r,height))return true;for(const m of this.solids)if(m.parent&&intersectsBody(m.userData.obstacle,x,z,feet,r,height))return true;if(this.staticIndex)for(const b of this.staticIndex.near(x,z,r+.1))if(intersectsBody(b,x,z,feet,r,height))return true;return false;}
 nearestDoor(p,max=2.6){let nearest=null,d=max;for(const door of this.doors){const dist=Math.hypot(p.x-door.center.x,p.z-door.center.z);if(dist<d&&Math.abs(p.y-(door.base+1.65))<1.8&&door.cells.some(c=>c.hp>0)){nearest=door;d=dist;}}return nearest;}
 toggleDoor(d,forceOpen=false,from=null){if(!d)return false;if(d.locked){this.onDoor?.(d,'locked');return false;}const opening=forceOpen||!d.open;if(opening===d.open)return true;if(opening&&from)d.direction=d.edge.axis==='x'?(from.z>=d.center.z?1:-1):(from.x<d.center.x?1:-1);d.open=opening;d.idle=0;d.closing=!opening;this.onDoor?.(d,opening?'open':'close');return true;}
 autoDoors(p){const d=this.nearestDoor(new THREE.Vector3(p.x,p.y+1.65,p.z),1.9);if(d&&!d.open&&!d.locked)this.toggleDoor(d,true,p);}
 refreshBreach(surface,point){if(!surface||surface.kind==='glass'||!this.navigation.clearArea)return;const along=surface.edges?.[0]?.axis??(surface.bounds.maxX-surface.bounds.minX>surface.bounds.maxZ-surface.bounds.minZ?'x':'z');const base=Math.max(0,Math.round((point.y-.3)/STOREY))*0;for(let off=-.6;off<=.6;off+=.3){const x=point.x+(along==='x'?off:0),z=point.z+(along==='z'?off:0);if(!surface.blocks(x,z,base,.34,1.95)&&insideFootprint(x,z)){this.navigation.clearArea(x-(along==='x'?.5:.35),z-(along==='z'?.5:.35),x+(along==='x'?.5:.35),z+(along==='z'?.5:.35));}}}
 damageHit(hit,amount){const s=hit.object.userData.surface;if(s){s.damage(hit.instanceId,amount,hit.point);return true;}const o=hit.object,item=o.userData.item;if(item&&!item.scenery){this.damageItem(item,amount);return true;}if(o.userData.breakable){o.userData.obstacle.hp-=amount;if(o.userData.obstacle.hp<=0){const c=o.userData.obstacle;this.effects.rubble(o.getWorldPosition(new THREE.Vector3()),new THREE.Vector3(c.sx,c.sy,c.sz));o.userData.fragmentRoot?.removeFromParent();o.removeFromParent();this.targets=this.targets.filter(t=>t!==o);this.solids=this.solids.filter(t=>t!==o);if(item)item.destroyed=true;}return true;}return false;}
 damageItem(item,amount,cause='impact'){if(item.destroyed||!Number.isFinite(item.hp))return;item.hp-=amount;if(item.hp<=0)this.destroyItem(item,cause);}
 destroyItem(item,cause='impact'){if(item.destroyed)return;item.destroyed=true;const pos=new THREE.Vector3(item.x,item.h/2,item.z);this.effects.rubble(pos,new THREE.Vector3(item.radius*1.6,item.h,item.radius*1.6),cause==='fire'?0x2a2420:0x88877a);item.group.removeFromParent();const gone=new Set(item.colliders);this.targets=this.targets.filter(t=>!gone.has(t));this.solids=this.solids.filter(t=>!gone.has(t));for(const c of item.colliders){c.removeFromParent();const b=c.userData.obstacle;this.navigation.clearArea?.(b.x-b.sx/2,b.z-b.sz/2,b.x+b.sx/2,b.z+b.sz/2);}this.onItemDestroyed?.(item,cause);}
 // Fire blackens an object; once its fuel is spent it collapses into embers.
 charItem(item,amount){if(item.charred>=1)return;item.charred=Math.min(1,(item.charred||0)+amount);const k=1-item.charred*.75;item.group.traverse(o=>{if(o.isMesh&&o.material&&!Array.isArray(o.material)){if(!o.userData.ownMat){o.material=o.material.clone();o.userData.ownMat=true;o.userData.baseColor=o.material.color?.clone();}if(o.userData.baseColor)o.material.color.copy(o.userData.baseColor).multiplyScalar(k);}});}
 blast(p,radius,power){for(const s of this.surfaces){const b=s.bounds;if(!s.hinge&&(p.x+radius<b.minX||p.x-radius>b.maxX||p.z+radius<b.minZ||p.z-radius>b.maxZ))continue;for(let i=0;i<s.cells.length;i++){const c=s.cells[i];if(c.hp<=0)continue;const cp=s.cellPoint(c),dist=p.distanceTo(cp);if(dist<radius)s.damage(i,power*Math.pow(1-dist/radius,1.1),new THREE.Vector3(c.x,c.y,c.z));if(dist<radius*.8&&c.hp>0)s.scorch(i,.8);}}
  for(const item of [...this.items]){if(item.destroyed||item.scenery)continue;const dist=Math.hypot(item.x-p.x,item.z-p.z)-item.radius*.5;if(dist<radius)this.damageItem(item,power*(1-Math.max(0,dist)/radius),'blast');}
  for(const o of [...this.solids])if(o.userData.breakable&&!o.userData.item){const dist=o.getWorldPosition(new THREE.Vector3()).distanceTo(p);if(dist<radius)this.damageHit({object:o},power*(1-dist/radius));}
 }
 update(dt,p,actors=[]){
  for(const d of this.doors){d.angle=THREE.MathUtils.damp(d.angle,d.open?Math.PI*.49:0,8,dt);for(const leaf of d.leaves)leaf.hinge.rotation.y=leaf.baseAngle+d.angle*(-leaf.side)*d.direction;if(d.closing&&d.angle<.03){d.closing=false;this.onDoor?.(d,'shut');}
   if(d.autoClose&&d.open){const near=[p,...actors].some(a=>a&&Math.hypot(a.x-d.center.x,a.z-d.center.z)<2.4&&Math.abs((a.y??d.base)-d.base)<3);d.idle=near?0:d.idle+dt;if(d.idle>2.2){d.open=false;d.closing=true;this.onDoor?.(d,'close');}}}
  const el=this.elevator;if(el){el.amount=THREE.MathUtils.damp(el.amount,el.open?1:0,7,dt);for(const l of el.leaves)l.g.position.x=ELEVATOR.door.x+l.side*(.46+el.amount*.9);el.collider.userData.obstacle.hp=el.amount>.85?0:Infinity;}
  this.root.updateMatrixWorld(true);const r=this.layout.cells?roomIndex(this.layout,p.x,p.z):null;if(r!==null&&r!==undefined&&p.y<4&&p.y>-1)this.explored.add(r);this.lightingClock-=dt;if(this.lightingClock<=0){this.lightingClock=.4;const fixtures=[...this.fixtures].sort((a,b)=>a.distanceToSquared(p)-b.distanceToSquared(p));this.lights.forEach((l,i)=>{if(fixtures[i])l.position.copy(fixtures[i]);});}}
 dispose(){this.scene.remove(this.root);const geometries=new Set(),materials=new Set();this.root.traverse(o=>{if(o.isLight)o.dispose();if(o.isMesh){if(o.isInstancedMesh)o.dispose();geometries.add(o.geometry);for(const m of(Array.isArray(o.material)?o.material:[o.material]))materials.add(m);}});for(const g of geometries)if(!g.userData.shared)g.dispose();for(const m of materials){if(m.userData.dynamicTexture)m.map?.dispose();if(m.userData.disposable||m.userData.dynamicTexture)m.dispose();}}
 // Bear map: a player-centred radar. Upgrades widen the radius; M shows the whole floor.
 drawMap(ctx,p,yaw,bears=[],{radius=12,expanded=false,time=0,spotted=[]}={}){
  const w=ctx.canvas.width,h=ctx.canvas.height,L=this.layout;ctx.clearRect(0,0,w,h);ctx.fillStyle='#0d1c19ec';ctx.fillRect(0,0,w,h);
  const view=expanded||radius>=40?40:radius+5,scale=Math.min(w,h)/2/view,cx=expanded||radius>=40?0:p.x,cz=expanded||radius>=40?0:p.z;
  const P=(x,z)=>[w/2+(x-cx)*scale,h/2+(z-cz)*scale];
  for(const room of L.rooms){const seen=this.explored.has(room.id);ctx.fillStyle=seen?(room.kind==='hall'?'#3d4f40':'#4b5e4a'):'#1f3029';for(const [c,r]of room.cells){const [x,z]=P(cellX(c)-2,cellZ(r)-2);ctx.fillRect(x,z,4*scale+.6,4*scale+.6);}}
  ctx.lineCap='round';
  for(const e of [...L.edges,...L.facade]){const show=e.b===-1||this.explored.has(e.a)||this.explored.has(e.b);if(!show)continue;const [x,z]=P(e.x,e.z),half=2*scale;const seg=(a,b,color,lw)=>{ctx.strokeStyle=color;ctx.lineWidth=lw;ctx.beginPath();if(e.axis==='x'){ctx.moveTo(x+a*scale,z);ctx.lineTo(x+b*scale,z);}else{ctx.moveTo(x,z+a*scale);ctx.lineTo(x,z+b*scale);}ctx.stroke();};
   if(e.type==='wall'||e.type==='window'||e.type==='blank')seg(-2,2,e.type==='window'?'#7fa6ac':'#a2ab90',e.type==='window'?1:1.6);else{seg(-2,-1.2,'#a2ab90',1.6);seg(1.2,2,'#a2ab90',1.6);if(e.type==='door')seg(-1.1,1.1,'#d4af70',1);}}
  for(const t of this.towers){const pts=[[-4,0],[4,0],[4,14.8],[-4,14.8]].map(([u,ww])=>{const q=toWorld(t.slot,u,ww);return P(q.x,q.z);});ctx.fillStyle=t.role==='departure'?'#5a4a2acc':'#2e3b3acc';ctx.beginPath();pts.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.closePath();ctx.fill();ctx.strokeStyle='#a1ac7a';ctx.lineWidth=1;ctx.stroke();const c=toWorld(t.slot,0,7.4),[tx,tz]=P(c.x,c.z);ctx.fillStyle=t.role==='departure'?'#f0c777':'#9db5a8';ctx.font='bold '+Math.max(8,Math.round(scale*2.2))+'px sans-serif';ctx.textAlign='center';ctx.fillText(t.role==='departure'?'UP':'IN',tx,tz+4);}
  if(this.elevator){const [x0,z0]=P(ELEVATOR.x0,ELEVATOR.z0),[x1,z1]=P(ELEVATOR.x1,ELEVATOR.z1);ctx.fillStyle='#3b4f5acc';ctx.fillRect(x0,z0,x1-x0,z1-z0);ctx.strokeStyle='#8fc3e0';ctx.lineWidth=1;ctx.strokeRect(x0,z0,x1-x0,z1-z0);ctx.fillStyle='#8fc3e0';ctx.font='bold '+Math.max(7,Math.round(scale*1.6))+'px sans-serif';ctx.textAlign='center';ctx.fillText('LIFT',(x0+x1)/2,(z0+z1)/2+3);}
  if(this.layout.vault){const [x,z]=P(this.layout.vault.treasure.x,this.layout.vault.treasure.z);ctx.fillStyle='#71e8be';ctx.beginPath();ctx.arc(x,z,4,0,7);ctx.fill();}
  const [px,pz]=P(p.x,p.z);
  ctx.strokeStyle='#dc8e5d55';ctx.lineWidth=1;ctx.beginPath();ctx.arc(px,pz,radius*scale,0,Math.PI*2);ctx.stroke();
  const sweep=time*2.2%(Math.PI*2),grad=ctx.createRadialGradient(px,pz,0,px,pz,radius*scale);grad.addColorStop(0,'#dc8e5d33');grad.addColorStop(1,'#dc8e5d00');ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(px,pz);ctx.arc(px,pz,radius*scale,sweep-.5,sweep);ctx.closePath();ctx.fill();
  for(const b of bears){const [x,z]=P(b.x,b.z),fade=b.y!==undefined&&Math.abs(b.y-p.y+1.65)>2.5?.45:1;ctx.globalAlpha=fade;ctx.fillStyle=b.seen?'#ff6b4a':b.boss?'#ffb347':'#dc8e5d';ctx.beginPath();ctx.arc(x,z,b.boss?4.5:3,0,Math.PI*2);ctx.fill();if(b.alert){ctx.strokeStyle='#ffd0a0';ctx.lineWidth=1;ctx.beginPath();ctx.arc(x,z,5.5,0,Math.PI*2);ctx.stroke();}ctx.globalAlpha=1;}
  ctx.save();ctx.translate(px,pz);ctx.rotate(-yaw);ctx.fillStyle='#ffe8aa';ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(-4.5,5);ctx.lineTo(4.5,5);ctx.closePath();ctx.fill();ctx.restore();
  ctx.fillStyle='#c9cba5';ctx.font='bold 9px sans-serif';ctx.textAlign='left';ctx.fillText('BEAR RADAR '+Math.round(radius)+' m',6,h-7);
 }
}
