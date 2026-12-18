import * as THREE from 'three';
import {CITY,XL,ZL,FACADES,interiorProps,insideBase} from './city-plan.js';
import {renderProp,flooring} from './rooms.js';
import {seededRandom} from './layout.js';
// Renders Gogo City. Each block's buildings, sidewalks and street furniture are merged into a
// handful of meshes (one per material), with a low-poly invisible collider mesh for bullets and
// line of sight and axis-aligned boxes for movement. Ground-floor interiors are furnished only
// while the player is nearby.

// ---------- Merged-geometry batches ----------
const UNIT=new THREE.BoxGeometry(1,1,1).toNonIndexed(),UP=UNIT.getAttribute('position').array,UN=UNIT.getAttribute('normal').array;
const tv=new THREE.Vector3(),tn=new THREE.Vector3();
class Bucket{constructor(){this.n=0;this.cap=4096;this.p=new Float32Array(this.cap*3);this.nm=new Float32Array(this.cap*3);this.uv=new Float32Array(this.cap*2);this.c=new Float32Array(this.cap*3);}
 grow(k){if(this.n+k<=this.cap)return;while(this.cap<this.n+k)this.cap*=2;for(const [a,s]of [['p',3],['nm',3],['uv',2],['c',3]]){const t=new Float32Array(this.cap*s);t.set(this[a]);this[a]=t;}}
 push(x,y,z,nx,ny,nz,u,v,r,g,b){const i=this.n++;this.p[i*3]=x;this.p[i*3+1]=y;this.p[i*3+2]=z;this.nm[i*3]=nx;this.nm[i*3+1]=ny;this.nm[i*3+2]=nz;this.uv[i*2]=u;this.uv[i*2+1]=v;this.c[i*3]=r;this.c[i*3+1]=g;this.c[i*3+2]=b;}
 geometry(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(this.p.slice(0,this.n*3),3));g.setAttribute('normal',new THREE.BufferAttribute(this.nm.slice(0,this.n*3),3));g.setAttribute('uv',new THREE.BufferAttribute(this.uv.slice(0,this.n*2),2));g.setAttribute('color',new THREE.BufferAttribute(this.c.slice(0,this.n*3),3));g.computeBoundingSphere();return g;}}
export class Batch{
 constructor(){this.buckets=new Map();}
 b(key){let x=this.buckets.get(key);if(!x){x=new Bucket();this.buckets.set(key,x);}return x;}
 // Axis-aligned (or Y-rotated / X-tilted) box with world-scaled UVs (U metres per texture repeat).
 box(key,cx,cy,cz,sx,sy,sz,col=[1,1,1],U=4,V=U,o=null,rotY=0,tiltX=0){const B=this.b(key);B.grow(36);const cy0=Math.cos(rotY),sy0=Math.sin(rotY),ct=Math.cos(tiltX),st=Math.sin(tiltX),ox=o?o[0]:0,oy=o?o[1]:0,oz=o?o[2]:0;
  for(let i=0;i<36;i++){let x=UP[i*3]*sx,y=UP[i*3+1]*sy,z=UP[i*3+2]*sz,nx=UN[i*3],ny=UN[i*3+1],nz=UN[i*3+2];
   if(tiltX){const y2=y*ct-z*st,z2=y*st+z*ct;y=y2;z=z2;const ny2=ny*ct-nz*st,nz2=ny*st+nz*ct;ny=ny2;nz=nz2;}
   if(rotY){const x2=x*cy0+z*sy0,z2=-x*sy0+z*cy0;x=x2;z=z2;const nx2=nx*cy0+nz*sy0,nz2=-nx*sy0+nz*cy0;nx=nx2;nz=nz2;}
   const wx=x+cx,wy=y+cy,wz=z+cz,ax=Math.abs(nx),ay=Math.abs(ny);let u,v;if(ay>.7){u=(wx-ox)/U;v=(wz-oz)/U;}else if(ax>.7){u=(wz-oz)/U*(nx>0?-1:1);v=(wy-oy)/V;}else{u=(wx-ox)/U*(nz>0?1:-1);v=(wy-oy)/V;}
   B.push(wx,wy,wz,nx,ny,nz,u,v,col[0],col[1],col[2]);}}
 // A single textured quad (signs) with explicit atlas UVs, facing direction (nx,nz).
 quad(key,cx,cy,cz,w,h,nx,nz,uv){const B=this.b(key);B.grow(6);const tx=nz,tz=-nx,c=[[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]];for(const [a,b]of c){B.push(cx+tx*a*w/2+nx*.01,cy+b*h/2,cz+tz*a*w/2+nz*.01,nx,0,nz,a<0?uv[0]:uv[2],b<0?uv[1]:uv[3],1,1,1);}}
 // Any small mesh (trees, columns, tanks), positioned and scaled.
 mesh(key,geo,x,y,z,sx,sy,sz,col=[1,1,1]){const P=geo.getAttribute('position').array,N=geo.getAttribute('normal').array,n=P.length/3,B=this.b(key);B.grow(n);for(let i=0;i<n;i++){const nx=N[i*3]/sx,ny=N[i*3+1]/sy,nz=N[i*3+2]/sz,l=Math.hypot(nx,ny,nz)||1;B.push(P[i*3]*sx+x,P[i*3+1]*sy+y,P[i*3+2]*sz+z,nx/l,ny/l,nz/l,(P[i*3]*sx+x)/2,(P[i*3+1]*sy+y)/2,col[0],col[1],col[2]);}}
 build(group,materials,{cast=true}={}){for(const [key,B]of this.buckets){if(!B.n)continue;const m=new THREE.Mesh(B.geometry(),materials[key]);m.castShadow=cast&&!materials[key].transparent;m.receiveShadow=true;m.matrixAutoUpdate=false;m.updateMatrix();group.add(m);}this.buckets.clear();}
}
const GEO={cyl:new THREE.CylinderGeometry(1,1,1,8).toNonIndexed(),cyl12:new THREE.CylinderGeometry(1,1,1,14).toNonIndexed(),ico:new THREE.IcosahedronGeometry(1,0),cone:new THREE.ConeGeometry(1,1,10).toNonIndexed(),sphere:new THREE.SphereGeometry(1,10,6).toNonIndexed()};
const hex=c=>[((c>>16)&255)/255,((c>>8)&255)/255,(c&255)/255];

