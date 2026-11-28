import * as THREE from 'three';
import {box,cylinder,ell,mat,mesh,label} from './models.js';
import {seededRandom} from './layout.js';
function surfaceTexture(kind){const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d'),r=seededRandom(kind==='asphalt'?413:892);x.fillStyle=kind==='asphalt'?'#595b5a':'#a7a99e';x.fillRect(0,0,512,512);for(let i=0;i<42000;i++){const n=35+r()*170;x.fillStyle=`rgba(${n},${n},${n},${.08+r()*.25})`;x.fillRect(r()*512,r()*512,1+r()*2,1+r()*2);}if(kind==='asphalt'){x.strokeStyle='#343a39';x.lineWidth=2;for(let i=0;i<5;i++){x.beginPath();let px=r()*512,py=r()*512;x.moveTo(px,py);for(let j=0;j<10;j++){px+=(r()-.5)*50;py+=r()*25;x.lineTo(px,py);}x.stroke();}}else{for(let i=0;i<=512;i+=128){x.fillStyle='#7b817c';x.fillRect(i,0,2,512);x.fillRect(0,i,512,2);}}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(kind==='asphalt'?18:12,kind==='asphalt'?18:12);t.colorSpace=THREE.SRGBColorSpace;return t;}
function facade(seed){const c=document.createElement('canvas');c.width=256;c.height=512;const x=c.getContext('2d'),rand=seededRandom(seed);x.fillStyle=['#aaa79c','#818d91','#b1a899'][seed%3];x.fillRect(0,0,256,512);for(let y=0;y<512;y+=32)for(let x0=0;x0<256;x0+=32){x.fillStyle='#4b585b';x.fillRect(x0+6,y+5,18,20);x.fillStyle=rand()>.8?'#b9c2bf':'#647e86';x.fillRect(x0+7,y+6,16,17);x.fillStyle='#c6c2b5';x.fillRect(x0+5,y+25,21,2);x.fillStyle='#35474e';x.fillRect(x0+15,y+6,1,18);}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshStandardMaterial({map:t,roughness:.83});}
// Gogo City around the base: the avenue you arrive on, a ring road outside the base walls, city
// blocks, street trees and lamps. Base roads come from the layout so the map and AI agree.
export function addDistrict(world){const root=world.root,rand=seededRandom(3402),asphalt=surfaceTexture('asphalt'),paving=surfaceTexture('paving'),L=world.layout;
 // Genuine Landsat 7 pixels map the surrounding district. Close surfaces use modeled geometry.
 const satellite=new THREE.TextureLoader().load('assets/satellite-ground.jpg');satellite.colorSpace=THREE.SRGBColorSpace;satellite.anisotropy=8;satellite.offset.set(.26,.27);satellite.repeat.set(.43,.43);const terrain=mesh(root,new THREE.PlaneGeometry(12000,12000),new THREE.MeshStandardMaterial({map:satellite,roughness:1}),[0,-.28,0]);terrain.rotation.x=-Math.PI/2;terrain.castShadow=false;
 const pavementMaterial=new THREE.MeshStandardMaterial({map:paving,bumpMap:paving,bumpScale:.035,roughness:.92}),roadMaterial=new THREE.MeshStandardMaterial({map:asphalt,bumpMap:asphalt,bumpScale:.018,roughness:.95}),line=mat(0xe3d7a1),kerb=mat(0xb0b2a8);
 const flat=(m,p,s)=>{const b=box(world.detail,m,p,s);b.castShadow=false;b.receiveShadow=true;return b;};
 pavementMaterial.map.repeat.set(40,40);
 flat(pavementMaterial,[0,.008,60],[380,.016,500]);
 flat(mat(0x5d6658,.95),[0,.012,5],[296,.02,306]);
 // Base roads and city streets.
 for(const [[x0,z0],[x1,z1]]of [...L.roads,...L.cityRoads]){const w=Math.abs(x1-x0)+(x0===x1?L.roadWidth:L.roadWidth),d=Math.abs(z1-z0)+(z0===z1?L.roadWidth:L.roadWidth);flat(roadMaterial,[(x0+x1)/2,.022,(z0+z1)/2],[x0===x1?L.roadWidth:w,.03,z0===z1?L.roadWidth:d]);
  const len=Math.hypot(x1-x0,z1-z0);for(let t=4;t<len-4;t+=9){const x=x0+(x1-x0)*t/len,z=z0+(z1-z0)*t/len;flat(line,[x,.04,z],[x0===x1?.14:4,.01,z0===z1?.14:4]);}}
 for(const z of [176,295])for(let x=-7;x<=7;x+=1.4)flat(mat(0xd4d2bd),[x,.045,z],[.7,.012,4.5]);
 // Avenue sidewalks, trees, benches and lamps.
 for(const side of [-1,1]){flat(kerb,[side*9.2,.06,232],[.3,.12,130]);
  for(let z=186;z<=296;z+=22){const x=side*13.5,soil=mat(0x4c533c),trunk=mat(0x655646);box(root,soil,[x,.03,z],[2.6,.06,2.6]);cylinder(root,trunk,[x,1.8,z],.18,.3,3.6);world.solid(trunk,[x,1.8,z],[.75,3.6,.75],{flammable:true}).visible=false;for(let i=0;i<6;i++)ell(world.detail,mat([0x61734c,0x6d8055,0x526e49][i%3]),[x+(rand()-.5)*2.3,3.6+rand()*1.8,z+(rand()-.5)*2.3],[1.6,1.5,1.6]);}
  for(const z of [208,252]){const x=side*16.5;world.solid(mat(0x77684d),[x,.55,z],[.8,1.1,2.4],{flammable:true}).visible=false;for(const dz of [-.9,.9])box(root,mat(0x3d4743),[x,.3,z+dz],[.65,.6,.08]);for(let i=0;i<4;i++){box(world.detail,mat(0x77684d),[x-.3+i*.2,.65,z],[.14,.09,2.3]);box(world.detail,mat(0x77684d),[x+side*.36,.95+i*.1,z],[.06,.07,2.3]);}}
  for(let z=192;z<=292;z+=25){cylinder(root,mat(0x445961,.42,.7),[side*10.5,3.5,z],.08,.12,7);box(root,mat(0x445961,.42,.7),[side*9.6,7,z],[1.8,.08,.08]);ell(root,new THREE.MeshBasicMaterial({color:0xffdc9c}),[side*8.8,6.95,z],[.3,.08,.2]);world.solid(mat(0x445961),[side*10.5,3.5,z],[.35,7,.35],{flammable:true}).visible=false;}
 }
 // City blocks: solid, burnable facades along the avenue and beyond the ring road.
 const facadeMats=Array.from({length:6},(_,i)=>facade(i+1)),roof=mat(0x626e70);
 const block=(x,z,w,d,h,i)=>{const b=world.solid(facadeMats[i%6],[x,h/2,z],[w,h,d],{flammable:true});b.receiveShadow=true;box(world.detail,roof,[x,h+.3,z],[w+.6,.6,d+.6]);box(world.detail,mat(0x657477),[x+2,h+1.2,z],[3,1.8,3]);for(let y=3;y<h;y+=6)box(world.detail,mat(0x9b9e93),[x,y,z+d/2+.05],[w,.15,.12]);};
 let n=0;for(const side of [-1,1])for(const z of [196,228,262,296])block(side*(30+rand()*4),z,20,24,14+rand()*40,n++);
 for(let i=0;i<14;i++)block(-170+i*26,-205-rand()*12,20,18,20+rand()*55,n++);
 for(const side of [-1,1])for(let i=0;i<14;i++)block(side*(205+rand()*12),-160+i*28,18,22,18+rand()*55,n++);
 for(const side of [-1,1])for(let i=0;i<5;i++)block(side*(62+i*28),205+rand()*30,20,22,16+rand()*45,n++);
 for(let i=0;i<40;i++){const a=i/40*Math.PI*2,d=330+rand()*120;const b=box(world.detail,facadeMats[i%6],[Math.cos(a)*d,30,Math.sin(a)*d+60],[30,60+rand()*80,30]);b.castShadow=false;}
 // Satellite briefing panel near the start links to image provenance in Credits.
 const board=mesh(root,new THREE.PlaneGeometry(3,3),new THREE.MeshBasicMaterial({map:satellite}),[-7.5,2.1,268]);board.rotation.y=.25;box(root,mat(0x283b40),[-7.5,2.1,267.92],[3.2,3.2,.12]);for(const x of [-8.5,-6.5])cylinder(root,mat(0x526466),[x,.55,268],.05,.05,1.1);world.solid(mat(0x526466),[-7.5,1.8,268],[3.3,3.6,.4],{flammable:true}).visible=false;
 mesh(root,new THREE.PlaneGeometry(3.5,.38),label('LANDSAT / GOGO CITY OVERVIEW'),[-7.5,4,268]);
 const sign=mesh(root,new THREE.PlaneGeometry(9,1.2),label('WELCOME TO GOGO CITY','#f5c879','#1b2826'),[0,7.6,298]);sign.rotation.y=Math.PI;for(const x of [-4.8,4.8])cylinder(root,mat(0x445961),[x,3.8,298],.1,.1,7.6);
}
