import * as THREE from 'three';
import {addDistrict} from './district.js';
import {MazeWorld} from './world.js';
import {box,ell,cylinder,mesh,mat,label,createTower} from './models.js';
import {seededRandom} from './layout.js';
export function outdoorLayout(seed){
 const rand=seededRandom(seed),rooms=[];for(const z of [20,42,60,80,104,130])for(const x of [-30,0,30])rooms.push({id:rooms.length,x,y:0,z});
 const groups=[{id:'gate',room:7,count:2+Math.floor(rand()*2),stairs:false},{id:'west',room:3,count:2,stairs:false},{id:'east',room:5,count:2,stairs:false}];
 return{rooms,groups,edges:[],loot:[{id:'approach-potion',type:'potions',x:-3,z:122},{id:'approach-grenade',type:'grenades',x:3,z:121},{id:'checkpoint-potion',type:'potions',x:-7,z:59}]};
}
export function outdoorNavigation(layout){const nodes=new Map(layout.rooms.map(r=>['r'+r.id,{...r,id:'r'+r.id}])),links=new Map([...nodes.keys()].map(k=>[k,new Set()]));function link(a,b){links.get('r'+a).add('r'+b);links.get('r'+b).add('r'+a);}for(const r of layout.rooms){if(r.id%3<2)link(r.id,r.id+1);if(r.id<15&&(Math.floor(r.id/3)!==2||r.id%3===1))link(r.id,r.id+3);}
 function nearest(p){let id='r0',best=Infinity;for(const n of nodes.values()){const d=(p.x-n.x)**2+(p.z-n.z)**2;if(d<best){best=d;id=n.id;}}return id;}
 function route(from,to){const a=typeof from==='string'?from:nearest(from),b=typeof to==='string'?to:nearest(to),q=[a],prev=new Map([[a,null]]);for(let i=0;i<q.length;i++){if(q[i]===b)break;for(const n of links.get(q[i])||[])if(!prev.has(n)){prev.set(n,q[i]);q.push(n);}}if(!prev.has(b))return[];const out=[];for(let n=b;n!==null;n=prev.get(n))out.unshift(nodes.get(n));return out;}
 return{nodes,links,nearest,route};
}
function fenceTexture(){const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.strokeStyle='#91a5aa';x.lineWidth=2;for(let i=-64;i<128;i+=16){x.beginPath();x.moveTo(i,0);x.lineTo(i+64,64);x.moveTo(i,64);x.lineTo(i+64,0);x.stroke();}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(12,2);return t;}
export class ExteriorWorld extends MazeWorld{
 makeLayout(floor,seed){return{...outdoorLayout(seed),seed};}
 makeNavigation(){return outdoorNavigation(this.layout);}
 build(){
  this.outside=true;this.wallMaterial=mat(0x859090);this.searchlights=[];
  const root=this.root,ground=mat(0x39464b,.94),cement=mat(0x83908e,.87),steel=mat(0x445961,.42,.7),yellow=mat(0xe4bd65);
  this.solid(ground,[0,-.18,65],[124,.36,160],{body:false}).castShadow=false;
  box(root,mat(0x6a7774),[0,.015,39],[16,.03,49]);for(let z=20;z<65;z+=4)box(root,mat(0x394b4c),[0,.035,z],[15.8,.02,.035]);
  box(root,mat(0x273337),[0,.012,111],[120,.025,22]);for(let x=-55;x<60;x+=10)box(root,mat(0xc0bca7),[x,.03,112],[5,.015,.2]);
  const tower=createTower();tower.scale.set(2.5,1,2.5);tower.position.y=-.3;root.add(tower);
  // Entrance has a walk-in trigger before the exterior model's closed facade.
  this.solid(steel,[0,3,-3],[35,6,32]);
  mesh(root,new THREE.PlaneGeometry(10,1.2),label('MAIN ENTRANCE'),[0,5,16.4]);
  for(const x of [-4,4]){cylinder(root,steel,[x,1.5,18],.1,.1,3);ell(root,new THREE.MeshBasicMaterial({color:0xf4d7a2}),[x,3.1,18],[.16,.2,.16]);}
  const wire=new THREE.MeshStandardMaterial({map:fenceTexture(),transparent:true,alphaTest:.2,side:THREE.DoubleSide,roughness:.6,metalness:.5});
  const fence=(x,z,width,axis)=>{const group=new THREE.Group();group.position.set(x,0,z);group.rotation.y=axis==='x'?0:Math.PI/2;root.add(group);const plane=mesh(group,new THREE.PlaneGeometry(width,3.2),wire,[0,1.7,0]);plane.castShadow=false;for(let a=-width/2;a<=width/2+.1;a+=Math.min(4,width)){cylinder(group,steel,[a,1.7,0],.055,.055,3.4);}for(const y of [.15,3.25])box(group,steel,[0,y,0],[width,.06,.06]);
   const barrier=this.solid(steel,[x,2,z],[axis==='x'?width:.16,4,axis==='x'?.16:width]);barrier.visible=false;this.targets=this.targets.filter(t=>t!==barrier);
  };
  fence(-25,70,40,'x');fence(25,70,40,'x');fence(-45,22,96,'z');fence(45,22,96,'z');fence(0,-26,90,'x');
  // Open gate leaves, guard booths, and vehicle barriers make the guarded entry legible.
  fence(-5,65,10,'z');fence(5,65,10,'z');
  for(const x of [-11,11]){this.solid(cement,[x,.6,66],[4,1.2,3],{flammable:true});this.solid(steel,[x,2,66],[4.3,4,3.4],{flammable:true}).visible=false;box(root,steel,[x,3.1,66],[4.3,.25,3.4]);for(const dx of [-1.9,1.9])box(root,steel,[x+dx,2.1,66],[.1,2,3]);for(const z of [64.5,67.5]){box(root,steel,[x,2.1,z],[4,.08,.08]);box(root,new THREE.MeshStandardMaterial({color:0x93b5bc,transparent:true,opacity:.27}),[x,2,z],[3.8,1.5,.03]);}box(root,mat(0x50636b),[x,1.4,65.5],[2,.12,.8]);}
  mesh(root,new THREE.PlaneGeometry(12,1),label('SECURITY CHECKPOINT'),[0,4.5,70]);for(const x of [-5,5])box(root,steel,[x,2.3,70],[.15,4.6,.15]);
  for(const x of [-25,-16,16,25]){this.solid(cement,[x,.65,83],[5,1.3,.9],{flammable:true});for(let i=-2;i<=2;i++)box(root,yellow,[x+i,.7,83.46],[.32,1.1,.02]).rotation.z=-.3;}
  for(const x of [-25,25])for(const z of [30,49]){this.solid(cement,[x,.45,z],[5,.9,3],{flammable:true});for(let i=0;i<4;i++)ell(root,mat(0x3c654b),[x-1.6+i,1,z],[.8,.8,1]);}
  // Parked utility vehicles provide readable, solid cover.
  for(const [x,z]of [[-32,92],[30,91]]){this.solid(mat(0x51635f),[x,1.2,z],[3,2.4,6],{flammable:true});box(root,mat(0x657776),[x,1.9,z-.7],[2.8,1.2,2.5]);box(root,mat(0x203f50,.18,.6),[x,2,z+.57],[2.5,.7,.04]);for(const dx of [-1.55,1.55])for(const dz of [-1.8,1.8]){const tire=cylinder(root,mat(0x172023),[x+dx,.55,z+dz],.55,.55,.3);tire.rotation.z=Math.PI/2;}}
  for(const x of [-39,39])for(const z of [22,55,96]){cylinder(root,steel,[x,3.5,z],.08,.12,7);this.solid(steel,[x,3.5,z],[.35,7,.35],{flammable:true}).visible=false;box(root,steel,[x+(x<0?1:-1),7,z],[2,.08,.08]);ell(root,new THREE.MeshBasicMaterial({color:0xffdc9c}),[x+(x<0?2:-2),6.95,z],[.3,.08,.2]);const l=new THREE.PointLight(0xffd49c,34,23,1.6);l.position.set(x,6.7,z);root.add(l);}
  for(const x of [-36,36]){const spot=new THREE.SpotLight(0xd4e7ea,190,100,.35,.6,1.2);spot.position.set(x,9,19);spot.target.position.set(0,0,65);root.add(spot,spot.target);this.searchlights.push(spot);}
  const moon=ell(root,new THREE.MeshBasicMaterial({color:0xf6e8bc}),[-75,112,-130],[4,4,4]);const stars=new THREE.BufferGeometry(),points=[];const rand=seededRandom(99);for(let i=0;i<250;i++)points.push((rand()-.5)*400,35+rand()*150,-100-rand()*150);stars.setAttribute('position',new THREE.Float32BufferAttribute(points,3));root.add(new THREE.Points(stars,new THREE.PointsMaterial({color:0xb9ced5,size:.17})));
  addDistrict(this);
  for(let i=0;i<0;i++){const x=(i%2?1:-1)*(65+this.rand()*65),z=-35-this.rand()*80,h=12+this.rand()*30;box(root,mat(0x283a44),[x,h/2,z],[10,h,10]);}
 }
 height(x,z){return Math.abs(x)<=60&&z>=-24&&z<=142?0:null;}
 ceilingAt(){return Infinity;}
 safeStep(from,to,r=.32){return Math.abs(to.x)<=60-r&&to.z>=-24+r&&to.z<=142-r;}
 roomAt(x,z){return this.layout.rooms[Number(this.navigation.nearest({x,z}).slice(1))];}
 update(dt,p){super.update(dt,p);for(let i=0;i<this.searchlights.length;i++){const l=this.searchlights[i];l.target.position.x=Math.sin(performance.now()*.0002+i*2)*28;}}
 atEntrance(p){return Math.abs(p.x)<2.7&&p.z<20&&p.z>16.5;}
 drawMap(ctx,p,yaw,guards=[]){const w=ctx.canvas.width,h=ctx.canvas.height;ctx.fillStyle='#10212a';ctx.fillRect(0,0,w,h);const xy=(x,z)=>[w/2+x*1.65,30+z*1.5];ctx.fillStyle='#8b9c99';ctx.fillRect(w/2-29,10,58,43);ctx.font='bold 11px sans-serif';ctx.fillStyle='#f4d49b';ctx.fillText('GOGO TOWER',w/2-39,21);ctx.strokeStyle='#7b999a';ctx.lineWidth=2;ctx.strokeRect(w/2-74,33,148,102);ctx.fillStyle='#10212a';ctx.fillRect(w/2-9,131,18,8);ctx.fillStyle='#d1b67e';ctx.fillText('GATE',w/2-14,150);for(const g of guards){const[x,y]=xy(g.x,g.z);ctx.fillStyle='#e18b64';ctx.fillRect(x-2,y-2,4,4);}const[x,y]=xy(p.x,p.z);ctx.save();ctx.translate(x,y);ctx.rotate(-yaw);ctx.fillStyle='#ffebaa';ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(-4,4);ctx.lineTo(4,4);ctx.closePath();ctx.fill();ctx.restore();}
}