// ---------- Procedural textures ----------
function cv(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')];}
function windowRect(x,c,X,Y,W,H,frame='#e8e6df',arch=false){c.fillStyle=frame;c.fillRect(X-4,Y-4,W+8,H+8);const g=c.createLinearGradient(X,Y,X+W,Y+H);g.addColorStop(0,'#9fc3d4');g.addColorStop(.45,'#3c5866');g.addColorStop(1,'#1d2c35');c.fillStyle=g;if(arch){c.beginPath();c.moveTo(X,Y+H);c.lineTo(X,Y+W/2);c.arc(X+W/2,Y+W/2,W/2,Math.PI,0);c.lineTo(X+W,Y+H);c.closePath();c.fill();}else c.fillRect(X,Y,W,H);c.fillStyle='rgba(255,255,255,.18)';c.fillRect(X+3,Y+3,W*.35,H*.5);c.strokeStyle=frame;c.lineWidth=3;c.beginPath();c.moveTo(X+W/2,Y);c.lineTo(X+W/2,Y+H);c.moveTo(X,Y+H*.45);c.lineTo(X+W,Y+H*.45);c.stroke();}
function bricks(c,color,mortar){c.fillStyle=mortar;c.fillRect(0,0,512,512);for(let y=0;y<512;y+=16)for(let x=-32;x<512;x+=34){const o=(y/16)%2?17:0,v=Math.random()*24-12;c.fillStyle=shade(color,v);c.fillRect(x+o,y+1,32,14);}}
function shade(hexColor,d){const n=parseInt(hexColor.slice(1),16),r=Math.max(0,Math.min(255,((n>>16)&255)+d)),g=Math.max(0,Math.min(255,((n>>8)&255)+d)),b=Math.max(0,Math.min(255,(n&255)+d));return`rgb(${r},${g},${b})`;}
// 512x512 = two window bays wide by two storeys tall.
const FACADE_DRAW=[
 c=>{bricks(c,'#b45a45','#d8cfc2');for(const bx of [0,256])for(const by of [0,256]){windowRect(0,c,bx+70,by+60,116,150,'#efe9dc');c.fillStyle='#e2d8c6';c.fillRect(bx+60,by+216,136,14);}},
 c=>{bricks(c,'#7e5140','#c9bba6');for(const bx of [0,256])for(const by of [0,256])windowRect(0,c,bx+78,by+50,100,170,'#d9cdb6',true);},
 c=>{c.fillStyle='#d8d6cf';c.fillRect(0,0,512,512);c.strokeStyle='#b9b6ac';c.lineWidth=4;for(let i=0;i<=512;i+=128){c.beginPath();c.moveTo(i,0);c.lineTo(i,512);c.moveTo(0,i);c.lineTo(512,i);c.stroke();}for(const bx of [0,256])for(const by of [0,256])windowRect(0,c,bx+50,by+70,156,120,'#8d9196');},
 c=>{c.fillStyle='#2f4a5c';c.fillRect(0,0,512,512);for(let x=0;x<512;x+=128)for(let y=0;y<512;y+=128){const g=c.createLinearGradient(x,y,x+128,y+128);g.addColorStop(0,'#8fb6c9');g.addColorStop(.5,'#355466');g.addColorStop(1,'#20323e');c.fillStyle=g;c.fillRect(x+4,y+4,120,120);}c.fillStyle='#c8d0d4';for(let i=0;i<=512;i+=128){c.fillRect(i-3,0,6,512);c.fillRect(0,i-3,512,6);}},
 c=>{c.fillStyle='#27453d';c.fillRect(0,0,512,512);for(let x=0;x<512;x+=64)for(let y=0;y<512;y+=170){const g=c.createLinearGradient(x,y,x,y+170);g.addColorStop(0,'#8fc9b6');g.addColorStop(1,'#1d3a33');c.fillStyle=g;c.fillRect(x+3,y+3,58,164);}c.fillStyle='#b9c7c0';for(let y=0;y<=512;y+=170)c.fillRect(0,y-4,512,8);},
 c=>{c.fillStyle='#e3dccb';c.fillRect(0,0,512,512);c.strokeStyle='#cfc6b2';c.lineWidth=2;for(let y=0;y<512;y+=32){c.beginPath();c.moveTo(0,y);c.lineTo(512,y);c.stroke();for(let x=(y/32)%2*40;x<512;x+=80){c.beginPath();c.moveTo(x,y);c.lineTo(x,y+32);c.stroke();}}for(const bx of [0,256])for(const by of [0,256]){windowRect(0,c,bx+84,by+40,88,180,'#f1ebdd');c.fillStyle='#d2c7ae';c.beginPath();c.moveTo(bx+70,by+40);c.lineTo(bx+128,by+12);c.lineTo(bx+186,by+40);c.fill();}},
 c=>{c.fillStyle='#efe2cf';c.fillRect(0,0,512,512);for(const bx of [0,256])for(const by of [0,256]){windowRect(0,c,bx+88,by+64,80,130,'#fbf6ec');c.fillStyle='#5f8a6e';c.fillRect(bx+52,by+64,32,130);c.fillRect(bx+172,by+64,32,130);c.fillStyle='#00000020';for(let i=0;i<8;i++){c.fillRect(bx+52,by+70+i*16,32,3);c.fillRect(bx+172,by+70+i*16,32,3);}}},
 c=>{c.fillStyle='#d9cfb8';c.fillRect(0,0,512,512);for(const bx of [0,256]){c.fillStyle='#c4b796';c.fillRect(bx+12,0,34,512);c.fillRect(bx+210,0,34,512);for(const by of [0,256]){windowRect(0,c,bx+86,by+30,84,200,'#b7a77f');c.fillStyle='#a58f5e';c.fillRect(bx+76,by+236,104,10);}}},
 c=>{c.fillStyle='#8c8f8c';c.fillRect(0,0,512,512);for(const bx of [0,256])for(const by of [0,256]){c.fillStyle='#3a4043';c.fillRect(bx+26,by+40,204,176);for(let i=0;i<4;i++)for(let j=0;j<3;j++){const g=c.createLinearGradient(0,by+44+j*57,0,by+96+j*57);g.addColorStop(0,'#a9c1c8');g.addColorStop(1,'#425a63');c.fillStyle=g;c.fillRect(bx+32+i*50,by+46+j*57,44,51);}}},
 c=>{c.fillStyle='#f2f1ed';c.fillRect(0,0,512,512);for(const by of [0,256]){const g=c.createLinearGradient(0,by+90,0,by+180);g.addColorStop(0,'#9ec4d6');g.addColorStop(1,'#263c48');c.fillStyle=g;c.fillRect(0,by+90,512,90);c.fillStyle='#d9d8d2';for(let x=0;x<512;x+=64)c.fillRect(x,by+90,4,90);}},
 c=>{c.fillStyle='#e8d2c0';c.fillRect(0,0,512,512);for(const bx of [0,256])for(const by of [0,256]){windowRect(0,c,bx+60,by+50,130,110,'#fff');c.fillStyle='#6a6f74';c.fillRect(bx+56,by+176,140,48);for(let i=0;i<9;i++)c.fillRect(bx+60+i*15,by+150,3,30);}},
 c=>{c.fillStyle='#e0e6e2';c.fillRect(0,0,512,512);const tiles=['#5c8fa3','#d39b5b','#8fae7a','#c46a5a','#e7d7b3'];for(let x=0;x<512;x+=16)for(let y=0;y<512;y+=16){if(Math.random()<.18){c.fillStyle=tiles[Math.floor(Math.random()*5)];c.fillRect(x+1,y+1,14,14);}}for(const bx of [0,256])for(const by of [0,256])windowRect(0,c,bx+64,by+60,128,140,'#f4f1e8');}
];
const cache={};
function tex(key,draw,w=512,h=512,repeat=true){if(cache[key])return cache[key];const [c,x]=cv(w,h);draw(x,c);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return cache[key]=t;}
function materials(){if(cache.materials)return cache.materials;const M={};
 for(let i=0;i<FACADES;i++){const glass=i===3||i===4;M['facade'+i]=new THREE.MeshStandardMaterial({map:tex('facade'+i,c=>FACADE_DRAW[i](c)),vertexColors:true,roughness:glass?.25:.85,metalness:glass?.35:0});M['facade'+i].userData.surface=glass?'metal':'concrete';}
 M.ground=new THREE.MeshStandardMaterial({map:tex('ground',c=>{c.fillStyle='#cfcac0';c.fillRect(0,0,512,512);c.strokeStyle='#a9a398';c.lineWidth=3;for(let y=0;y<512;y+=64){c.beginPath();c.moveTo(0,y);c.lineTo(512,y);c.stroke();}for(let x=0;x<512;x+=128){c.beginPath();c.moveTo(x,0);c.lineTo(x,512);c.stroke();}}),vertexColors:true,roughness:.7});
 M.trim=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8});M.trim.userData.surface='concrete';
 M.roof=new THREE.MeshStandardMaterial({color:0x5a5d5a,vertexColors:true,roughness:.95});
 M.paint=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9});M.paint.userData.surface='paint';
 M.metal=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.45,metalness:.6});
 M.glass=new THREE.MeshStandardMaterial({color:0xa8cad6,transparent:true,opacity:.32,roughness:.05,metalness:.6,depthWrite:false});
 M.awning=new THREE.MeshStandardMaterial({map:tex('awning',c=>{c.fillStyle='#fff';c.fillRect(0,0,512,512);c.fillStyle='rgba(0,0,0,.28)';for(let x=0;x<512;x+=64)c.fillRect(x,0,32,512);}),vertexColors:true,roughness:.95});M.awning.userData.surface='fabric';
 M.leaf=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,flatShading:true});M.leaf.userData.surface='fabric';
 M.bark=new THREE.MeshStandardMaterial({color:0x6b5440,vertexColors:true,roughness:1});M.bark.userData.surface='wood';
 M.walk=new THREE.MeshStandardMaterial({map:tex('walk',c=>{c.fillStyle='#bdb8ae';c.fillRect(0,0,512,512);c.strokeStyle='#9c978d';c.lineWidth=3;for(let i=0;i<=512;i+=128){c.beginPath();c.moveTo(i,0);c.lineTo(i,512);c.moveTo(0,i);c.lineTo(512,i);c.stroke();}}),vertexColors:true,roughness:.92});
 M.road=new THREE.MeshStandardMaterial({map:tex('road',c=>{c.fillStyle='#4a4d4e';c.fillRect(0,0,512,512);for(let i=0;i<9000;i++){const v=50+Math.random()*60;c.fillStyle=`rgba(${v},${v},${v},.5)`;c.fillRect(Math.random()*512,Math.random()*512,2,2);}}),vertexColors:true,roughness:.95});
 M.paintLine=new THREE.MeshStandardMaterial({color:0xe6dfc2,roughness:.6});
 M.grass=new THREE.MeshStandardMaterial({map:tex('grass',c=>{c.fillStyle='#5e7d48';c.fillRect(0,0,512,512);for(let i=0;i<14000;i++){c.fillStyle=Math.random()<.5?'#6d8f53':'#4f6c3d';c.fillRect(Math.random()*512,Math.random()*512,2,4);}}),vertexColors:true,roughness:1});
 M.water=new THREE.MeshStandardMaterial({color:0x5c9fb5,roughness:.08,metalness:.3});
 M.light=new THREE.MeshBasicMaterial({color:0xfff1c8});
 M.collider=new THREE.MeshBasicMaterial({visible:false});
 for(const k of ['wood','tile','stone','carpet','rubber','concrete'])M['floor_'+k]=flooring(k==='concrete'?'stone':k,{wood:0x8a6d4c,tile:0xb9bdb6,stone:0xa49e90,carpet:0x6a5148,rubber:0x455055,concrete:0x8e8a80}[k]);
 return cache.materials=M;}
