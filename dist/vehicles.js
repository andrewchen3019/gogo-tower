import * as THREE from 'three';
import {Batch} from './city.js';
import {CAR_TYPES,CAR_COLORS} from './city-plan.js';
import {seededRandom} from './layout.js';
// Cars: one merged mesh each (body, glass, lights and wheels), arcade bicycle-model driving,
// collisions with buildings, street furniture and other cars, damage, smoke and explosions,
// parked cars along the kerbs and traffic that follows the road network.
export const SPEC={
 sedan:{L:4.5,W:1.9,H:1.45,max:30,acc:10,hp:260},hatch:{L:3.8,W:1.8,H:1.5,max:27,acc:10.5,hp:220},coupe:{L:4.3,W:1.85,H:1.25,max:36,acc:13,hp:220},
 taxi:{L:4.6,W:1.9,H:1.5,max:30,acc:10,hp:260},van:{L:5.2,W:2.1,H:2.3,max:24,acc:7.5,hp:340},pickup:{L:5.3,W:2,H:1.8,max:28,acc:9,hp:320}
};
const hex=c=>[((c>>16)&255)/255,((c>>8)&255)/255,(c&255)/255];
const bodyMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:.35}),wreckMat=new THREE.MeshStandardMaterial({color:0x1b1916,roughness:1}),wheelGeo=new THREE.CylinderGeometry(.37,.37,.26,14),wheelMat=new THREE.MeshStandardMaterial({color:0x151719,roughness:.85}),hitMat=new THREE.MeshBasicMaterial({visible:false});
wheelGeo.rotateZ(Math.PI/2);const wheelFlat=wheelGeo.toNonIndexed(),hubFlat=new THREE.CylinderGeometry(.2,.2,.02,10).rotateZ(Math.PI/2).toNonIndexed();bodyMat.userData.surface='paint';
const geoCache=new Map();
function carGeometry(type,color){const key=type+color;if(geoCache.has(key))return geoCache.get(key);const s=SPEC[type],B=new Batch(),paint=hex(type==='taxi'?0xe8b923:color),glass=[.12,.18,.22],dark=[.08,.08,.09],chrome=[.75,.76,.78],L=s.L,W=s.W;
 const low=type==='coupe'?.5:.6;B.box('b',0,.38+low/2,0,W,low,L,paint);
 if(type==='van'){B.box('b',0,1.5,-.2,W-.02,1.4,L-1.2,paint);B.box('b',0,1.35,L/2-.85,W-.1,.9,.6,glass);B.box('b',W/2,1.55,-.3,.02,.5,L-1.8,glass);B.box('b',-W/2,1.55,-.3,.02,.5,L-1.8,glass);}
 else if(type==='pickup'){B.box('b',0,1.25,.55,W-.1,.75,1.9,glass);B.box('b',0,1.65,.55,W-.12,.08,1.8,paint);for(const x of [-W/2+.06,W/2-.06])B.box('b',x,1.05,-1.35,.1,.4,2.2,paint);B.box('b',0,1.05,-2.45,W,.4,.1,paint);}
 else{const cab=type==='coupe'?[.5,1.85]:type==='hatch'?[.62,2]:[.6,2.2],cz=type==='hatch'?-.2:-.1;B.box('b',0,.38+low+cab[0]/2,cz,W-.16,cab[0],cab[1],glass);B.box('b',0,.38+low+cab[0]+.04,cz,W-.2,.08,cab[1]-.3,paint);for(const x of [-W/2+.1,W/2-.1])B.box('b',x,.38+low+cab[0]/2,cz,.06,cab[0],.12,paint);}
 if(type==='taxi'){B.box('b',0,1.62,-.1,.7,.22,.3,[.95,.95,.9]);for(let i=0;i<5;i++)B.box('b',-W/2+.01,.75,-1.5+i*.6,.02,.12,.3,i%2?dark:[.95,.95,.9]);}
 for(const z of [L/2,-L/2])B.box('b',0,.45,z,W+.04,.22,.12,dark);
 for(const x of [-W/2+.3,W/2-.3]){B.box('b',x,.75,L/2+.01,.36,.16,.04,[1,.95,.75]);B.box('b',x,.75,-L/2-.01,.36,.14,.04,[.8,.1,.08]);}
 B.box('b',0,.66,L/2+.02,W*.45,.18,.03,chrome);
 // Wheels are merged into the body: one draw call per car.
 for(const [wx,wz]of [[-W/2+.08,L*.32],[W/2-.08,L*.32],[-W/2+.08,-L*.32],[W/2-.08,-L*.32]]){B.mesh('b',wheelFlat,wx,.37,wz,1,1,1,[.05,.05,.055]);B.mesh('b',hubFlat,wx+(wx<0?-.135:.135),.37,wz,1,1,1,chrome);}
 const g=B.b('b').geometry();geoCache.set(key,g);return g;}
