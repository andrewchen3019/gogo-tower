import * as THREE from 'three';
import {box,cylinder,ell,mat,mesh,label} from './models.js';
import {seededRandom} from './layout.js';
function surfaceTexture(kind){const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d'),r=seededRandom(kind==='asphalt'?413:892);x.fillStyle=kind==='asphalt'?'#595b5a':'#a7a99e';x.fillRect(0,0,512,512);for(let i=0;i<42000;i++){const n=35+r()*170;x.fillStyle=`rgba(${n},${n},${n},${.08+r()*.25})`;x.fillRect(r()*512,r()*512,1+r()*2,1+r()*2);}if(kind==='asphalt'){x.strokeStyle='#343a39';x.lineWidth=2;for(let i=0;i<5;i++){x.beginPath();let px=r()*512,py=r()*512;x.moveTo(px,py);for(let j=0;j<10;j++){px+=(r()-.5)*50;py+=r()*25;x.lineTo(px,py);}x.stroke();}}else{for(let i=0;i<=512;i+=128){x.fillStyle='#7b817c';x.fillRect(i,0,2,512);x.fillRect(0,i,512,2);}}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(kind==='asphalt'?18:12,kind==='asphalt'?18:12);t.colorSpace=THREE.SRGBColorSpace;return t;}
// Ground around and inside the base: satellite terrain beyond the city, base paving and roads.
// The city itself (streets, blocks, buildings) is built by city.js.
export function addDistrict(world){const root=world.root,rand=seededRandom(3402),asphalt=surfaceTexture('asphalt'),paving=surfaceTexture('paving'),L=world.layout;
 // Genuine Landsat 7 pixels map the surrounding district. Close surfaces use modeled geometry.
 const satellite=new THREE.TextureLoader().load('assets/satellite-ground.jpg');satellite.colorSpace=THREE.SRGBColorSpace;satellite.anisotropy=8;satellite.offset.set(.26,.27);satellite.repeat.set(.43,.43);const terrain=mesh(root,new THREE.PlaneGeometry(12000,12000),new THREE.MeshStandardMaterial({map:satellite,roughness:1}),[0,-.28,0]);terrain.rotation.x=-Math.PI/2;terrain.castShadow=false;
 const pavementMaterial=new THREE.MeshStandardMaterial({map:paving,bumpMap:paving,bumpScale:.035,roughness:.92}),roadMaterial=new THREE.MeshStandardMaterial({map:asphalt,bumpMap:asphalt,bumpScale:.018,roughness:.95}),line=mat(0xe3d7a1),kerb=mat(0xb0b2a8);
 const flat=(m,p,s)=>{const b=box(world.detail,m,p,s);b.castShadow=false;b.receiveShadow=true;return b;};
 pavementMaterial.map.repeat.set(40,40);
 flat(pavementMaterial,[0,.008,-3],[344,.016,338]);
 flat(mat(0x5d6658,.95),[0,.012,5],[296,.02,306]);
 // Base roads and city streets.
 for(const [[x0,z0],[x1,z1]]of [...L.roads,[[0,158],[0,166]]]){const w=Math.abs(x1-x0)+(x0===x1?L.roadWidth:L.roadWidth),d=Math.abs(z1-z0)+(z0===z1?L.roadWidth:L.roadWidth);flat(roadMaterial,[(x0+x1)/2,.022,(z0+z1)/2],[x0===x1?L.roadWidth:w,.03,z0===z1?L.roadWidth:d]);
  const len=Math.hypot(x1-x0,z1-z0);for(let t=4;t<len-4;t+=9){const x=x0+(x1-x0)*t/len,z=z0+(z1-z0)*t/len;flat(line,[x,.04,z],[x0===x1?.14:4,.01,z0===z1?.14:4]);}}
 // Satellite briefing panel near the start links to image provenance in Credits.
 const board=mesh(root,new THREE.PlaneGeometry(3,3),new THREE.MeshBasicMaterial({map:satellite}),[-7.5,2.1,268]);board.rotation.y=.25;box(root,mat(0x283b40),[-7.5,2.1,267.92],[3.2,3.2,.12]);for(const x of [-8.5,-6.5])cylinder(root,mat(0x526466),[x,.55,268],.05,.05,1.1);world.solid(mat(0x526466),[-7.5,1.8,268],[3.3,3.6,.4],{flammable:true}).visible=false;
 mesh(root,new THREE.PlaneGeometry(3.5,.38),label('LANDSAT / GOGO CITY OVERVIEW'),[-7.5,4,268]);
 const sign=mesh(root,new THREE.PlaneGeometry(9,1.2),label('WELCOME TO GOGO CITY','#f5c879','#1b2826'),[0,7.6,298]);sign.rotation.y=Math.PI;for(const x of [-4.8,4.8])cylinder(root,mat(0x445961),[x,3.8,298],.1,.1,7.6);sign.position.y=7.6;
}
