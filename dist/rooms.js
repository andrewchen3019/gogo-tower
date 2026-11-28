import * as THREE from 'three';
import {box,ell,cylinder,mesh,mat,label,plush} from './models.js';
import {ROOM_NAMES} from './departments.js';
import {PROPS,partsOf} from './furnish.js';
import {cellX,cellZ,roomIndex} from './layout.js';
const screenCache=new Map(),floorCache=new Map();
function screenMaterial(kind,accent){const key=kind+accent;if(screenCache.has(key))return screenCache.get(key);const c=document.createElement('canvas');c.width=256;c.height=160;const x=c.getContext('2d');x.fillStyle='#07171c';x.fillRect(0,0,256,160);x.strokeStyle='#34565d';for(let i=0;i<256;i+=24){x.beginPath();x.moveTo(i,0);x.lineTo(i,160);x.stroke();}for(let y=0;y<160;y+=24){x.beginPath();x.moveTo(0,y);x.lineTo(256,y);x.stroke();}x.fillStyle='#'+accent.toString(16).padStart(6,'0');x.font='bold 15px monospace';x.fillText(kind.toUpperCase(),12,24);if(kind==='SURVEILLANCE'||kind==='TACTICAL MAP'){for(let i=0;i<8;i++){x.strokeRect(15+(i%4)*60,40+Math.floor(i/4)*50,46,35);x.fillRect(30+(i%4)*60,52+Math.floor(i/4)*50,4,4);}}else for(let i=0;i<7;i++)x.fillRect(12,43+i*15,40+((i*41)%180),3);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const m=new THREE.MeshBasicMaterial({map:t});screenCache.set(key,m);return m;}
export function flooring(kind,color){const key=kind+color;if(floorCache.has(key))return floorCache.get(key);const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='#'+color.toString(16).padStart(6,'0');x.fillRect(0,0,256,256);x.strokeStyle=kind==='wood'?'#342b214f':'#111c2229';x.lineWidth=2;const step=kind==='wood'?32:kind==='carpet'?8:kind==='stone'?128:64;for(let i=0;i<256;i+=step){x.beginPath();x.moveTo(i,0);x.lineTo(i,256);if(kind!=='wood'){x.moveTo(0,i);x.lineTo(256,i);}x.stroke();}if(kind==='wood'){for(let i=0;i<30;i++){x.fillStyle='#bc9e7320';x.fillRect((i*37)%256,(i*73)%256,2,70);}}if(kind==='carpet'){for(let i=0;i<900;i++){x.fillStyle=i%2?'#ffffff0c':'#0000000e';x.fillRect((i*53)%256,(i*97)%256,3,3);}}if(kind==='stone'){for(let i=0;i<120;i++){x.strokeStyle='#ffffff10';x.beginPath();x.moveTo((i*31)%256,(i*67)%256);x.lineTo((i*31)%256+20,(i*67)%256+9);x.stroke();}}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;const m=new THREE.MeshStandardMaterial({map:t,roughness:kind==='tile'?.43:kind==='stone'?.6:.88,metalness:kind==='tile'?.08:0});floorCache.set(key,m);return m;}
// Merge static visual details by material to keep draw calls low.
export function batchDetails(group){group.updateMatrixWorld(true);const batches=new Map(),inverse=group.matrixWorld.clone().invert();group.traverse(o=>{if(o.parent!==group||!o.isMesh||!o.visible||Array.isArray(o.material)||o.userData.keep)return;const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,o.matrixWorld));const list=batches.get(o.material)||[];list.push({g,o});batches.set(o.material,list);});for(const [material,list]of batches){if(list.length<2){list.forEach(v=>v.g.dispose());continue;}const out=new THREE.BufferGeometry();for(const name of ['position','normal','uv']){if(!list.every(v=>v.g.getAttribute(name)))continue;const size=list[0].g.getAttribute(name).itemSize,total=list.reduce((n,v)=>n+v.g.getAttribute(name).array.length,0),array=new Float32Array(total);let at=0;for(const v of list){array.set(v.g.getAttribute(name).array,at);at+=v.g.getAttribute(name).array.length;}out.setAttribute(name,new THREE.BufferAttribute(array,size));}for(const v of list){v.o.removeFromParent();v.g.dispose();}const m=new THREE.Mesh(out,material);m.receiveShadow=true;m.castShadow=true;group.add(m);}}
const BOOK=[0x627a74,0x9a7654,0x5e6c86,0xb0a183,0x8a4f45,0x4f6b52];
// Each builder draws inside its footprint: x in ±w/2, z in ±d/2, back at -z.
const BUILD={
 workstation(k){k.desk(0,-.4,1.9,.9,true);k.chair(0,.5);},
 desk_exec(k){k.B(k.wood,[0,1.02,-.45],[2.3,.12,1]);k.B(k.wood,[0,.5,-.92],[2.2,.95,.06]);for(const x of [-1,1])k.B(k.wood,[x,.5,-.45],[.12,.95,.95]);k.display('DIRECTOR',.4,1.45,-.8,.7,.42);k.B(k.white,[-.6,1.1,-.3],[.4,.02,.3]);k.chair(0,.6,true);},
 cabinet(k){k.B(k.trim,[0,1.25,0],[1.3,2.5,.65]);for(let i=0;i<4;i++){k.B(k.steel,[0,.25+i*.55,.335],[1.22,.035,.035]);k.B(k.black,[.28,.43+i*.55,.36],[.13,.04,.05]);}},
 filing(k){k.B(k.steel,[0,.7,0],[.9,1.4,.7]);for(let i=0;i<3;i++){k.B(k.black,[0,.3+i*.42,.355],[.8,.02,.02]);k.B(k.white,[0,.42+i*.42,.36],[.2,.05,.02]);}},
 shelf_books(k){k.shelf(1.7,.65,2.5,true);},
 shelf_supply(k){k.shelf(1.7,.65,2.3,false);},
 bookcase(k){k.shelf(2.4,.9,2.2,true);},
 sofa(k){k.B(k.fabric,[0,.4,.05],[2.1,.38,.8]);k.B(k.fabric,[0,.72,-.33],[2.1,.62,.2]);for(const x of [-.98,.98])k.B(k.fabric,[x,.55,.05],[.16,.5,.82]);for(const x of [-.65,0,.65])k.B(k.fabric,[x,.64,.08],[.6,.1,.64]);},
 armchair(k){k.B(k.fabric,[0,.38,.05],[.9,.36,.8]);k.B(k.fabric,[0,.72,-.36],[.9,.66,.18]);for(const x of [-.42,.42])k.B(k.fabric,[x,.55,.05],[.12,.4,.82]);},
 plant(k){k.C(k.pot,[0,.3,0],.3,.23,.6);for(let i=0;i<7;i++)k.E(k.leaf(i),[Math.sin(i*2)*.18,.78+i*.08,Math.cos(i*2)*.18],[.15,.4,.12]);},
 planter(k){k.B(k.stone,[0,.35,0],[1.6,.7,1.6]);k.B(mat(0x3b3226),[0,.71,0],[1.45,.04,1.45]);k.C(mat(0x5d4630),[0,1.2,0],.08,.12,1.1);for(let i=0;i<9;i++)k.E(k.leaf(i),[Math.sin(i*1.4)*.45,1.35+(i%3)*.15,Math.cos(i*1.4)*.45],[.32,.26,.32]);},
 table_round(k){k.C(k.wood,[0,.93,0],.6,.6,.06);k.C(k.steel,[0,.46,0],.06,.08,.9);k.C(k.steel,[0,.03,0],.35,.35,.04);for(const [x,z]of [[-.98,0],[.98,0],[0,-.98],[0,.98]])k.stool(x,z);k.C(k.white,[0,.97,0],.15,.15,.02);},
 table_long(k){k.B(k.wood,[0,.93,0],[3.2,.08,1.15]);for(const x of [-1.4,1.4])for(const z of [-.45,.45])k.B(k.steel,[x,.45,z],[.07,.9,.07]);for(const x of [-1.1,0,1.1]){k.stool(x,-.98);k.stool(x,.98);}k.display('AGENDA',0,.98,0,.6,.35,true);},
 bed(k){k.B(k.steel,[0,.25,0],[1.25,.35,2.15]);k.B(k.white,[0,.52,.02],[1.18,.2,2.05]);k.B(k.fabric,[0,.64,.3],[1.22,.06,1.4]);k.E(k.white,[0,.7,-.7],[.42,.11,.22]);k.B(k.steel,[0,.6,-1.05],[1.25,.75,.06]);},
 bunk(k){for(const y of [.25,1.35]){k.B(k.steel,[0,y,0],[1.2,.12,2.1]);k.B(k.white,[0,y+.14,0],[1.12,.16,2.02]);k.B(k.fabric,[0,y+.24,.3],[1.15,.05,1.3]);}for(const x of [-.58,.58])for(const z of [-1.02,1.02])k.B(k.steel,[x,1.1,z],[.06,2.2,.06]);for(let i=0;i<4;i++)k.B(k.steel,[.6,.4+i*.35,.9],[.04,.04,.3]);},
 lockers(k){k.B(k.trim,[0,1.1,0],[2,2.2,.6]);for(let i=0;i<4;i++){k.B(k.black,[-.75+i*.5,1.85,.305],[.3,.04,.02]);k.B(k.steel,[-.75+i*.5+.18,1.1,.31],[.03,.16,.02]);k.B(k.black,[-.5+i*.5,1.1,.305],[.02,2.1,.02]);}},
 rack(k){k.B(k.black,[0,1.15,0],[1,2.3,1.2]);for(let i=0;i<8;i++){k.B(mat(0x26343a),[0,.2+i*.26,.605],[.9,.18,.02]);for(let j=0;j<3;j++)k.B(k.led(j),[-.35+j*.1,.2+i*.26,.62],[.035,.025,.01]);}},
 generator(k){k.B(k.trim,[0,.55,0],[2.4,1.1,1.8]);const m=k.C(k.steel,[0,1.3,0],.6,.6,1.9);m.rotation.z=Math.PI/2;for(let i=0;i<8;i++)k.B(k.black,[-.95+i*.27,.6,.91],[.08,.7,.02]);k.B(k.accent,[.9,1.6,.6],[.35,.25,.05]);k.C(k.steel,[-.9,1.75,-.6],.1,.1,.4);},
 target(k){k.B(k.steel,[0,1,0],[.07,2,.07]);k.B(k.steel,[0,.03,0],[1.1,.06,.25]);const d=mesh(k.g,new THREE.CircleGeometry(.55,24),k.white,[0,1.8,.04]);d.userData.keep=false;for(const r of [.36,.2,.07])mesh(k.g,new THREE.RingGeometry(r-.025,r,24),mat(r<.1?0xbb5545:0x292f30),[0,1.8,.05+r*.01]);},
 weapon_rack(k){k.B(k.trim,[0,1.1,-.15],[2,2.2,.3]);for(let i=0;i<5;i++){k.B(k.black,[-.8+i*.4,1.4,.05],[.1,1.1,.1]);k.B(k.wood,[-.8+i*.4,.95,.05],[.16,.32,.12]);}k.B(k.steel,[0,.4,.1],[1.9,.06,.4]);},
 workbench(k){k.B(k.wood,[0,.92,0],[2.2,.1,1]);for(const x of [-1,1])k.B(k.steel,[x,.45,0],[.08,.9,.9]);k.B(k.trim,[0,1.5,-.45],[2.1,1,.06]);for(let i=0;i<6;i++)k.B(k.steel,[-.8+i*.32,1.5,-.4],[.05,.4,.04]);k.B(k.accent,[.6,1.05,.1],[.5,.2,.35]);},
 lab_bench(k){k.B(k.white,[0,.96,0],[2.6,.08,1]);k.B(k.trim,[0,.45,0],[2.5,.9,.9]);for(let i=0;i<5;i++){k.C(mat(i%2?0x78aaa0:0x9b9bc1,.2),[-.9+i*.45,1.15,-.1],.08,.12,.3);k.C(k.white,[-.9+i*.45,1.35,-.1],.035,.035,.12);}k.B(k.black,[.9,1.12,.25],[.4,.25,.3]);},
 washer(k){k.B(k.white,[0,.55,0],[.9,1.1,.9]);const drum=mesh(k.g,new THREE.TorusGeometry(.28,.06,12,24),k.steel,[0,.52,.46]);mesh(k.g,new THREE.CircleGeometry(.24,24),mat(0x2d424d,.15,.4),[0,.52,.461]);k.B(k.black,[0,.98,.45],[.7,.1,.02]);},
 stall(k){k.B(k.trim,[0,1.05,.72],[1.3,1.9,.05]);for(const x of [-.63,.63])k.B(k.trim,[x,1.05,0],[.05,1.9,1.5]);k.B(k.white,[0,.42,-.4],[.42,.38,.55]);const s=mesh(k.g,new THREE.TorusGeometry(.2,.04,8,20),k.white,[0,.62,-.35]);s.rotation.x=Math.PI/2;k.B(k.steel,[.4,1.1,.75],[.03,.14,.03]);},
 sink(k){k.B(k.white,[0,.85,0],[1.6,.15,.6]);for(const x of [-.4,.4]){k.E(k.steel,[x,.89,.02],[.22,.06,.16]);k.C(k.steel,[x,1.02,-.2],.02,.02,.2);}k.B(mat(0x9bb6bf,.05,.95),[0,1.7,-.28],[1.4,.8,.03]);k.B(k.steel,[0,.4,-.2],[.08,.8,.08]);},
 stove(k){k.B(k.steel,[0,.5,0],[2,1,.8]);k.B(k.black,[0,1.03,0],[1.9,.06,.7]);for(const x of [-.6,-.2,.2,.6]){const b=mesh(k.g,new THREE.TorusGeometry(.13,.025,6,18),k.steel,[x,1.07,0]);b.rotation.x=Math.PI/2;}k.B(k.black,[0,.5,.41],[1.6,.5,.02]);k.B(k.steel,[0,2.1,-.1],[1.9,.3,.6]);},
 fridge(k){k.B(k.white,[0,1.05,0],[1,2.1,.8]);k.B(k.steel,[.38,1.3,.41],[.04,.6,.04]);k.B(k.steel,[0,1.45,.405],[.96,.02,.01]);},
 counter(k){k.B(k.trim,[0,.55,0],[3,1.1,.9]);k.B(k.wood,[0,1.12,.05],[3.1,.06,1]);k.B(k.accent,[0,.6,.455],[2.8,.08,.02]);k.display('WELCOME',-.8,1.4,-.2,.55,.33);k.B(k.black,[.9,1.2,-.1],[.35,.12,.25]);},
 vending(k){k.B(k.accent,[0,1,0],[1.1,2,.85]);k.B(mat(0x1d2c33,.1,.6),[-.12,1.15,.43],[.7,1.4,.02]);for(let i=0;i<5;i++)for(let j=0;j<3;j++)k.B(mat(BOOK[(i+j)%6]),[-.36+j*.22,.6+i*.27,.4],[.14,.18,.04]);k.B(k.black,[.4,1.2,.44],[.12,.4,.02]);},
 cooler(k){k.B(k.white,[0,.5,0],[.45,1,.45]);k.C(mat(0x8fc4d8,.1,.1),[0,1.15,0],.18,.18,.36);},
 bench(k){k.B(k.wood,[0,.45,0],[2,.08,.55]);for(const x of [-.85,.85])k.B(k.steel,[x,.22,0],[.08,.44,.45]);},
 crates(k){k.B(k.crate,[0,.35,0],[1.3,.7,1.3]);k.B(k.crate,[.1,1,-.05],[.9,.6,.9]);for(const y of [.35,1])k.B(k.black,[0,y,.66],[1,.04,.02]);},
 pallet(k){k.B(k.wood,[0,.07,0],[1.6,.14,1.2]);for(let i=0;i<3;i++)for(let j=0;j<2;j++)k.B(k.box(i+j),[-.5+i*.5,.42+j*.55,0],[.48,.53,1.1]);},
 treadmill(k){k.B(k.black,[0,.15,.1],[.85,.2,1.8]);k.B(mat(0x222a2d),[0,.26,.1],[.7,.02,1.6]);for(const x of [-.4,.4])k.B(k.steel,[x,.75,-.75],[.06,1.1,.06]);k.B(k.steel,[0,1.3,-.8],[.85,.06,.3]);k.display('RUN 5.0',0,1.38,-.85,.4,.22);},
 weights(k){k.B(k.fabric,[0,.5,0],[.5,.14,1.4]);k.B(k.steel,[0,.25,0],[.1,.5,.1]);for(const z of [-.8,.8])k.B(k.steel,[0,.55,z],[1.2,.06,.06]);const bar=k.C(k.steel,[0,1,-.7],.03,.03,1.4);bar.rotation.z=Math.PI/2;for(const x of [-.6,.6]){const w=k.C(k.black,[x,1,-.7],.22,.22,.12);w.rotation.z=Math.PI/2;}},
 console(k){k.B(k.trim,[0,.5,.1],[2.4,1,.8]);k.B(k.black,[0,1.02,.2],[2.3,.06,.6]);for(let i=0;i<3;i++)k.display(['RADIO NET','PATROLS','SECTOR MAP'][i],-.75+i*.75,1.45,-.25,.62,.38);for(let i=0;i<12;i++)k.E(k.led(i),[-1+i*.18,1.07,.35],[.03,.02,.03]);},
 map_table(k){k.B(k.trim,[0,.45,0],[2.4,.9,1.6]);k.display('TACTICAL MAP',0,.93,0,2.2,1.4,true);},
 cubicle(k){k.B(k.fabric,[0,.75,-1.05],[2.2,1.5,.1]);k.B(k.fabric,[-1.05,.75,0],[.1,1.5,2.2]);k.desk(.1,-.62,1.9,.76,true);k.chair(.2,.4);},
 seats(k){for(let i=0;i<4;i++){const x=-1.2+i*.8;k.B(k.fabric,[x,.45,.05],[.7,.12,.55]);k.B(k.fabric,[x,.8,-.25],[.7,.6,.1]);}k.B(k.steel,[0,.22,0],[3.1,.06,.5]);},
 podium(k){k.B(k.wood,[0,.6,0],[.9,1.2,.7]);k.B(k.wood,[0,1.24,.05],[.95,.06,.6]).rotation.x=-.2;k.B(k.accent,[0,.75,.36],[.4,.4,.02]);k.C(k.black,[0,1.4,-.1],.01,.01,.35);},
 copier(k){k.B(k.white,[0,.6,0],[1.2,1.2,.8]);k.B(mat(0x9bb6bf,.05,.95),[0,1.22,0],[1,.02,.6]);k.B(k.black,[.35,1.1,.41],[.3,.12,.02]);k.B(k.steel,[-.65,.85,0],[.1,.1,.5]);},
 bin(k){k.C(k.steel,[0,.38,0],.22,.18,.76);},
 display_case(k){k.B(k.wood,[0,.4,0],[1.6,.8,.7]);k.B(mat(0x9bc6cf,.05,.3),[0,1.2,0],[1.5,.8,.6]);k.E(mat(0xe8af46,.25,.8),[-.4,.95,0],[.12,.15,.12]);k.B(mat(0x83e5ba,.2,.4),[.3,.92,0],[.18,.2,.18]);},
 stretcher(k){k.B(k.steel,[0,.7,0],[.75,.08,1.95]);k.B(k.white,[0,.8,0],[.7,.1,1.9]);for(const x of [-.32,.32])for(const z of [-.85,.85]){k.B(k.steel,[x,.35,z],[.04,.7,.04]);k.E(k.black,[x,.06,z],[.06,.06,.06]);}},
 med_cabinet(k){k.B(k.white,[0,1,0],[1.2,2,.5]);k.B(mat(0xbd4c47),[0,1.6,.26],[.4,.1,.01]);k.B(mat(0xbd4c47),[0,1.6,.26],[.1,.4,.01]);k.B(k.steel,[0,1,.255],[1.15,.02,.01]);},
 fountain(k){k.C(k.stone,[0,.3,0],1.5,1.5,.6);k.C(mat(0x5a9fb5,.05,.3),[0,.58,0],1.3,1.3,.04);k.C(k.stone,[0,.9,0],.18,.25,.6);k.C(k.stone,[0,1.2,0],.55,.4,.12);k.E(mat(0xc4e8f0,.05,.2),[0,1.3,0],[.35,.15,.35]);},
 statue(k){k.B(k.stone,[0,.45,0],[1.3,.9,1.3]);const bronze=mat(0x8e6a3c,.4,.7);k.E(bronze,[0,1.45,0],[.38,.5,.3]);k.E(bronze,[0,2.15,0],[.33,.31,.28]);for(const x of [-.25,.25]){k.E(bronze,[x,2.42,0],[.12,.12,.06]);k.E(bronze,[x*1.5,1.5,.1],[.12,.28,.12]);}k.E(bronze,[0,2.08,.25],[.14,.11,.1]);},
 tv_stand(k){k.B(k.wood,[0,.3,0],[2,.6,.6]);k.display('GOGO NEWS',0,1.15,-.2,1.6,.9);},
 pool_table(k){k.B(k.wood,[0,.72,0],[2.6,.16,1.5]);k.B(mat(0x2f6b45),[0,.81,0],[2.3,.02,1.2]);for(const x of [-1.15,1.15])for(const z of [-.6,.6])k.B(k.wood,[x,.35,z],[.15,.7,.15]);for(let i=0;i<5;i++)k.E(mat(BOOK[i]),[-.4+i*.12,.86,(i%2)*.1],[.04,.04,.04]);},
 tool_cart(k){k.B(k.accent,[0,.5,0],[.9,.7,.6]);for(const y of [.3,.6])k.B(k.black,[0,y,.305],[.8,.02,.02]);for(const x of [-.38,.38])for(const z of [-.24,.24])k.E(k.black,[x,.07,z],[.06,.06,.06]);k.B(k.steel,[0,.9,0],[.6,.05,.3]);},
 mail_sorter(k){k.B(k.wood,[0,.9,0],[2.4,1.8,.7]);for(let i=0;i<4;i++)for(let j=0;j<6;j++)k.B(k.black,[-1+j*.4,.5+i*.35,.33],[.34,.28,.04]);k.B(k.white,[0,1.83,.05],[2.3,.05,.6]);},
 safe(k){k.B(mat(0x384a4f,.35,.75),[0,.7,0],[1,1.4,1]);const d=k.C(k.steel,[.15,.8,.5],.16,.16,.05);d.rotation.x=Math.PI/2;k.B(k.accent,[-.3,.8,.51],[.05,.5,.02]);},
 gold(k){for(let i=0;i<9;i++)k.B(mat(0xe8af46,.25,.85),[-.45+(i%3)*.45,.12+Math.floor(i/3)*.18,(i%2)*.2-.1],[.38,.16,.2]);},
 piano(k){k.B(k.black,[0,.6,-.2],[1.6,1.2,.9]);k.B(k.white,[0,.75,.35],[1.5,.05,.3]);for(let i=0;i<14;i++)k.B(k.black,[-.65+i*.1,.78,.3],[.04,.02,.15]);k.B(k.black,[0,.35,.5],[.8,.08,.35]);},
 coat_rack(k){k.C(k.wood,[0,.9,0],.04,.05,1.8);k.C(k.wood,[0,.03,0],.24,.24,.05);for(let i=0;i<4;i++)k.E(k.fabric,[Math.sin(i*1.6)*.15,1.55,Math.cos(i*1.6)*.15],[.12,.3,.12]);},
 pedestal(k){k.B(mat(0x414e44,.3,.65),[0,.35,0],[1.5,.7,1.5]);k.B(k.accent,[0,.71,0],[1.3,.02,1.3]);}
};
export function renderProp(world,prop){
 const room=world.layout.rooms[prop.room],def=PROPS[prop.kind],g=new THREE.Group();g.position.set(prop.x,0,prop.z);g.rotation.y=prop.rot*Math.PI/2;world.root.add(g);
 const style=room?.style??0,k={g,
  trim:mat(world.layout.department.trim,.65,.25),wood:mat(style%2?0x806246:0x66543e),steel:mat(0x65747b,.38,.65),white:mat(0xd4d8d1,.4),black:mat(0x1a252b,.5),fabric:mat([0x466570,0x596b5b,0x7a5148,0x6a6178][style%4]),accent:mat(room?.accent??0xc2aa75),pot:mat(0x8b7a65),stone:mat(0xa49e90,.75),crate:mat(0x8d7148),
  leaf:i=>mat(i%2?0x416a48:0x63865b),led:i=>mat(i%3?0x70be96:0xe5bc70),box:i=>mat([0xa58a5e,0x917650,0xb59a6a][i%3]),
  B:(m,p,s)=>box(g,m,p,s),E:(m,p,s)=>ell(g,m,p,s),C:(m,p,a,b,h)=>cylinder(g,m,p,a,b,h),
  display:(text,x,y,z,w=1.1,h=.65,flat=false)=>{box(g,mat(0x1a252b,.5),[x,y,z],flat?[w+.08,.04,h+.08]:[w+.08,h+.08,.06]);const s=mesh(g,new THREE.PlaneGeometry(w,h),screenMaterial(text,room?.accent??0xc2aa75),flat?[x,y+.025,z]:[x,y,z+.035]);if(flat)s.rotation.x=-Math.PI/2;},
 };
 for(const [m,kind]of [[k.wood,'wood'],[k.crate,'wood'],[k.fabric,'fabric'],[k.stone,'concrete'],[k.pot,'concrete']])m.userData.surface??=kind;const boxMat=k.box;k.box=i=>{const m=boxMat(i);m.userData.surface??='wood';return m;};
 k.chair=(x,z,exec=false)=>{k.B(k.fabric,[x,.55,z],[.55,.1,.55]);k.B(k.fabric,[x,exec?1.05:.92,z+.25],[.55,exec?.9:.7,.1]);k.C(k.steel,[x,.27,z],.04,.05,.48);k.B(k.steel,[x,.05,z],[.6,.05,.06]);k.B(k.steel,[x,.05,z],[.06,.05,.6]);};
 k.stool=(x,z)=>{k.B(k.fabric,[x,.5,z],[.46,.08,.46]);k.C(k.steel,[x,.25,z],.03,.04,.48);};
 k.desk=(x,z,w,d,computer)=>{k.B(k.wood,[x,1.02,z],[w,.1,d]);for(const dx of [-w/2+.08,w/2-.08])k.B(k.steel,[x+dx,.5,z],[.07,1,d-.1]);if(computer){k.display('SYSTEM ONLINE',x,1.45,z-d/2+.15,.7,.42);k.B(k.steel,[x,1.15,z-d/2+.15],[.05,.22,.05]);k.B(k.black,[x,1.08,z+.12],[.55,.03,.18]);}else k.B(k.white,[x-.3,1.08,z],[.4,.01,.3]);};
 k.shelf=(w,d,h,books)=>{for(const dx of [-w/2+.04,w/2-.04])k.B(k.steel,[dx,h/2,0],[.07,h,d]);k.B(k.steel,[0,h/2,-d/2+.02],[w,h,.03]);for(let y=.22;y<h-.2;y+=.58){k.B(k.wood,[0,y,0],[w,.06,d]);const n=books?Math.floor(w/.17):Math.floor(w/.5);for(let i=0;i<n;i++){const bw=books?.12:.4;k.B(books?mat(BOOK[(i*7+y*10+style|0)%6]):k.box(i),[-w/2+.14+i*(books?.17:.5),y+.2,0],[bw,books?.32+((i*13)%5)*.02:.34,d*.8]);}}};
 (BUILD[prop.kind]||BUILD.crates)(k);
 batchDetails(g);if(def.h<1.3)g.traverse(o=>{if(o.isMesh)o.castShadow=false;});
 const item={id:prop.id,kind:prop.kind,prop,group:g,colliders:[],hp:Math.round(55+def.fuel*2.2),fuel:def.fuel,burn:0,x:prop.x,z:prop.z,y:def.h*.6,h:def.h,radius:Math.max(def.w,def.d)/2,room:prop.room,flammable:true,destroyed:false};
 for(const p of partsOf(prop)){const sy=p.h-p.y0,cy=p.y0+sy/2;const c=box(world.root,mat(0x000000),[p.x,cy,p.z],[p.w,sy,p.d]);c.visible=false;c.castShadow=c.receiveShadow=false;c.userData.obstacle={x:p.x,y:cy,z:p.z,sx:p.w,sy,sz:p.d,hp:Infinity,max:Infinity};c.userData.roomProp=true;c.userData.item=item;world.targets.push(c);world.solids.push(c);item.colliders.push(c);}
 world.items.push(item);return item;
}
// Signs, finishes and identity for each room or corridor.
export function decorateRoom(world,room){
 const dept=world.layout.department,kind=room.kind==='hall'?(dept.flooring==='carpet'?'carpet':'stone'):['bathroom','kitchen','medical','laboratory','laundry','server'].includes(room.type)?'tile':['gym','training','armory','generator','workshop'].includes(room.type)?'rubber':['executive','library','lounge','meeting','auditorium'].includes(room.type)?(room.style%2?'wood':'carpet'):room.type==='lobby'||room.type==='atrium'||room.type==='gallery'?'stone':dept.flooring;
 const tone=kind==='tile'?[0x989f99,0xa9b0a5,0x8a9a9c][room.style%3]:kind==='wood'?[0x76654f,0x8a6d4c,0x5e4c39][room.style%3]:kind==='rubber'?[0x455055,0x52584a,0x3f4b52][room.style%3]:kind==='carpet'?[0x5f5a6e,0x6a5148,0x4c6062,0x705f4a][room.style%4]:kind==='stone'?[0xa49e90,0x8e8a80,0xb8b1a0][room.style%3]:[0x6f776d,0x7c7a6c][room.style%2];
 const fm=flooring(kind,tone);
 const grid=room.cells;for(const [c,r]of grid){const tile=box(world.detail,fm,[cellX(c),.013,cellZ(r)],[CELLW,.025,CELLW]);tile.castShadow=false;tile.receiveShadow=true;}
 // Sign on a plain wall of the hub cell, facing into the room.
 const hc=Math.floor((room.x+24)/4),hr=Math.floor((room.z+20)/4);
 const options=[['n',0,-1],['s',0,1],['w',-1,0],['e',1,0]].filter(([s,dc,dr])=>roomIndex(world.layout,cellX(hc+dc),cellZ(hr+dr))!==room.id);
 const side=options.find(([s,dc,dr])=>{const e=wallEdgeAt(world.layout,hc,hr,s);return !e||e.type==='wall'||e.type==='window'||e.type==='blank';})||options[0];
 if(side){const [s]=side,cx=cellX(hc),cz=cellZ(hr),off=1.86;const pos=s==='n'?[cx,3.55,cz-off]:s==='s'?[cx,3.55,cz+off]:s==='w'?[cx-off,3.55,cz]:[cx+off,3.55,cz];const rot=s==='n'?0:s==='s'?Math.PI:s==='w'?Math.PI/2:-Math.PI/2;const name=room.kind==='hall'?'CORRIDOR '+String.fromCharCode(65+room.id%26):ROOM_NAMES[room.type]||room.type;const sign=mesh(world.detail,new THREE.PlaneGeometry(2.8,.45),label(name,'#e9dfc5'),pos);sign.rotation.y=rot;sign.castShadow=false;const num=mesh(world.detail,new THREE.PlaneGeometry(1.1,.25),label(String(world.floor).padStart(2,'0')+'–'+String(room.id+1).padStart(2,'0'),'#d5bc83'),[pos[0],3.15,pos[2]]);num.rotation.y=rot;num.castShadow=false;}
 room.name=room.kind==='hall'?'Corridor':ROOM_NAMES[room.type]||room.type;
}
const CELLW=3.98;
function wallEdgeAt(layout,c,r,side){const id=side==='e'?`v${c+1}-${r}`:side==='w'?`v${c}-${r}`:side==='s'?`h${c}-${r+1}`:`h${c}-${r}`;return layout.edges.find(e=>e.id===id)||layout.facade.find(f=>f.id==='f'+side+(side==='n'||side==='s'?c:r));}