// Shop signs share atlases: 32 signs per 1024x512 texture.
function signAtlas(buildings){const atlases=[],slots=new Map();for(let a=0;a*32<buildings.length;a++){const list=buildings.slice(a*32,a*32+32);const t=tex('signs'+a,c=>{c.fillStyle='#000';c.fillRect(0,0,1024,512);list.forEach((b,i)=>{const x=(i%4)*256,y=Math.floor(i/4)*64,bg='#'+b.awning.toString(16).padStart(6,'0');c.fillStyle=shade(bg,-60);c.fillRect(x+2,y+2,252,60);c.strokeStyle='#f3e3b5';c.lineWidth=3;c.strokeRect(x+6,y+6,244,52);c.fillStyle='#fff6dd';let size=30;c.font=`700 ${size}px Georgia,serif`;while(c.measureText(b.name).width>232&&size>12){size--;c.font=`700 ${size}px Georgia,serif`;}c.textAlign='center';c.textBaseline='middle';c.fillText(b.name,x+128,y+33);});},1024,512,false);
  const m=new THREE.MeshBasicMaterial({map:t});atlases.push(m);list.forEach((b,i)=>slots.set(b.id,{atlas:a,uv:[(i%4)*.25+.004,1-(Math.floor(i/4)+1)/8+.004,(i%4+1)*.25-.004,1-Math.floor(i/4)/8-.004]}));}return{atlases,slots};}