export class Car{
 constructor(scene,{type='sedan',color=0xb23a32,x=0,z=0,heading=0,parked=true}={}){
  this.type=type;this.spec=SPEC[type]||SPEC.sedan;this.color=color;this.x=x;this.z=z;this.heading=heading;this.speed=0;this.steer=0;this.hp=this.spec.hp;this.parked=parked;this.driver=null;this.wrecked=false;this.smoke=0;this.spin=0;
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=heading;scene.add(g);this.group=g;
  this.body=new THREE.Mesh(carGeometry(type,color),bodyMat);this.body.castShadow=true;this.body.receiveShadow=true;g.add(this.body);
  const s=this.spec;
  this.hitbox=new THREE.Mesh(new THREE.BoxGeometry(s.W,s.H,s.L),hitMat);this.hitbox.position.y=s.H/2+.1;this.hitbox.userData.car=this;g.add(this.hitbox);
 }
 get forward(){return{x:Math.sin(this.heading),z:Math.cos(this.heading)};}
 // Points around the car's outline, for collision tests.
 outline(x=this.x,z=this.z,h=this.heading){const s=this.spec,c=Math.cos(h),n=Math.sin(h),pts=[];for(const [a,b]of [[-s.W/2,s.L/2],[s.W/2,s.L/2],[-s.W/2,-s.L/2],[s.W/2,-s.L/2],[0,s.L/2+.1],[0,-s.L/2-.1],[-s.W/2-.05,0],[s.W/2+.05,0]])pts.push({x:x+a*c+b*n,z:z-a*n+b*c});return pts;}
 contains(px,pz,pad=0){const s=this.spec,dx=px-this.x,dz=pz-this.z,c=Math.cos(this.heading),n=Math.sin(this.heading),lx=dx*c-dz*n,lz=dx*n+dz*c;return Math.abs(lx)<s.W/2+pad&&Math.abs(lz)<s.L/2+pad;}
 // One physics step. input: {throttle, brake, steer (-1..1), handbrake}. Returns impact speed on a crash.
 drive(dt,input,blocked){if(this.wrecked){this.speed*=Math.exp(-dt*3);return 0;}const s=this.spec;// Speed-sensitive steering: full lock when parking, a gentle angle at speed; the wheel turns in gradually and recentres quicker, so a quick tap is a small correction.
  const lock=.6/(1+Math.abs(this.speed)/10),want=(input.steer||0)*lock,rate=Math.abs(want)>Math.abs(this.steer)&&Math.sign(want||1)===Math.sign(this.steer||want||1)?3:5;this.steer+=(want-this.steer)*Math.min(1,dt*rate);
  let a=0;if(input.throttle)a+=this.speed>-.5?s.acc:s.acc*2.2;if(input.brake)a-=this.speed>.5?s.acc*2:s.acc*.55;a-=this.speed*.18+Math.sign(this.speed)*.6;if(input.handbrake)a-=Math.sign(this.speed)*14;if(!input.throttle&&!input.brake&&Math.abs(this.speed)<.6)this.speed=0;
  this.speed=Math.max(-9,Math.min(s.max,this.speed+a*dt));const grip=input.handbrake?1.6:1;this.heading+=Math.max(-1.6,Math.min(1.6,this.speed*Math.tan(this.steer)/(s.L*.7)*grip))*dt;
  const nx=this.x+Math.sin(this.heading)*this.speed*dt,nz=this.z+Math.cos(this.heading)*this.speed*dt;
  if(blocked(this,nx,nz,this.heading)){const impact=Math.abs(this.speed);this.speed*=-.28;if(impact>6)this.damage((impact-6)*7);return impact;}
  this.x=nx;this.z=nz;return 0;}
 damage(n){if(this.wrecked||n<=0)return;this.hp-=n;if(this.hp<=0){this.hp=0;this.wrecked=true;this.body.material=wreckMat;this.onWrecked?.(this);}}
 sync(dt){this.group.position.set(this.x,0,this.z);this.group.rotation.y=this.heading;this.spin+=this.speed*dt/.37;this.body.position.y=Math.abs(this.speed)>1?Math.sin(this.spin*.7)*.012:0;}
 dispose(){this.group.removeFromParent();this.hitbox.geometry.dispose();}
}
// All cars in the city: parked ones from the plan (shown near the player), traffic, and the one
// the player is driving.
export class Vehicles{
 constructor(scene,plan,roadGraph){this.scene=scene;this.cars=[];this.traffic=[];this.graph=roadGraph;this.clock=0;
  for(const p of plan.parked){const c=new Car(scene,{type:p.type,color:p.color,x:p.x,z:p.z,heading:p.heading,parked:true});c.group.visible=false;this.cars.push(c);}
  this.rand=seededRandom(77);}
 hitboxes(){return this.cars.filter(c=>c.group.visible).map(c=>c.hitbox);}
 nearestEnterable(p,max=3.2){let best=null,d=max;for(const c of this.cars){if(c.wrecked||!c.group.visible)continue;const dd=Math.hypot(c.x-p.x,c.z-p.z)-c.spec.W/2;if(dd<d){d=dd;best=c;}}return best;}
 // Movement blocked by any car (for the player, bears and pedestrians).
 blocks(x,z,r=.35,except=null){for(const c of this.cars){if(c===except||Math.abs(c.x-x)>6||Math.abs(c.z-z)>6)continue;if(c.contains(x,z,r))return c;}return null;}
 carBlocked(world){return(car,x,z,h)=>{for(const p of car.outline(x,z,h)){if(world.blocked(p.x,p.z,.25,.18,1))return true;}for(const o of this.cars){if(o===car||Math.abs(o.x-x)>8||Math.abs(o.z-z)>8)continue;for(const p of car.outline(x,z,h))if(o.contains(p.x,p.z,.05))return true;}return false;};}
 spawnTraffic(p,count=10){const roads=this.graph.nodes.filter(n=>{const d=Math.hypot(n.x-p.x,n.z-p.z);return d>60&&d<190;});while(this.traffic.length<count&&roads.length){const n=roads.splice(Math.floor(this.rand()*roads.length),1)[0],next=[...this.graph.links.get(n.id)][0];if(next===undefined)continue;const m=this.graph.byId.get(next),h=Math.atan2(m.x-n.x,m.z-n.z),f={x:Math.sin(h),z:Math.cos(h)};const type=CAR_TYPES[Math.floor(this.rand()*CAR_TYPES.length)],color=CAR_COLORS[Math.floor(this.rand()*CAR_COLORS.length)];
  const c=new Car(this.scene,{type,color,x:n.x-f.z*3,z:n.z+f.x*3,heading:h,parked:false});c.ai={from:n.id,to:next,cruise:8+this.rand()*4};c.driver=true;this.cars.push(c);this.traffic.push(c);}}
 // Traffic drives in the right-hand lane, picks turns at junctions and brakes for obstacles.
 steerTraffic(c,dt,obstacles){const ai=c.ai,to=this.graph.byId.get(ai.to),from=this.graph.byId.get(ai.from),dx=to.x-from.x,dz=to.z-from.z,len=Math.hypot(dx,dz)||1,fx=dx/len,fz=dz/len,tx=to.x-fz*3,tz=to.z+fx*3;
  if(Math.hypot(tx-c.x,tz-c.z)<5){const options=[...this.graph.links.get(ai.to)].filter(n=>n!==ai.from);const nxt=options.length?options[Math.floor(this.rand()*options.length)]:ai.from;ai.from=ai.to;ai.to=nxt;}
  let diff=Math.atan2(tx-c.x,tz-c.z)-c.heading;diff=Math.atan2(Math.sin(diff),Math.cos(diff));const f=c.forward;let blocked=false;
  for(const o of obstacles){const ox=o.x-c.x,oz=o.z-c.z,ahead=ox*f.x+oz*f.z,side=Math.abs(ox*f.z-oz*f.x);if(ahead>0&&ahead<11+c.speed*.6&&side<2.2){blocked=true;break;}}
  const target=Math.abs(diff)>.5?4:ai.cruise;return{steer:Math.max(-1,Math.min(1,diff*2.2)),throttle:!blocked&&c.speed<target,brake:blocked||c.speed>target+1.5,handbrake:false,blocked};}
 update(dt,p,world,{driving,others=[]}){const blocked=this.carBlocked(world);this.clock-=dt;if(this.clock<=0){this.clock=.5;for(const c of this.cars){const d=Math.hypot(c.x-p.x,c.z-p.z);c.group.visible=d<150||c===driving;}
   for(let i=this.traffic.length-1;i>=0;i--){const c=this.traffic[i];if(c!==driving&&Math.hypot(c.x-p.x,c.z-p.z)>260){c.dispose();this.cars.splice(this.cars.indexOf(c),1);this.traffic.splice(i,1);}}this.spawnTraffic(p);}
  const crashes=[];
  for(const c of this.cars){if(c===driving||!c.group.visible&&!c.ai)continue;
   if(c.ai&&c.driver&&!c.wrecked){const obstacles=[...others,...this.cars.filter(o=>o!==c&&Math.abs(o.x-c.x)<14&&Math.abs(o.z-c.z)<14)];const input=this.steerTraffic(c,dt,obstacles);c.blockedFor=input.blocked&&c.speed<1.5?(c.blockedFor||0)+dt:0;const hit=c.drive(dt,input,blocked);if(hit>6)crashes.push({car:c,impact:hit});}
   else if(Math.abs(c.speed)>.05){const hit=c.drive(dt,{},blocked);if(hit>6)crashes.push({car:c,impact:hit});}
   if(c.group.visible)c.sync(dt);}
  return crashes;}
 dispose(){for(const c of this.cars)c.dispose();this.cars=[];this.traffic=[];}
}
// Road-only adjacency for traffic, from the city navigation graph.
export function roadGraph(nav){const nodes=nav.rooms.filter(r=>r.tag==='road'),ids=new Set(nodes.map(n=>n.id)),links=new Map(nodes.map(n=>[n.id,new Set()]));for(const [a,b]of nav.links)if(ids.has(a)&&ids.has(b)){links.get(a).add(b);links.get(b).add(a);}return{nodes,links,byId:new Map(nodes.map(n=>[n.id,n]))};}
