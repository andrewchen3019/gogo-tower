import * as THREE from 'three';
import {addDistrict} from './district.js';
import {MazeWorld} from './world.js';
import {box,ell,cylinder,mesh,mat,label,createTower} from './models.js';
import {seededRandom} from './layout.js';
import {BASE,ZONES,BUILDINGS,GENERATORS,TOWER_BLOCK,WATCHTOWERS,zoneAt,insideBuilding,doorPoint,outdoorLayout,outdoorNavigation,cityPlan} from './base-plan.js';
import {buildCity} from './city.js';
import {CITY,XL,ZL,insideBase} from './city-plan.js';
import {Vehicles,roadGraph} from './vehicles.js';
import {CityLife} from './city-life.js';
export {BASE,zoneAt,outdoorLayout,outdoorNavigation};
import {renderProp,batchDetails} from './rooms.js';
import {makePanel} from './voxels.js';

function fenceTexture(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.strokeStyle='#91a5aa';x.lineWidth=2;for(let i=-64;i<128;i+=16){x.beginPath();x.moveTo(i,0);x.lineTo(i+64,64);x.moveTo(i,64);x.lineTo(i+64,0);x.stroke();}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(12,2);return t;}
function fabricTexture(color){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle='#'+color.toString(16).padStart(6,'0');x.fillRect(0,0,64,64);for(let i=0;i<64;i+=8){x.fillStyle='#00000018';x.fillRect(i,0,3,64);}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(6,1);t.colorSpace=THREE.SRGBColorSpace;return t;}