// ---------- Static collision boxes (spatial hash) ----------
export class BoxIndex{constructor(cell=16){this.cell=cell;this.map=new Map();this.count=0;}
 add(b){b.hp=Infinity;b.max=Infinity;const c=this.cell,x0=Math.floor((b.x-b.sx/2)/c),x1=Math.floor((b.x+b.sx/2)/c),z0=Math.floor((b.z-b.sz/2)/c),z1=Math.floor((b.z+b.sz/2)/c);for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){const k=i*4096+j;let l=this.map.get(k);if(!l)this.map.set(k,l=[]);l.push(b);}this.count++;}
 near(x,z,r){const c=this.cell,out=[],x0=Math.floor((x-r)/c),x1=Math.floor((x+r)/c),z0=Math.floor((z-r)/c),z1=Math.floor((z+r)/c);for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){const l=this.map.get(i*4096+j);if(l)for(const b of l)out.push(b);}return out;}}

// ---------- City builder ----------
export function buildCity(world,plan){
 const M=materials(),scene=world.scene,root=new THREE.Group();root.name='Gogo City';scene.add(root);world.cityRoot=root;
 const index=world.staticIndex||(world.staticIndex=new BoxIndex());const signs=signAtlas(plan.buildings);signs.atlases.forEach((m,i)=>M['sign'+i]=m);
 const solid=(x,y,z,sx,sy,sz)=>index.add({x,y,z,sx,sy,sz});
 const byBlock=new Map(plan.buildings.map(b=>[b.id,b]));const blocks=[];
 // Streets: asphalt, lane markings and crosswalks in one always-visible group.
 const streets=new Batch(),SG=new THREE.Group();root.add(SG);
 for(const [[x0,z0],[x1,z1]]of plan.roads){const v=x0===x1,len=Math.abs(v?z1-z0:x1-x0)+CITY.road;streets.box('road',(x0+x1)/2,.012,(z0+z1)/2,v?CITY.road:len,.03,v?len:CITY.road,[1,1,1],8);
  for(let t=8;t<len-CITY.road-8;t+=9){const x=v?x0:Math.min(x0,x1)+t,z=v?Math.min(z0,z1)+t:z0;if(XL.some(q=>Math.abs(q-x)<9)&&ZL.some(q=>Math.abs(q-z)<9))continue;streets.box('paintLine',x,.032,z,v?.16:4,.01,v?4:.16);}}
 for(const x of XL)for(const z of ZL){if(insideBase(x,z,-1))continue;for(const [dx,dz,along]of [[0,-8.6,'x'],[0,8.6,'x'],[-8.6,0,'z'],[8.6,0,'z']])for(let k=-2;k<=2;k++)streets.box('paintLine',x+dx+(along==='x'?k*1.6:0),.034,z+dz+(along==='z'?k*1.6:0),along==='x'?.8:3.4,.01,along==='x'?3.4:.8);}
 streets.build(SG,M,{cast:false});SG.traverse(o=>{if(o.isMesh)o.userData.flatCity=true;});
 // City limits: a barrier wall with signs, then open terrain into the fog.
 const edge=new Batch();for(const [x,z,w,d]of [[0,CITY.z0-9,CITY.x1-CITY.x0+18,1.2],[0,CITY.z1+9,CITY.x1-CITY.x0+18,1.2],[CITY.x0-9,(CITY.z0+CITY.z1)/2,1.2,CITY.z1-CITY.z0+18],[CITY.x1+9,(CITY.z0+CITY.z1)/2,1.2,CITY.z1-CITY.z0+18]]){edge.box('trim',x,2,z,w,4,d,[.75,.74,.7]);solid(x,2,z,w,4,d);}edge.build(SG,M);
 // Blocks are merged into 2x2 chunks: one mesh per material per chunk keeps draw calls low.
 const chunks=new Map(),colliders=new THREE.Group();colliders.matrixAutoUpdate=false;root.add(colliders);
 for(const blk of plan.blocks){
  const key=Math.floor(blk.i/2)+','+Math.floor(blk.j/2);if(!chunks.has(key))chunks.set(key,{B:new Batch(),x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity});const ch=chunks.get(key);ch.x0=Math.min(ch.x0,blk.x0);ch.x1=Math.max(ch.x1,blk.x1);ch.z0=Math.min(ch.z0,blk.z0);ch.z1=Math.max(ch.z1,blk.z1);const B=ch.B,C=new Batch(),lot=blk.lot;
  // Sidewalk ring and lot surface.
  const sw=CITY.sidewalk,sx0=blk.x0+CITY.road/2,sx1=blk.x1-CITY.road/2,sz0=blk.z0+CITY.road/2,sz1=blk.z1-CITY.road/2;
  B.box('walk',(sx0+sx1)/2,.035,(sz0+sz1)/2,sx1-sx0,.07,sz1-sz0,[1,1,1],4);
  for(const [x,z,w,d]of [[(sx0+sx1)/2,sz0+.12,sx1-sx0,.24],[(sx0+sx1)/2,sz1-.12,sx1-sx0,.24],[sx0+.12,(sz0+sz1)/2,.24,sz1-sz0],[sx1-.12,(sz0+sz1)/2,.24,sz1-sz0]])B.box('trim',x,.09,z,w,.18,d,[.82,.81,.78]);
  if(blk.park)buildPark(B,blk,plan.parks.find(p=>p.block===blk.id),solid);
  else B.box('trim',(lot.x0+lot.x1)/2,.075,(lot.z0+lot.z1)/2,lot.x1-lot.x0,.01,lot.z1-lot.z0,[.55,.55,.52]);
  for(const id of blk.buildings)buildBuilding(B,C,byBlock.get(id),signs,solid);
  for(const c of plan.curb)if(c.x>=blk.x0&&c.x<=blk.x1&&c.z>=blk.z0&&c.z<=blk.z1)streetItem(B,c,solid);
  // Invisible per-block collision mesh for bullets and line of sight (kept small for fast raycasts).
  const before=colliders.children.length;C.build(colliders,{collider:M.collider},{cast:false});const collider=colliders.children.length>before?colliders.children.at(-1):null;if(collider){collider.castShadow=false;collider.updateMatrixWorld(true);world.targets.push(collider);}
 }
 for(const ch of chunks.values()){const G=new THREE.Group();G.matrixAutoUpdate=false;root.add(G);ch.B.build(G,M);G.updateMatrixWorld(true);blocks.push({group:G,x:(ch.x0+ch.x1)/2,z:(ch.z0+ch.z1)/2,r:Math.hypot(ch.x1-ch.x0,ch.z1-ch.z0)/2});}
 root.updateMatrixWorld(true);
 const city={root,blocks,plan,interiors:new Map(),clock:0,
  // Show blocks within view distance; furnish ground floors near the player.
  update(dt,p,hooks){this.clock-=dt;if(this.clock>0)return;this.clock=.35;for(const b of blocks){const d=Math.hypot(b.x-p.x,b.z-p.z)-b.r;b.group.visible=d<(this.viewDistance||430);}
   for(const b of plan.buildings){const d=Math.max(Math.abs(p.x-b.x)-b.w/2,Math.abs(p.z-b.z)-b.d/2,0),built=this.interiors.get(b.id);if(d<26&&!built)this.interiors.set(b.id,furnish(world,b,hooks));else if(built&&d>60){unfurnish(world,built,hooks);this.interiors.delete(b.id);}}},
  dispose(){for(const v of this.interiors.values())unfurnish(world,v,null);this.interiors.clear();root.removeFromParent();root.traverse(o=>{if(o.isMesh&&o.geometry)o.geometry.dispose();});for(const m of signs.atlases){m.map.dispose();m.dispose();}for(let i=0;i<signs.atlases.length;i++)delete cache['signs'+i];}};
 return city;
}
function buildBuilding(B,C,b,signs,solid){
 const r=seededRandom(b.seed),tint=b.tint,ground=[.7+tint[0]*.3,.7+tint[1]*.3,.7+tint[2]*.3],trim=[.86,.84,.8].map((v,i)=>v*(.9+tint[i]*.1)),style=b.style,f=b.features;
 const x0=b.x-b.w/2,x1=b.x+b.w/2,z0=b.z-b.d/2,z1=b.z+b.d/2,G=4.4,T=.36,front=b.face,along=front==='n'||front==='s';
 const facadeU=style===3?8:style===4?6:style===9?7:7.4,facadeV=6.8,origin=[x0,G,z0];
 // Ground-floor walls: piers, shop windows, a doorway on the street side; plain walls elsewhere.
 const wallRun=(side,pieces)=>{for(const [a0,a1,y0,y1]of pieces){const len=a1-a0;if(len<=.01||y1<=y0)continue;const mid=(a0+a1)/2,h=y1-y0;let cx,cz,sx,sz;
  if(side==='n'||side==='s'){cx=mid;cz=side==='n'?z0+T/2:z1-T/2;sx=len;sz=T;}else{cz=mid;cx=side==='w'?x0+T/2:x1-T/2;sx=T;sz=len;}
  B.box('ground',cx,y0+h/2,cz,sx,h,sz,ground,4,G,origin);C.box('collider',cx,y0+h/2,cz,sx,h,sz);solid(cx,y0+h/2,cz,sx,h,sz);
  // interior lining
  const inset=side==='n'?[0,.2]:side==='s'?[0,-.2]:side==='w'?[.2,0]:[-.2,0];B.box('paint',cx+inset[0],y0+h/2,cz+inset[1],side==='n'||side==='s'?len:.04,h,side==='n'||side==='s'?.04:len,[.93,.9,.84]);}};
 for(const side of ['n','s','w','e']){const a0=side==='n'||side==='s'?x0:z0,a1=side==='n'||side==='s'?x1:z1;
  if(side!==front){wallRun(side,[[a0,a1,0,G]]);continue;}
  const door=(a0+a1)/2+b.door,dl=door-1.25,dr=door+1.25,p0=a0+1.1,p1=a1-1.1;
  const pieces=[[a0,p0,0,G],[p1,a1,0,G],[dl,dr,3.05,G]];
  for(const [w0,w1]of [[p0,dl-.5],[dr+.5,p1]]){if(w1-w0<.6){pieces.push([w0,w1,0,G]);continue;}pieces.push([w0,w1,0,.7],[w0,w1,3.3,G]);
   const mid=(w0+w1)/2;if(along){B.box('glass',mid,2,side==='n'?z0+T/2:z1-T/2,w1-w0,2.6,.06);C.box('collider',mid,2,side==='n'?z0+T/2:z1-T/2,w1-w0,2.6,.1);solid(mid,2,side==='n'?z0+T/2:z1-T/2,w1-w0,2.6,.2);}else{B.box('glass',side==='w'?x0+T/2:x1-T/2,2,mid,.06,2.6,w1-w0);C.box('collider',side==='w'?x0+T/2:x1-T/2,2,mid,.1,2.6,w1-w0);solid(side==='w'?x0+T/2:x1-T/2,2,mid,.2,2.6,w1-w0);}}
  for(const [d0,d1]of [[dl-.5,dl],[dr,dr+.5]])pieces.push([d0,d1,0,G]);wallRun(side,pieces);
  // Awning, sign and door frame.
  const n=side==='n'?[0,-1]:side==='s'?[0,1]:side==='w'?[-1,0]:[1,0],fx=along?b.x:side==='w'?x0:x1,fz=along?(side==='n'?z0:z1):b.z,width=Math.min(a1-a0-1.2,12),awnCol=hex(b.awning);
  const ax=along?door:fx+n[0]*.85,az=along?fz+n[1]*.85:door;B.box('awning',ax,3.3,az,along?Math.min(width,6):1.8,.12,along?1.8:Math.min(width,6),awnCol,2,2,null,0,along?(n[1]>0?.35:-.35):0);
  if(!along){/* side-facing awning tilt */}
  const slot=signs.slots.get(b.id);if(slot){const sw=Math.min(a1-a0-1.6,6.5),scx=along?door:fx+n[0]*.4,scz=along?fz+n[1]*.4:door;B.box('trim',scx,3.85,scz,along?sw+.3:.2,1.05,along?.2:sw+.3,[.18,.18,.2]);B.quad('sign'+slot.atlas,scx+n[0]*.11,3.85,scz+n[1]*.11,sw,.9,n[0],n[1],slot.uv);}
  for(const o of [-1.3,1.3])B.box('metal',along?door+o:fx+n[0]*.05,1.55,along?fz+n[1]*.05:door+o,along?.14:.3,3.1,along?.3:.14,[.25,.25,.27]);
  if(f.columns)for(const o of [-2.2,2.2])B.mesh('trim',GEO.cyl12,along?door+o:fx+n[0]*1.6,1.6,along?fz+n[1]*1.6:door+o,.28,3.2,.28,trim);
 }
 // Floor, ceiling and lights of the ground floor.
 B.box('floor_'+({cafe:'wood',books:'wood',toys:'wood',music:'wood',bank:'stone',fashion:'stone',hotel:'carpet',arcade:'carpet',office:'stone',apartments:'stone',gym:'rubber',garage:'concrete'}[b.shop]||'tile'),b.x,.06,b.z,b.w-.8,.04,b.d-.8,[1,1,1],3);
 B.box('paint',b.x,G-.08,b.z,b.w-.4,.16,b.d-.4,[.95,.94,.9]);for(let i=-1;i<=1;i+=2)B.box('light',b.x+i*b.w/5,G-.17,b.z,1.4,.03,.4);
 // Upper storeys, with an optional setback tower.
 const upper=(ux0,ux1,uz0,uz1,y0,y1)=>{B.box('facade'+style,(ux0+ux1)/2,(y0+y1)/2,(uz0+uz1)/2,ux1-ux0,y1-y0,uz1-uz0,tint,facadeU,facadeV,[ux0,G,uz0]);C.box('collider',(ux0+ux1)/2,(y0+y1)/2,(uz0+uz1)/2,ux1-ux0,y1-y0,uz1-uz0);
  B.box('roof',(ux0+ux1)/2,y1+.1,(uz0+uz1)/2,ux1-ux0+.2,.2,uz1-uz0+.2,[1,1,1],6);
  if(f.cornice)B.box('trim',(ux0+ux1)/2,y1-.15,(uz0+uz1)/2,ux1-ux0+.7,.5,uz1-uz0+.7,trim);
  for(const [px,pz,pw,pd]of [[(ux0+ux1)/2,uz0+.1,ux1-ux0,.2],[(ux0+ux1)/2,uz1-.1,ux1-ux0,.2],[ux0+.1,(uz0+uz1)/2,.2,uz1-uz0],[ux1-.1,(uz0+uz1)/2,.2,uz1-uz0]])B.box('trim',px,y1+.55,pz,pw,.9,pd,trim);};
 const top=Math.max(G+.01,b.h);if(b.h>G){if(f.setback){const mid=G+(b.h-G)*.55;upper(x0,x1,z0,z1,G,mid);upper(x0+3,x1-3,z0+3,z1-3,mid+.2,top);}else upper(x0,x1,z0,z1,G,top);}else B.box('roof',b.x,G+.1,b.z,b.w+.2,.2,b.d+.2);
 B.box('trim',b.x,G,b.z,b.w+.35,.32,b.d+.35,trim);
 // Balconies and fire escapes on the upper storeys.
 const fn=front==='n'?[0,-1]:front==='s'?[0,1]:front==='w'?[-1,0]:[1,0],flen=along?b.w:b.d,fcx=along?b.x:(front==='w'?x0:x1),fcz=along?(front==='n'?z0:z1):b.z;
 if(f.balconies&&b.floors>1)for(let fl=1;fl<Math.min(b.floors,9);fl++){const y=G+(fl-1)*3.4+.05;for(let k=-1;k<=1;k+=2){const t=k*flen/4,bx=along?fcx+t:fcx+fn[0]*.7,bz=along?fcz+fn[1]*.7:fcz+t;B.box('trim',bx,y,bz,along?2.6:1.4,.14,along?1.4:2.6,trim);B.box('metal',bx+fn[0]*.65,y+.55,bz+fn[1]*.65,along?2.6:.05,1,along?.05:2.6,[.2,.22,.22]);}}
 if(f.fireEscape&&b.floors>2){const side=along?(r()<.5?'w':'e'):(r()<.5?'n':'s'),sn=side==='w'?[-1,0]:side==='e'?[1,0]:side==='n'?[0,-1]:[0,1],sx=side==='w'?x0:side==='e'?x1:b.x,sz=side==='n'?z0:side==='s'?z1:b.z;
  for(let fl=1;fl<Math.min(b.floors,10);fl++){const y=G+(fl-1)*3.4,px=sx+sn[0]*.8,pz=sz+sn[1]*.8,w=(side==='n'||side==='s')?3.4:1.5,d=(side==='n'||side==='s')?1.5:3.4;B.box('metal',px,y,pz,w,.08,d,[.16,.17,.18]);B.box('metal',px+sn[0]*.72,y+.5,pz+sn[1]*.72,side==='n'||side==='s'?3.4:.04,.05,side==='n'||side==='s'?.04:3.4,[.16,.17,.18]);B.box('metal',px,y+1.7,pz,.05,3.4,.05,[.16,.17,.18],1,1,null,side==='n'||side==='s'?0:Math.PI/2,.55);}}
 // Rooftop: AC units, water tower, antenna, garden, billboard.
 const rx=f.setback?b.x:b.x,rz=b.z,rw=f.setback?b.w-6:b.w,rd=f.setback?b.d-6:b.d,ry=top+.2;
 for(let i=0;i<f.ac;i++)B.box('metal',rx+(r()-.5)*(rw-3),ry+.5,rz+(r()-.5)*(rd-3),1.4,1,1.1,[.62,.64,.64]);
 if(f.waterTower&&rw>8){const tx=rx+(r()-.5)*(rw-6),tz=rz+(r()-.5)*(rd-6);for(const [dx,dz]of [[-1,-1],[1,-1],[-1,1],[1,1]])B.box('metal',tx+dx,ry+1.5,tz+dz,.15,3,.15,[.3,.28,.25]);B.mesh('bark',GEO.cyl12,tx,ry+4.2,tz,1.7,2.6,1.7,[.75,.6,.45]);B.mesh('roof',GEO.cone,tx,ry+6,tz,1.9,1.1,1.9);}
 if(f.antenna){B.box('metal',rx,ry+4,rz,.12,8,.12,[.6,.6,.6]);B.mesh('light',GEO.ico,rx,ry+8.1,rz,.14,.14,.14);}
 if(f.garden&&rw>8){B.box('grass',rx,ry+.25,rz,rw-3,.3,rd-3,[1,1,1],3);for(let i=0;i<4;i++)B.mesh('leaf',GEO.ico,rx+(r()-.5)*(rw-5),ry+1.2,rz+(r()-.5)*(rd-5),.9,1,.9,[.35,.55,.3]);}
 if(f.billboard&&rw>10){const slot=signs.slots.get(b.id);if(slot){const bx=rx,bz=rz;for(const o of [-3,3])B.box('metal',bx+(along?o:0),ry+2,bz+(along?0:o),.2,4,.2,[.3,.3,.3]);B.box('trim',bx,ry+5,bz,along?9.4:.3,3.4,along?.3:9.4,[.2,.2,.22]);B.quad('sign'+slot.atlas,bx+fn[0]*.16,ry+5,bz+fn[1]*.16,9,3,fn[0],fn[1],slot.uv);}}
}
function streetItem(B,c,solid){const x=c.x,z=c.z;
 if(c.kind==='tree'){B.box('grass',x,.08,z,1.6,.06,1.6,[.8,.75,.6],2);B.mesh('bark',GEO.cyl,x,1.6,z,.18,3.2,.18);for(let i=0;i<3;i++)B.mesh('leaf',GEO.ico,x+Math.sin(i*2.1+x)*.6,3.6+i*.5,z+Math.cos(i*2.1+z)*.6,1.5-i*.25,1.3,1.5-i*.25,[.32+i*.04,.5+((x*7)%10)/80,.28]);solid(x,1.6,z,.5,3.2,.5);}
 else if(c.kind==='lamp'){B.box('metal',x,3.4,z,.16,6.8,.16,[.25,.27,.28]);B.box('metal',x+(c.side==='w'?.7:c.side==='e'?-.7:0),6.75,z+(c.side==='n'?.7:c.side==='s'?-.7:0),c.side==='n'||c.side==='s'?.12:1.5,.12,c.side==='n'||c.side==='s'?1.5:.12,[.25,.27,.28]);B.box('light',x+(c.side==='w'?1.3:c.side==='e'?-1.3:0),6.62,z+(c.side==='n'?1.3:c.side==='s'?-1.3:0),.5,.08,.5);solid(x,3.4,z,.3,6.8,.3);}
 else if(c.kind==='bench'){const a=c.side==='n'||c.side==='s';B.box('bark',x,.45,z,a?1.9:.5,.08,a?.5:1.9,[.9,.75,.55]);B.box('bark',x+(c.side==='w'?-.22:c.side==='e'?.22:0),.75,z+(c.side==='n'?-.22:c.side==='s'?.22:0),a?1.9:.06,.5,a?.06:1.9,[.9,.75,.55]);B.box('metal',x,.22,z,a?1.7:.4,.44,a?.4:1.7,[.25,.25,.25]);solid(x,.5,z,a?2:.6,1,a?.6:2);}
 else if(c.kind==='hydrant'){B.mesh('metal',GEO.cyl,x,.4,z,.16,.8,.16,[.75,.2,.15]);B.mesh('metal',GEO.ico,x,.85,z,.17,.12,.17,[.75,.2,.15]);solid(x,.45,z,.35,.9,.35);}
 else if(c.kind==='bin'){B.mesh('metal',GEO.cyl,x,.45,z,.3,.9,.3,[.2,.32,.25]);solid(x,.45,z,.6,.9,.6);}
}
function buildPark(B,blk,park,solid){const l=blk.lot,r=seededRandom(park.seed),cx=(l.x0+l.x1)/2,cz=(l.z0+l.z1)/2;B.box('grass',cx,.06,cz,l.x1-l.x0,.04,l.z1-l.z0,[1,1,1],6);
 B.box('walk',cx,.09,cz,l.x1-l.x0,.02,3.2,[.95,.93,.88],4);B.box('walk',cx,.09,cz,3.2,.02,l.z1-l.z0,[.95,.93,.88],4);
 if(park.fountain){B.mesh('trim',GEO.cyl12,cx,.35,cz,4.2,.7,4.2,[.85,.83,.78]);B.mesh('water',GEO.cyl12,cx,.62,cz,3.8,.1,3.8);B.mesh('trim',GEO.cyl12,cx,1.3,cz,.5,1.6,.5,[.85,.83,.78]);B.mesh('trim',GEO.cyl12,cx,2.1,cz,1.3,.2,1.3,[.85,.83,.78]);solid(cx,.5,cz,8,1,8);}
 if(park.gazebo){const gx=cx+(l.x1-l.x0)/4,gz=cz+(l.z1-l.z0)/4;for(let i=0;i<6;i++){const a=i/6*Math.PI*2;B.mesh('trim',GEO.cyl,gx+Math.cos(a)*3,1.5,gz+Math.sin(a)*3,.15,3,.15,[.95,.95,.92]);solid(gx+Math.cos(a)*3,1.5,gz+Math.sin(a)*3,.35,3,.35);}B.mesh('roof',GEO.cone,gx,3.7,gz,4,1.6,4,[.55,.3,.25]);B.mesh('trim',GEO.cyl12,gx,.15,gz,3.4,.3,3.4,[.9,.88,.82]);}
 for(let i=0;i<14;i++){const x=l.x0+4+r()*(l.x1-l.x0-8),z=l.z0+4+r()*(l.z1-l.z0-8);if(Math.abs(x-cx)<5||Math.abs(z-cz)<5)continue;streetItem(B,{kind:'tree',x,z},solid);}
 for(const [dx,dz]of [[6,2.4],[-6,-2.4],[2.4,-6],[-2.4,6]])streetItem(B,{kind:'bench',x:cx+dx,z:cz+dz,side:Math.abs(dx)>Math.abs(dz)?'n':'w'},solid);}
// Ground-floor interiors are created when the player approaches and removed again behind them.
function furnish(world,b,hooks){const layout=interiorProps(b),items=[];for(const [i,p]of layout.props.entries()){const item=renderProp(world,{id:b.id+'-'+i,kind:p.kind,x:p.x,z:p.z,rot:p.rot});items.push(item);}const record={b,items,layout};hooks?.built?.(record);return record;}
function unfurnish(world,record,hooks){for(const item of record.items){if(item.burning)continue;item.group.removeFromParent();item.group.traverse(o=>{if(o.isMesh&&o.geometry&&!o.geometry.userData.shared)o.geometry.dispose();});const gone=new Set(item.colliders);world.solids=world.solids.filter(s=>!gone.has(s));world.targets=world.targets.filter(s=>!gone.has(s));for(const c of item.colliders)c.removeFromParent();}const set=new Set(record.items.filter(i=>!i.burning));world.items=world.items.filter(i=>!set.has(i));hooks?.removed?.(record);}
