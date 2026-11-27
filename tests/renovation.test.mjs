import test from 'node:test';
import assert from 'node:assert/strict';
import {generateLayout,arrivalSlot,departureSlot,archetypeFor,ARCHETYPES,toWorld,layoutTowers,STOREY} from '../dist/layout.js';
import {departmentFor} from '../dist/departments.js';
import {beginJump,advanceVertical,safeStairStep,reachesNextFloor} from '../dist/movement.js';
import {cleanRun} from '../dist/inventory.js';
test('every floor has a different plan: archetype, room shapes, purposes and corridors',()=>{
 const fingerprints=new Set();let lShaped=0,busyHalls=0;
 for(let f=1;f<=100;f++){const l=generateLayout(f,42);fingerprints.add(l.cells);assert.deepEqual(l,generateLayout(f,42));
  if(f>1)assert.notEqual(archetypeFor(f),archetypeFor(f-1));
  if(l.rooms.some(r=>{const cs=r.cells.map(([c])=>c),rs=r.cells.map(([,q])=>q);return(Math.max(...cs)-Math.min(...cs)+1)*(Math.max(...rs)-Math.min(...rs)+1)!==r.cells.length;}))lShaped++;
  if(l.rooms.some(r=>r.kind==='hall'&&l.edges.filter(e=>e.type!=='wall'&&(e.a===r.id||e.b===r.id)).length>=4))busyHalls++;
  assert.ok(new Set(l.rooms.map(r=>r.cells.length)).size>=3,'rooms come in several sizes');assert.ok(new Set(l.rooms.filter(r=>r.kind==='room').map(r=>r.type)).size>=12);}
 assert.equal(fingerprints.size,100);assert.equal(new Set(Array.from({length:100},(_,i)=>archetypeFor(i+1))).size,ARCHETYPES.length);
 assert.ok(lShaped>60,`non-rectangular rooms on ${lShaped} floors`);assert.ok(busyHalls>60,`hallways with many doors on ${busyHalls} floors`);
 assert.equal(new Set(Array.from({length:10},(_,i)=>departmentFor(i*10+1).name)).size,10);
});
test('each stair tower links two floors: the one you climb is the one you arrive in',()=>{
 for(let f=2;f<=100;f++){assert.equal(arrivalSlot(f),departureSlot(f-1));if(f<100){const a=arrivalSlot(f),d=departureSlot(f);assert.ok(a.side!==d.side||Math.hypot(a.x-d.x,a.z-d.z)>=16,'towers on a floor never overlap');}}
 assert.equal(generateLayout(1,1).arrival,null);assert.ok(generateLayout(1,1).facade.some(f=>f.type==='entrance'));
});
test('jump rises, cannot double-jump, lands, and respects a low ceiling',()=>{
 const b={feet:0,velocity:0,grounded:true};assert.ok(beginJump(b));assert.equal(beginJump(b),false);let apex=0;
 for(let i=0;i<120;i++){advanceVertical(b,1/120,0);apex=Math.max(apex,b.feet);}assert.ok(apex>.9&&apex<1.2);assert.equal(b.feet,0);assert.ok(b.grounded);assert.ok(beginJump(b));for(let i=0;i<120;i++){advanceVertical(b,1/120,0,2.2);assert.ok(b.feet+1.8<=2.2);}assert.ok(b.grounded);
});
test('tower doorways only connect at floor level, so no doorway is a drop',()=>{
 const l=generateLayout(30,8),towers=layoutTowers(l),dep=towers.find(t=>t.role==='departure'),arr=towers.find(t=>t.role==='arrival');
 const step=(t,u,w,feet,toW)=>{const a=toWorld(t.slot,u,w),b=toWorld(t.slot,u,toW);return safeStairStep({x:a.x,z:a.z,feet},b,towers);};
 assert.equal(step(dep,-2,.5,0,-.3),true);assert.equal(step(dep,2,.5,STOREY,-.3),false);
 assert.equal(step(arr,2,.5,0,-.3),true);assert.equal(step(arr,-2,.5,-STOREY,-.3),false);
 assert.equal(step(dep,-2,-.5,0,.4),true);
});
test('climbing past the switchback of the departure tower hands over to the next floor',()=>{
 const l=generateLayout(12,4),towers=layoutTowers(l),dep=towers.find(t=>t.role==='departure'),arr=towers.find(t=>t.role==='arrival');
 const at=(t,u,w)=>toWorld(t.slot,u,w);
 assert.equal(reachesNextFloor(12,at(dep,0,12.9),2.7,towers),true);assert.equal(reachesNextFloor(12,at(dep,2,6),4,towers),true);
 assert.equal(reachesNextFloor(12,at(dep,-2,6),1.1,towers),false);assert.equal(reachesNextFloor(12,at(dep,-2,1),0,towers),false);
 assert.equal(reachesNextFloor(12,at(arr,0,12.9),-2.7,towers),false);
 const top=generateLayout(100,4);assert.equal(reachesNextFloor(100,{x:0,z:0},2.7,layoutTowers(top)),false);
});
test('outdoor progress is resumable as level zero without invalidating interior saves',()=>{
 const s={version:2,floor:0,seed:55,health:77,inventory:{potions:3,grenades:2},entryInventory:{potions:2,grenades:3},collected:[],defeated:['gate:0']};assert.equal(cleanRun(s).floor,0);assert.deepEqual(cleanRun(s).defeated,s.defeated);assert.equal(cleanRun({...s,floor:-1}),null);assert.equal(cleanRun({...s,floor:25}).floor,25);
});