export class ExteriorWorld extends MazeWorld{
 makeLayout(floor,seed){return{...outdoorLayout(seed),seed};}
 makeNavigation(){return outdoorNavigation(this.layout);}
 build(){
  this.outside=true;this.wallMaterial=mat(0x859090);this.searchlights=[];this.generators=[];this.fixtureSpots=[];
  const root=this.root,cement=mat(0x83908e,.87),steel=mat(0x445961,.42,.7),yellow=mat(0xe4bd65),red=mat(0xa8433a,.5,.3),olive=mat(0x56614a,.7,.2),sand=mat(0xa89a76,.95);
  this.solid(mat(0x39464b,.94),[0,-.18,45],[900,.36,1000],{body:false}).castShadow=false;
  // Gogo Tower stands in the middle of the base.
  const tower=createTower();tower.scale.set(2.5,1,2.5);tower.position.y=-.3;root.add(tower);
  this.solid(steel,[0,3,-3],[35,6,32]);
  mesh(root,new THREE.PlaneGeometry(10,1.2),label('MAIN ENTRANCE'),[0,5,16.4]);
  for(const x of [-4,4]){cylinder(root,steel,[x,1.5,18],.1,.1,3);ell(root,new THREE.MeshBasicMaterial({color:0xf4d7a2}),[x,3.1,18],[.16,.2,.16]);}
  // Blast doors seal the tower until every generator is down.
  const blast=this.solid(mat(0x5b5f57,.5,.6),[0,2.2,14.6],[7,4.4,.6]);const stripes=[];for(let i=-3;i<=3;i++){const s=box(root,yellow,[i*.95,2.2,14.95],[.35,4.2,.05]);s.rotation.z=.5;stripes.push(s);}const leaves=[-1,1].map(side=>{const g=new THREE.Group();g.position.set(side*1.75,0,14.25);root.add(g);box(g,mat(0x4d524b,.4,.7),[0,2.2,0],[3.5,4.4,.4]);box(g,red,[0,3.8,.22],[3.2,.3,.05]);return g;});
  this.blastDoor={solid:blast,stripes,leaves,open:false,amount:0};
  // Perimeter walls with razor wire; the gate is the way in.
  const wall=(x,z,w,d)=>{this.solid(cement,[x,2.5,z],[w,5,d]);box(root,mat(0x6d7775),[x,5.1,z],[w+.2,.2,d+.2]);for(const s of [-1,1])box(root,mat(0x9aa4a6,.3,.8),[x+(d>w?s*.3:0),5.45,z+(w>d?s*.3:0)],[w>d?w:.05,.05,w>d?.05:d]);};
  wall(-79.5,BASE.z1,141,1);wall(79.5,BASE.z1,141,1);wall(0,BASE.z0,301,1);wall(BASE.x0,5,1,310);wall(BASE.x1,5,1,310);
  for(const x of [-9.5,9.5]){this.solid(cement,[x,3,BASE.z1],[2,6,2]);box(root,yellow,[x,6.05,BASE.z1],[2.1,.1,2.1]);}
  mesh(root,new THREE.PlaneGeometry(16,1.4),label('GOGO TOWER MILITARY BASE','#f5c879','#1b2826'),[0,7.2,BASE.z1+.8]).rotation.y=0;box(root,steel,[0,7.2,BASE.z1+.7],[16.4,1.6,.12]);
  const arm=box(root,mat(0xd9d4c4),[-4,1.1,BASE.z1+3],[8,.15,.15]);arm.rotation.z=.9;box(root,red,[-1,3.3,BASE.z1+3],[.2,.2,.18]);
  for(const x of [-14,14]){this.solid(cement,[x,1.4,BASE.z1-6],[4,2.8,3],{flammable:true});box(root,steel,[x,3.1,BASE.z1-6],[4.3,.25,3.4]);box(root,new THREE.MeshStandardMaterial({color:0x93b5bc,transparent:true,opacity:.3}),[x,2,BASE.z1-4.48],[3.8,1.2,.03]);}
  // Watchtowers with sentries and sweeping searchlights.
  for(const [i,[x,z]]of WATCHTOWERS.entries()){for(const dx of [-1.6,1.6])for(const dz of [-1.6,1.6]){cylinder(root,steel,[x+dx,3,z+dz],.12,.12,6);}this.solid(steel,[x,3,z],[1.2,6,1.2]).visible=false;box(root,mat(0x5a5f55),[x,6.1,z],[4,.25,4]);for(const [dx,dz,w,d]of [[0,2,4,.1],[0,-2,4,.1],[2,0,.1,4],[-2,0,.1,4]])box(root,mat(0x5a5f55),[x+dx,6.7,z+dz],[w,1,d]);box(root,mat(0x3c4641),[x,8.3,z],[4.4,.2,4.4]);for(const dx of [-1.9,1.9])for(const dz of [-1.9,1.9])box(root,steel,[x+dx,7.5,z+dz],[.1,2.2,.1]);
   if(i<4){const spot=new THREE.SpotLight(0xd4e7ea,i<2?220:120,130,.3,.6,1.2);spot.position.set(x,9,z);spot.target.position.set(0,0,z<0?-90:90);root.add(spot,spot.target);this.searchlights.push(spot);}}
  this.addZones({cement,steel,yellow,red,olive,sand});
  for(const b of this.layout.buildings)this.building(b);
  for(const g of this.layout.generators)this.generator(g);
  // Lamps and loudspeakers along the base roads.
  for(const [x,z]of [[-6,130],[6,100],[-6,70],[6,40],[-81,126],[81,114],[-81,66],[81,54],[-81,-66],[81,-78],[-36,34],[36,22]]){cylinder(root,steel,[x,3.5,z],.08,.12,7);ell(root,new THREE.MeshBasicMaterial({color:0xffdc9c}),[x,7,z],[.3,.1,.3]);this.solid(steel,[x,3.5,z],[.3,7,.3],{flammable:true}).visible=false;}
  for(const [x,z]of [[0,150],[-40,28],[40,28],[0,-40]]){const l=new THREE.PointLight(0xffd49c,30,26,1.6);l.position.set(x,6.5,z);root.add(l);}
  for(const [x,z]of this.layout.speakers){cylinder(root,steel,[x,3,z],.07,.07,6);for(const r of [0,Math.PI/2,Math.PI,-Math.PI/2]){const h=cylinder(root,mat(0x2c3437),[x+Math.sin(r)*.35,5.8,z+Math.cos(r)*.35],.08,.22,.4);h.rotation.x=Math.PI/2;h.rotation.z=r;}}
  const moon=ell(root,new THREE.MeshBasicMaterial({color:0xf6e8bc}),[-75,112,-130],[4,4,4]);const stars=new THREE.BufferGeometry(),points=[];const rand=seededRandom(99);for(let i=0;i<250;i++)points.push((rand()-.5)*400,35+rand()*150,-100-rand()*150);stars.setAttribute('position',new THREE.Float32BufferAttribute(points,3));root.add(new THREE.Points(stars,new THREE.PointsMaterial({color:0xb9ced5,size:.17})));
  addDistrict(this);
  batchDetails(this.detail);this.detail.traverse(o=>{if(o.isMesh)o.castShadow=false;});
  // Gogo City around the base: streets, every building, parked cars, traffic and pedestrians.
  const plan=cityPlan();this.cityPlan=plan;this.city=buildCity(this,plan);this.vehicles=new Vehicles(this.scene,plan,roadGraph(plan.nav));this.life=new CityLife(this.scene,plan);
  this.cityBuildings=new Map();for(const b of plan.buildings){const k=Math.floor(b.x/60)+','+Math.floor(b.z/60);if(!this.cityBuildings.has(k))this.cityBuildings.set(k,[]);this.cityBuildings.get(k).push(b);}
 }
 // The city building (if any) that contains a point.
 cityBuildingAt(x,z,pad=0){const cx=Math.floor(x/60),cz=Math.floor(z/60);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const b of this.cityBuildings?.get((cx+i)+','+(cz+j))||[])if(Math.abs(x-b.x)<b.w/2+pad&&Math.abs(z-b.z)<b.d/2+pad)return b;return null;}
 dispose(){this.city?.dispose();this.vehicles?.dispose();this.life?.dispose();super.dispose();}
 // Scenery for each district of the base. Solid things block movement and can burn.
 addZones({cement,steel,yellow,red,olive,sand}){
  const root=this.root,S=(m,p,s,o={flammable:true})=>this.solid(m,p,s,o);
  const sandbags=(x,z,len,along)=>{S(sand,[x,.55,z],along?[len,1.1,.9]:[.9,1.1,len]);for(let i=0;i<len/.7;i++)ell(this.detail,sand,[x+(along?-len/2+.35+i*.7:0),1.15,z+(along?0:-len/2+.35+i*.7)],[.36,.14,.36]);};
  const vehicle=(x,z,rot=0,color=0x51635f)=>{const ns=Math.abs(Math.sin(rot))<.5;S(mat(color),[x,1.2,z],ns?[3,2.4,6]:[6,2.4,3]).visible=false;const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rot;root.add(g);box(g,mat(color+0x0a0a0a),[0,1.9,-.7],[2.8,1.2,2.5]);box(g,mat(0x203f50,.18,.6),[0,2,.57],[2.5,.7,.04]);for(const dx of [-1.55,1.55])for(const dz of [-1.8,1.8]){const t=cylinder(g,mat(0x172023),[dx,.55,dz],.55,.55,.3);t.rotation.z=Math.PI/2;}box(g,mat(color),[0,.9,0],[3,1.2,6]);};
  const tank=(x,z,rot=0)=>{S(olive,[x,1.1,z],[4.2,2.2,4.2]).visible=false;const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=rot;root.add(g);box(g,olive,[0,.8,0],[3.4,1.1,5.6]);box(g,mat(0x2a2f27),[0,.45,0],[3.8,.9,5.2]);box(g,olive,[0,1.75,-.3],[2.2,.8,2.4]);const b=cylinder(g,olive,[0,1.85,2.3],.14,.14,3.2);b.rotation.x=Math.PI/2;};
  const flagpole=(x,z,color)=>{cylinder(root,steel,[x,5,z],.07,.07,10);box(root,mat(color),[x+.9,9.1,z],[1.7,1.1,.04]);};
  // Training yard: targets, low crawl walls and sandbags.
  for(let i=0;i<5;i++){const x=-60+i*7;S(mat(0x8b7754),[x,1.15,112],[1.2,2.3,.3]);box(root,mat(0xd4d8d1),[x,1.8,111.8],[1,1,.04]);ell(root,red,[x,1.8,111.75],[.22,.22,.02]);}
  for(let i=0;i<4;i++){S(mat(0x8b7754),[-55+i*9,1.6,80],[5,1.4,.4]);}for(let i=0;i<4;i++)sandbags(-62+i*10,70,4,true);
  // Parade ground with flags; gun emplacements with tanks and sandbag rings.
  for(let i=0;i<5;i++)flagpole(-60+i*10,55,[0xa8433a,0xd7a34b,0x4a6170,0xa8433a,0xd7a34b][i]);box(this.detail,mat(0x6d7062),[-38,.03,44],[44,.02,16]);
  tank(30,44,0);tank(52,44,.4);for(const [x,z]of [[18,52],[64,52]]){sandbags(x,z-3,5,true);sandbags(x-2.5,z,5,false);sandbags(x+2.5,z,5,false);}
  // Motor pool: rows of trucks and fuel bowsers.
  for(let i=0;i<4;i++){vehicle(90+i*8,82,0);vehicle(90+i*8,102,Math.PI,0x5d6a52);}tank(130,110,Math.PI/2);
  // Power station: transformers, pylons and cable runs.
  for(const [x,z]of [[-125,-25],[-125,10],[-92,-28]]){S(mat(0x7a827f,.5,.5),[x,1.5,z],[4,3,3]);for(let i=0;i<4;i++)cylinder(root,mat(0xc9c2a8),[x-1.4+i*.95,3.3,z],.12,.12,.8);}
  for(const z of [-35,30]){cylinder(root,steel,[-135,6,z],.2,.2,12);box(root,steel,[-135,11,z],[4,.2,.2]);}
  // Radar station: a big dish on a tower.
  S(steel,[122,3,-8],[2.4,6,2.4]);const dish=mesh(this.root,new THREE.SphereGeometry(4.5,24,12,0,Math.PI*2,0,Math.PI/3.2),mat(0xc9d0d1,.4,.5),[122,7.8,-8]);dish.rotation.x=-1.1;dish.material.side=THREE.DoubleSide;this.radarDish=dish;
  // Headquarters lawn, communications mast.
  box(this.detail,mat(0x4f6a45),[-38,.03,-80],[40,.02,10]);for(const x of [-52,-24])flagpole(x,-86,0xa8433a);
  S(steel,[-125,6,-90],[1.4,12,1.4]);for(let y=2;y<24;y+=3)box(root,steel,[-125,y,-90],[1.8,.12,1.8]);cylinder(root,steel,[-125,18,-90],.12,.08,12);ell(root,new THREE.MeshBasicMaterial({color:0xff5040}),[-125,24.2,-90],[.2,.2,.2]);
  // Helipad with a parked helicopter.
  const pad=mesh(this.detail,new THREE.CircleGeometry(11,40),mat(0x3d4446,.9),[38,.04,-108]);pad.rotation.x=-Math.PI/2;const ring=mesh(this.detail,new THREE.RingGeometry(9.6,10.1,48),mat(0xe3d7a1),[38,.05,-108]);ring.rotation.x=-Math.PI/2;for(const dx of [-2.2,2.2])box(this.detail,mat(0xe3d7a1),[38+dx,.05,-108],[.6,.01,6]);box(this.detail,mat(0xe3d7a1),[38,.05,-108],[4.4,.01,.6]);
  S(olive,[38,1.6,-108],[3.4,3.2,9]).visible=false;const heli=new THREE.Group();heli.position.set(38,0,-108);this.root.add(heli);ell(heli,olive,[0,1.8,1],[1.8,1.5,3]);box(heli,olive,[0,1.7,-4.5],[.5,.6,5]);box(heli,olive,[0,2.6,-6.8],[.1,1.4,1]);box(heli,mat(0x203f50,.18,.6),[0,2.1,3.2],[1.4,.8,.3]);cylinder(heli,steel,[0,3.4,1],.12,.12,.6);for(const r of [0,Math.PI/2])box(heli,mat(0x222a2c),[0,3.7,1],[.25,.06,13]).rotation.y=r;for(const dx of [-1.2,1.2])box(heli,steel,[dx,.15,1],[.1,.1,4.5]);
  // Fuel depot: big tanks.
  for(const [x,z]of [[124,-86],[124,-112],[124,-134]]){S(mat(0xb3b6a9,.4,.4),[x,3,z],[7.6,6,7.6]).visible=false;cylinder(root,mat(0xb3b6a9,.4,.4),[x,3,z],3.8,3.8,6);box(root,red,[x,3,z+3.85],[2.5,.4,.05]);}
  // Plaza: planters and jersey barriers around the tower.
  for(const x of [-40,-25,25,40]){S(mat(0x7c8582),[x,.45,22],[4,.9,1]);}
  for(const [x,z]of [[-55,0],[55,0],[-55,-30],[55,-30]]){S(cement,[x,.45,z],[5,.9,3]);for(let i=0;i<4;i++)ell(root,mat(0x3c654b),[x-1.6+i,1,z],[.8,.8,1]);}
 }
 // Enterable building with destructible walls, real doors, windows, a roof and furniture.
 building(b){
  const wallMat=b.tent?new THREE.MeshStandardMaterial({map:fabricTexture(b.color),roughness:1}):mat(b.color,.9),h=b.h;
  const sides=[['n',b.x,b.z-b.d/2,'x',b.w],['s',b.x,b.z+b.d/2,'x',b.w],['w',b.x-b.w/2,b.z,'z',b.d],['e',b.x+b.w/2,b.z,'z',b.d]];
  for(const [side,x,z,axis,len]of sides){const doors=b.doors.filter(d=>d[0]===side).map(d=>({at:d[1],width:2.42,bottom:-1,top:3.31}));const windows=[];if(!b.tent)for(let a=-len/2+3;a<=len/2-3;a+=6)if(!doors.some(d=>Math.abs(d.at-a)<2.6))windows.push({at:a,width:1.6,bottom:1.2,top:2.4});
   const s=this.panel(x,z,axis,'wall',null,{width:len,height:h,openings:[...doors,...windows],material:wallMat});
   for(const d of b.doors.filter(d=>d[0]===side)){const p=axis==='x'?{x:x+d[1],z}:{x,z:z+d[1]};this.door({id:b.id+side+d[1],x:p.x,z:p.z,axis});}}
  if(b.partitions){const P=b.partitions,z=b.z+P.z;this.panel(b.x,z,'x','wall',null,{width:b.w,height:h,openings:P.openings.map(at=>({at,width:2.42,bottom:-1,top:3.31})),material:wallMat});for(const x of P.walls){const len=b.d/2+P.z;this.panel(b.x+x,b.z-b.d/2+len/2,'z','wall',null,{width:len,height:h,material:wallMat});}}
  this.solid(b.tent?new THREE.MeshStandardMaterial({map:fabricTexture(b.color-0x101010),roughness:1}):mat(0x4b5450,.8),[b.x,h+.15,b.z],[b.w+.5,.3,b.d+.5],{body:false});
  box(this.detail,mat(0x6b6e64,.9),[b.x,.03,b.z],[b.w-.3,.03,b.d-.3]).castShadow=false;
  for(let i=-1;i<=1;i++)box(this.detail,new THREE.MeshBasicMaterial({color:0xf2e2bc}),[b.x+i*b.w/3,h-.04,b.z],[1.6,.04,.4]);
  const main=b.doors[0],sp=doorPoint(b,main,.15),sign=mesh(this.root,new THREE.PlaneGeometry(Math.min(8,b.name.length*.42),.6),label(b.name,'#f0d18e','#1b2826'),[sp.x,Math.min(h-.4,3.8),sp.z]);sign.rotation.y=main[0]==='n'?Math.PI:main[0]==='e'?Math.PI/2:main[0]==='w'?-Math.PI/2:0;sign.material.side=THREE.DoubleSide;
  b.props.forEach(([kind,lx,lz,rot],i)=>renderProp(this,{id:b.id+'-'+i,kind,x:b.x+lx,z:b.z+lz,rot}));
 }
 // Power generators: destroy all three to open the tower's blast doors.
 generator(g){
  const root=this.root,body=mat(0x5d6b5a,.6,.4),hp=420,grp=new THREE.Group();grp.position.set(g.x,0,g.z);root.add(grp);
  box(grp,body,[0,1.2,0],[3.4,2.4,2.4]);box(grp,mat(0x3a423a),[0,2.5,0],[3.6,.2,2.6]);for(let i=0;i<6;i++)box(grp,mat(0x2a302a),[-1.3+i*.52,1.2,1.21],[.1,1.6,.04]);const m=cylinder(grp,mat(0x7d898b,.4,.6),[0,1.4,-.2],.7,.7,3.2);m.rotation.z=Math.PI/2;
  const lamp=ell(grp,new THREE.MeshBasicMaterial({color:0x6dff9a}),[1.3,2.75,0],[.15,.15,.15]);mesh(grp,new THREE.PlaneGeometry(2.6,.5),label('GENERATOR '+(Number(g.id.split(':')[1])+1),'#ffdc8a','#1b2826'),[0,1.9,1.24]);
  for(const [x,z,w,d]of [[0,-3.3,7,.12],[0,3.3,7,.12],[-3.5,0,.12,6.6]])box(root,mat(0x91a5aa,.4,.6),[g.x+x,1,g.z+z],[w,2,d]);
  const c=box(root,mat(0),[g.x,1.25,g.z],[3.4,2.5,2.4]);c.visible=false;c.userData.obstacle={x:g.x,y:1.25,z:g.z,sx:3.4,sy:2.5,sz:2.4,hp:Infinity,max:Infinity};
  const item={id:g.id,kind:'generator',generator:true,name:g.name,group:grp,colliders:[c],hp,max:hp,fuel:60,burn:0,x:g.x,z:g.z,y:1.4,h:2.6,radius:1.7,flammable:true,destroyed:false,lamp};c.userData.item=item;this.targets.push(c);this.solids.push(c);this.items.push(item);this.generators.push(item);
 }
 generatorsLeft(){return this.generators.filter(g=>!g.destroyed).length;}
 setBlastOpen(open){if(this.blastDoor.open===open)return;this.blastDoor.open=open;if(open){this.solids=this.solids.filter(s=>s!==this.blastDoor.solid);this.targets=this.targets.filter(s=>s!==this.blastDoor.solid);this.blastDoor.solid.visible=false;for(const s of this.blastDoor.stripes)s.visible=false;}}
 height(x,z){const W=BASE.walk;return x>=W.x0&&x<=W.x1&&z>=W.z0&&z<=W.z1?0:null;}
 ceilingAt(x,z){const b=insideBuilding(x,z);if(b)return b.h-.05;return this.cityBuildingAt(x,z)?4.3:Infinity;}
 safeStep(from,to,r=.32){const W=BASE.walk;return to.x>=W.x0+r&&to.x<=W.x1-r&&to.z>=W.z0+r&&to.z<=W.z1-r;}
 roomAt(x,z){const b=this.cityBuildingAt(x,z);return{name:b?b.name:zoneAt(x,z),type:null,building:b};}
 update(dt,p,actors){super.update(dt,p,actors);const t=performance.now()*.0002;for(let i=0;i<this.searchlights.length;i++){const l=this.searchlights[i];l.target.position.x=Math.sin(t+i*2)*(i<2?60:110);l.target.position.z=(i<2?110:-90)+Math.cos(t*1.3+i)*35;}
  if(this.radarDish)this.radarDish.rotation.y+=dt*.6;for(const g of this.generators)if(!g.destroyed)g.lamp.visible=Math.sin(performance.now()*.006+g.x)>-.2;else g.lamp.visible=false;
  const b=this.blastDoor;b.amount=THREE.MathUtils.damp(b.amount,b.open?1:0,1.6,dt);b.leaves.forEach((l,i)=>l.position.x=(i?1:-1)*(1.75+b.amount*3.4));}
 atEntrance(p){return this.blastDoor.open&&Math.abs(p.x)<2.7&&p.z<16.4&&p.z>13.5;}
 drawMap(ctx,p,yaw,bears=[],{radius=12,expanded=false,time=0,...extras}={}){
  const w=ctx.canvas.width,h=ctx.canvas.height,L=this.layout;ctx.clearRect(0,0,w,h);ctx.fillStyle='#10212a';ctx.fillRect(0,0,w,h);
  const view=expanded?490:Math.max(45,radius+12),cx=expanded?0:p.x,cz=expanded?45:p.z,scale=Math.min(w,h)/2/view,P=(x,z)=>[w/2+(x-cx)*scale,h/2+(z-cz)*scale];
  const rect=(x0,z0,x1,z1,fill,stroke)=>{const [a,b]=P(x0,z0),[c,d]=P(x1,z1);if(fill){ctx.fillStyle=fill;ctx.fillRect(a,b,c-a,d-b);}if(stroke){ctx.strokeStyle=stroke;ctx.strokeRect(a,b,c-a,d-b);}};
  
  rect(BASE.x0,BASE.z0,BASE.x1,BASE.z1,'#1b2d28',null);ctx.lineWidth=1;const C=this.cityPlan,vis=(x0,z0,x1,z1)=>x1>cx-view*1.5&&x0<cx+view*1.5&&z1>cz-view*1.5&&z0<cz+view*1.5;
  for(const blk of C.blocks)if(vis(blk.x0,blk.z0,blk.x1,blk.z1))rect(blk.x0+CITY.road/2,blk.z0+CITY.road/2,blk.x1-CITY.road/2,blk.z1-CITY.road/2,blk.park?'#2f4a33':'#2a3833',null);
  ctx.strokeStyle='#4a5653';ctx.lineCap='butt';ctx.lineWidth=Math.max(1.5,CITY.road*scale);for(const [[x0,z0],[x1,z1]]of C.roads){const [a,b]=P(x0,z0),[c,d]=P(x1,z1);ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke();}
  for(const b of C.buildings)if(vis(b.x-b.w/2,b.z-b.d/2,b.x+b.w/2,b.z+b.d/2))rect(b.x-b.w/2,b.z-b.d/2,b.x+b.w/2,b.z+b.d/2,b.shop==='police'?'#3d4e7a':'#56605a',expanded?null:'#7d877c');
  if(!expanded&&scale>1.2){ctx.font='bold 7px sans-serif';ctx.textAlign='center';ctx.fillStyle='#e4d7a8cc';for(const b of C.buildings){if(Math.abs(b.x-cx)>view||Math.abs(b.z-cz)>view)continue;const [x,z]=P(b.x,b.z);ctx.fillText(b.name.toUpperCase().slice(0,18),x,z+3);}}
  ctx.strokeStyle='#33433f';ctx.lineWidth=Math.max(2,L.roadWidth*scale*.7);for(const [[x0,z0],[x1,z1]]of L.roads){const [a,b]=P(x0,z0),[c,d]=P(x1,z1);ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke();}
  ctx.lineWidth=2;ctx.strokeStyle='#8a9a96';const [g0]=P(BASE.gate.x0,0),[g1]=P(BASE.gate.x1,0),[,gz]=P(0,BASE.z1),[l,t]=P(BASE.x0,BASE.z0),[r]=P(BASE.x1,0);ctx.beginPath();ctx.moveTo(g0,gz);ctx.lineTo(l,gz);ctx.lineTo(l,t);ctx.lineTo(r,t);ctx.lineTo(r,gz);ctx.lineTo(g1,gz);ctx.stroke();
  ctx.lineWidth=1;for(const b of L.buildings)rect(b.x-b.w/2,b.z-b.d/2,b.x+b.w/2,b.z+b.d/2,'#5d6a5c','#a2ab90');
  rect(TOWER_BLOCK.x0,TOWER_BLOCK.z0,TOWER_BLOCK.x1,TOWER_BLOCK.z1,'#7f8c88','#f4d49b');
  ctx.font='bold '+Math.max(8,Math.round(scale*5))+'px sans-serif';ctx.textAlign='center';ctx.fillStyle='#f4d49b';const [tx,tz]=P(0,-3);ctx.fillText(this.blastDoor.open?'TOWER':'SEALED',tx,tz+3);
  for(const g of this.generators){const [x,z]=P(g.x,g.z);ctx.fillStyle=g.destroyed?'#5a5a5a':'#ff6b4a';ctx.beginPath();ctx.moveTo(x,z-6);ctx.lineTo(x+5,z+4);ctx.lineTo(x-5,z+4);ctx.closePath();ctx.fill();ctx.fillStyle='#fff';ctx.font='bold 8px sans-serif';ctx.fillText(g.destroyed?'×':'⚡',x,z+3);}
  if(expanded){ctx.font='bold 6px sans-serif';ctx.fillStyle='#c9cba5cc';for(const zn of L.zones){if(zn.name==='Gogo City'||zn.name==='Tower plaza')continue;const [x,z]=P((zn.x0+zn.x1)/2,(zn.z0+zn.z1)/2),words=zn.name.toUpperCase().split(' ');ctx.fillText(words[0],x,z-9);if(words.length>1)ctx.fillText(words.slice(1).join(' '),x,z-2);}}
  const [px,pz]=P(p.x,p.z);ctx.strokeStyle='#dc8e5d55';ctx.beginPath();ctx.arc(px,pz,radius*scale,0,Math.PI*2);ctx.stroke();
  for(const c of extras.cars||[]){const [x,y]=P(c.x,c.z);ctx.fillStyle='#8fc3e0';ctx.fillRect(x-1.5,y-1.5,3,3);}
  // Story contacts (gold stars) and the supply truck; off-screen ones sit on the edge, pointing the way.
  const edge=(x,y)=>{const m=10,inside=x>m&&x<w-m&&y>m&&y<h-m-12;return[Math.max(m,Math.min(w-m,x)),Math.max(m,Math.min(h-m-12,y)),inside];};
  const star=(x,y,r)=>{ctx.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.45:r;ctx.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q);}ctx.closePath();ctx.fill();};
  ctx.textAlign='center';for(const c of extras.contacts||[]){const [x,y,inside]=edge(...P(c.x,c.z));ctx.fillStyle='#ffd27a';star(x,y,inside?6:4.5);if(inside||expanded){ctx.font='bold 7px sans-serif';ctx.fillText(c.label.toUpperCase(),x,y-8);}}
  if(extras.truck){const [x,y,inside]=edge(...P(extras.truck.x,extras.truck.z));ctx.fillStyle='#f2efe6';ctx.fillRect(x-3.5,y-2.5,7,5);if(inside){ctx.font='bold 7px sans-serif';ctx.fillText('TRUCK',x,y-6);}}
  for(const g of bears){const [x,y]=P(g.x,g.z);ctx.fillStyle=g.seen?'#ff6b4a':'#e18b64';ctx.fillRect(x-2.5,y-2.5,5,5);}
  ctx.save();ctx.translate(px,pz);ctx.rotate(-yaw);ctx.fillStyle='#ffebaa';ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(-4.5,5);ctx.lineTo(4.5,5);ctx.closePath();ctx.fill();ctx.restore();
  ctx.fillStyle='#c9cba5';ctx.font='bold 9px sans-serif';ctx.textAlign='left';ctx.fillText((insideBase(p.x,p.z)?'BASE RADAR ':'CITY RADAR ')+Math.round(radius)+' m · '+this.generatorsLeft()+' GENERATORS LEFT'+(extras.wanted?' · WANTED '+'★'.repeat(extras.wanted):''),6,h-7);
 }
}
