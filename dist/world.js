import * as THREE from 'three';
import {box,mesh,cylinder,mat,label} from './models.js';
import {generateLayout,createNavigation,roomAt,supportHeight,STAIR_NODES,seededRandom} from './layout.js';
import {makePanel,intersectsBody,damageCell} from './voxels.js';
const cube=new THREE.BoxGeometry(1,1,1),dummy=new THREE.Object3D(),white=new THREE.Color(0xffffff);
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
 blocks(x,z,feet,r=.34,height=1.8){const b=this.bounds;if(x+r<b.minX||x-r>b.maxX||z+r<b.minZ||z-r>b.maxZ)return false;return this.cells.some(c=>intersectsBody(c,x,z,feet,r,height,this.lift));}
 damage(i,amount,impact){const c=this.cells[i];if(!c||c.hp<=0||amount<=0)return;const removed=damageCell(c,amount);this.mesh.setColorAt(i,new THREE.Color().setScalar(.45+.55*c.hp/c.max));this.mesh.instanceColor.needsUpdate=true;if(removed){this.updateCell(i);const p=new THREE.Vector3(c.x,c.y+this.lift,c.z);for(let n=0;n<(this.kind==='glass'?9:4);n++)this.world.effects.particle(p,new THREE.Vector3((Math.random()-.5)*4,Math.random()*3,(Math.random()-.5)*4),this.kind==='glass'?.025+Math.random()*.06:.035+Math.random()*.09,this.kind==='glass'?0xafd8e1:this.kind==='door'?0x756346:0x8f9388,3);this.world.breaches++;this.world.refreshBreach(this,impact||p);}}
}
export class MazeWorld{
 constructor(scene,effects,floor,seed){this.scene=scene;this.effects=effects;this.floor=floor;this.root=new THREE.Group();scene.add(this.root);this.layout=generateLayout(floor,seed);this.navigation=createNavigation(this.layout);this.targets=[];this.surfaces=[];this.solids=[];this.doors=[];this.fixtures=[];this.lights=[];this.breaches=0;this.explored=new Set([24]);this.lightingClock=0;this.rand=seededRandom(seed^0x789a);this.build();this.root.updateMatrixWorld(true);}
 solid(material,p,s,{breakable=false,hp=70,body=true}={}){const m=box(this.root,material,p,s);m.userData.obstacle={x:p[0],y:p[1],z:p[2],sx:s[0],sy:s[1],sz:s[2],hp:breakable?hp:Infinity,max:hp};m.userData.breakable=breakable;if(body)this.solids.push(m);this.targets.push(m);return m;}
 panel(x,z,axis,kind='wall',edge=null,options={}){const cells=makePanel({x,z,axis,kind,...options});const material=kind==='door'?concrete(0x7d6d51):kind==='glass'?new THREE.MeshStandardMaterial({color:0x78acbd,transparent:true,opacity:.24,metalness:.3,roughness:.12,depthWrite:false}):this.wallMaterial;return new Surface(this,cells,material,edge,kind);}
 door(edge){const s=this.panel(edge.x,edge.z,edge.axis,'door',edge,{width:2.4,height:3.3});s.center=new THREE.Vector3(edge.x,1.5,edge.z);s.id=edge.id;this.doors.push(s);const marker=mesh(this.root,new THREE.PlaneGeometry(1.6,.36),label('E · OPEN'),[edge.x,3.72,edge.z+.16]);if(edge.axis==='z'){marker.position.x+=.16;marker.position.z=edge.z;marker.rotation.y=Math.PI/2;}s.marker=marker;return s;}
 fixture(x,z,y=4.15){box(this.root,mat(0x323d37),[x,y,z],[1.8,.12,.5]);box(this.root,new THREE.MeshBasicMaterial({color:0xf4dbab}),[x,y-.07,z],[1.5,.025,.34]);this.fixtures.push(new THREE.Vector3(x,y-.2,z));}
 window(x,z,axis){this.panel(x,z,axis,'wall',null,{window:true});const glassCells=[];for(let c=0;c<3;c++)for(let r=0;r<2;r++){const along=(c-1)*1.6;glassCells.push({x:x+(axis==='x'?along:0),y:1.1+(r+.5)*1.1,z:z+(axis==='z'?along:0),sx:axis==='x'?1.55:.06,sy:1.05,sz:axis==='z'?1.55:.06,hp:8,max:8,kind:'glass'});}new Surface(this,glassCells,new THREE.MeshStandardMaterial({color:0x7aafb9,transparent:true,opacity:.27,roughness:.15,metalness:.3,depthWrite:false}),null,'glass');
  for(const along of [-2.4,-.8,.8,2.4])box(this.root,mat(0x2f3d3b),[x+(axis==='x'?along:0),2.2,z+(axis==='z'?along:0)],[axis==='x'?.065:.28,2.3,axis==='z'?.065:.28]);for(const y of [1.1,2.2,3.3])box(this.root,mat(0x3c4e49),[x,y,z],[axis==='x'?4.9:.3,.065,axis==='z'?4.9:.3]);
 }
 build(){
  const zone=Math.min(4,Math.floor((this.floor-1)/20));this.wallMaterial=concrete([0x888d81,0x708589,0x8b836f,0x688174,0x8b826c][zone]);
  const floorMat=concrete(0x737c70),metal=mat(0x35423c,.6,.5);
  const floor=this.solid(floorMat,[0,-.16,0],[48,.32,40],{body:false});floor.castShadow=false;
  const ceiling=this.solid(mat(0x46534a),[0,4.55,0],[48,.25,40],{body:false});ceiling.castShadow=false;
  for(let x=-24;x<=24;x+=2)box(this.root,mat(0x46554b),[x,.007,0],[.018,.012,40]);for(let z=-20;z<=20;z+=2)box(this.root,mat(0x46554b),[0,.008,z],[48,.012,.018]);
  for(const e of this.layout.edges){this.panel(e.x,e.z,e.axis,'wall',e,{opening:e.type!=='wall'});if(e.type==='door')this.door(e);}
  for(let c=0;c<6;c++){const x=-20+c*8;this.window(x,20,'x');if(c===5){this.panel(x,-20,'x','wall',null,{opening:true}); // Entrance centered on the first stair flight.
    // The opening is shifted left by two metres to meet the lower flight.
    const last=this.surfaces.pop();this.root.remove(last.mesh);this.targets=this.targets.filter(t=>t!==last.mesh);last.mesh.dispose();
    const cells=makePanel({x,z:-20,axis:'x'}).filter(c=>!(c.x>16.8&&c.x<19.2&&c.y<3.3));new Surface(this,cells,this.wallMaterial);
   }else this.window(x,-20,'x');}
  for(let r=0;r<5;r++){const z=-16+r*8;this.window(-24,z,'z');this.window(24,z,'z');}
  for(const room of this.layout.rooms){this.fixture(room.x,room.z);const plaque=mesh(this.root,new THREE.PlaneGeometry(2,.4),label(String(this.floor).padStart(2,'0')+' / '+String(room.id+1).padStart(2,'0'),'#bdc9b0'),[room.x,3.8,room.z-3.75]);
   if(room.id===24){const sign=mesh(this.root,new THREE.PlaneGeometry(3.6,.8),label('SEARCH / SURVIVE / CLIMB'),[room.x,2.7,room.z-3.73]);continue;}
   const x=room.x+(room.style%2?2.5:-2.5),z=room.z+(room.style%3?2.5:-2.5);
   if(room.style===0){this.solid(concrete(0x697360),[x,.55,z],[2,.95,.9],{breakable:true});box(this.root,mat(0x53624d),[x,.95,z-.35],[2,1.1,.25]);}
   else if(room.style===1){this.solid(concrete(0x988565),[x,.6,z],[1.35,1.2,1.35],{breakable:true});this.solid(concrete(0x6f795e),[x+1.1,.4,z],[.8,.8,.9],{breakable:true});}
   else if(room.style===2){this.solid(mat(0x53635a),[x,1.1,z],[1.4,2.2,.55],{breakable:true,hp:100});for(let i=0;i<4;i++)box(this.root,mat(0x9b9b7c),[x,.3+i*.5,z+.3],[1.15,.08,.08]);}
   else{this.solid(concrete(0x8d907a),[x,.55,z],[1.8,1.1,1.1],{breakable:true});box(this.root,metal,[x,1.35,z],[.75,.5,.14]);box(this.root,new THREE.MeshBasicMaterial({color:0x7d9c87}),[x,1.35,z+.08],[.65,.4,.01]);}
  }
  this.buildStairs();
  for(let i=0;i<5;i++){const light=new THREE.PointLight(0xffdeb0,14,13,1.9);this.root.add(light);this.lights.push(light);}
  // Exterior skyline, visible through real apertures in the facade.
  const city=new THREE.Group();this.root.add(city);for(let i=0;i<28;i++){const a=i/28*Math.PI*2,d=47+this.rand()*35,h=10+this.rand()*32,base=-5-Math.min(this.floor*1.2,65),x=Math.cos(a)*d,z=Math.sin(a)*d;box(city,mat(0x24353b),[x,base+h/2,z],[5+this.rand()*8,h,6]);for(let y=base+3;y<base+h;y+=3)box(city,new THREE.MeshBasicMaterial({color:i%3?0x675e40:0x647d7e}),[x,y,z+3.02],[3,.25,.025]);}
 }
 buildStairs(){
  const cement=concrete(0x848b7b),rail=mat(0x777b60,.45,.6);this.solid(cement,[20,-.14,-26.5],[8,.28,13],{body:false});
  for(let i=0;i<15;i++){let h=(i+1)*.18;this.solid(cement,[18,h/2,-21-(i+.5)*.6],[3.2,h,.6],{body:false});h=2.7+(i+1)*.18;this.solid(cement,[22,h/2,-30+(i+.5)*.6],[3.2,h,.6],{body:false});}
  this.solid(cement,[20,2.55,-31.7],[7.4,.3,3.4],{body:false});this.solid(cement,[22,5.25,-19.8],[3.4,.3,2.4],{body:false});
  for(const x of [16,24]){this.panel(x,-26.8,'z','wall',null,{width:13.6,height:9.35});}
  this.panel(20,-33.6,'x','wall',null,{width:8,height:9.35});const roof=this.solid(mat(0x3e4c43),[20,9.5,-26.8],[8,.2,13.6],{body:false});roof.castShadow=false;
  // Both stair flights have continuous banisters and a collision barrier between them.
  const divider=this.solid(rail,[20,4.2,-25.5],[.16,8.4,9],{body:true});divider.visible=false;this.targets=this.targets.filter(t=>t!==divider);
  for(let i=0;i<=6;i++){let z=-21-i*1.5;for(const [x,y]of [[19.55,(21+z)*-.3],[20.45,5.4+(21+z)*.3]])cylinder(this.root,rail,[x,y+.5,z],.035,.035,1);}
  const beam=(a,b)=>{const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),m=box(this.root,rail,av.clone().add(bv).multiplyScalar(.5).toArray(),[.06,av.distanceTo(bv),.06]);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),bv.sub(av).normalize());};
  beam([19.55,1,-21],[19.55,3.7,-30]);beam([20.45,6.4,-21],[20.45,3.7,-30]);
  this.fixture(20,-31.5,7.8);this.fixture(18,-23,5.5);this.fixture(22,-21,8.8);
  mesh(this.root,new THREE.PlaneGeometry(2.1,.7),label('STAIRS UP'),[18,3.6,-19.8]);mesh(this.root,new THREE.PlaneGeometry(2.8,.8),label('FLOOR '+Math.min(100,this.floor+1)),[22,7.35,-18.65]).rotation.y=Math.PI;
  const door=this.solid(mat(0x344e42,.5,.3),[22,6.85,-18.45],[3.4,2.9,.16]);door.userData.exit=true;mesh(this.root,new THREE.PlaneGeometry(2.1,.5),label('E · NEXT FLOOR'),[22,6.8,-18.56]).rotation.y=Math.PI;
 }
 height(x,z,current=0){return supportHeight(x,z,current);}
 blocked(x,z,feet=0,r=.34,height=1.8){for(const s of this.surfaces)if(s.blocks(x,z,feet,r,height))return true;for(const m of this.solids)if(m.parent&&intersectsBody(m.userData.obstacle,x,z,feet,r,height))return true;return false;}
 nearestDoor(p,max=2.6){let nearest=null,d=max;for(const door of this.doors){const dist=Math.hypot(p.x-door.center.x,p.z-door.center.z);if(dist<d&&Math.abs(p.y-1.65)<1.8&&door.cells.some(c=>c.hp>0)){nearest=door;d=dist;}}return nearest;}
 toggleDoor(d,forceOpen=false){if(!d)return false;d.open=forceOpen||!d.open;return true;}
 autoDoors(p){const d=this.nearestDoor(new THREE.Vector3(p.x,p.y+1.65,p.z),1.9);if(d&&!d.open)this.toggleDoor(d,true);}
 refreshBreach(surface,point){const edge=surface.edge;if(!edge||edge.type!=='wall'||this.navigation.nodes.has('p'+edge.id))return;for(let offset=-3.4;offset<=3.4;offset+=.2){const x=edge.x+(edge.axis==='x'?offset:0),z=edge.z+(edge.axis==='z'?offset:0);if(!surface.blocks(x,z,0,.34,1.95)){edge.breached=true;this.navigation.passage(edge,x,z);break;}}}
 damageHit(hit,amount){const s=hit.object.userData.surface;if(s){s.damage(hit.instanceId,amount,hit.point);return true;}const o=hit.object;if(o.userData.breakable){o.userData.obstacle.hp-=amount;if(o.userData.obstacle.hp<=0){const c=o.userData.obstacle;this.effects.rubble(o.position,new THREE.Vector3(c.sx,c.sy,c.sz));this.root.remove(o);this.targets=this.targets.filter(t=>t!==o);this.solids=this.solids.filter(t=>t!==o);}return true;}return false;}
 blast(p,radius,power){for(const s of this.surfaces){const b=s.bounds;if(p.x+radius<b.minX||p.x-radius>b.maxX||p.z+radius<b.minZ||p.z-radius>b.maxZ)continue;for(let i=0;i<s.cells.length;i++){const c=s.cells[i];if(c.hp<=0)continue;const dist=Math.hypot(p.x-c.x,p.y-c.y-s.lift,p.z-c.z);if(dist<radius)s.damage(i,power*Math.pow(1-dist/radius,1.1),new THREE.Vector3(c.x,c.y,c.z));}}
  for(const o of [...this.solids])if(o.userData.breakable){const dist=o.position.distanceTo(p);if(dist<radius)this.damageHit({object:o},power*(1-dist/radius));}
 }
 update(dt,p){for(const d of this.doors){const goal=d.open?3.5:0;d.lift=THREE.MathUtils.damp(d.lift,goal,8,dt);d.mesh.position.y=d.lift;}this.root.updateMatrixWorld(true);const r=roomAt(p.x,p.z);if(r!==null&&p.y<4)this.explored.add(r);this.lightingClock-=dt;if(this.lightingClock<=0){this.lightingClock=.4;const fixtures=[...this.fixtures].sort((a,b)=>a.distanceToSquared(p)-b.distanceToSquared(p));this.lights.forEach((l,i)=>{if(fixtures[i])l.position.copy(fixtures[i]);});}}
 dispose(){this.scene.remove(this.root);const geometries=new Set(),materials=new Set();this.root.traverse(o=>{if(o.isLight)o.dispose();if(o.isMesh){if(o.isInstancedMesh)o.dispose();geometries.add(o.geometry);for(const m of(Array.isArray(o.material)?o.material:[o.material]))materials.add(m);}});for(const g of geometries)g.dispose();for(const m of materials){if(m.userData.dynamicTexture)m.map?.dispose();m.dispose();}}
 drawMap(ctx,p,yaw,enemyPositions=[]){const w=ctx.canvas.width,h=ctx.canvas.height,scale=Math.min((w-22)/48,(h-24)/54),ox=w/2,oz=12+34*scale;ctx.clearRect(0,0,w,h);ctx.fillStyle='#0d1c19ec';ctx.fillRect(0,0,w,h);const point=(x,z)=>[ox+x*scale,oz+z*scale];for(const r of this.layout.rooms){const [x,z]=point(r.x-4,r.z-4);ctx.fillStyle=this.explored.has(r.id)?'#4b5e4a':'#1f3029';ctx.fillRect(x+.5,z+.5,8*scale-1,8*scale-1);}ctx.strokeStyle='#a1ac7a';ctx.lineWidth=1;const [sx,sz]=point(16,-33.6);ctx.strokeRect(sx,sz,8*scale,13.6*scale);ctx.fillStyle='#f0c777';ctx.font='bold 11px sans-serif';ctx.fillText('UP',sx+3,sz+12);
  for(const e of this.layout.edges){if(!this.explored.has(e.a)&&!this.explored.has(e.b))continue;const[x,z]=point(e.x,e.z);ctx.strokeStyle=e.type==='wall'&&!e.breached?'#a2ab90':e.type==='door'?'#d4af70':'#22382a';ctx.lineWidth=e.type==='wall'?2:1;ctx.beginPath();if(e.axis==='x'){ctx.moveTo(x-4*scale,z);ctx.lineTo(x+4*scale,z);}else{ctx.moveTo(x,z-4*scale);ctx.lineTo(x,z+4*scale);}ctx.stroke();if(e.type!=='wall'||e.breached){ctx.strokeStyle='#263d30';ctx.lineWidth=3;ctx.beginPath();if(e.axis==='x'){ctx.moveTo(x-scale,z);ctx.lineTo(x+scale,z);}else{ctx.moveTo(x,z-scale);ctx.lineTo(x,z+scale);}ctx.stroke();}}
  for(const e of enemyPositions){const[x,z]=point(e.x,e.z);ctx.fillStyle='#dc8e5d';ctx.beginPath();ctx.arc(x,z,2.5,0,Math.PI*2);ctx.fill();}const[x,z]=point(p.x,p.z);ctx.save();ctx.translate(x,z);ctx.rotate(-yaw);ctx.fillStyle='#ffe8aa';ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(-4,5);ctx.lineTo(4,5);ctx.closePath();ctx.fill();ctx.restore();
 }
}
