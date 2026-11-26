import test from 'node:test';
import assert from 'node:assert/strict';
import {generateLayout} from '../dist/layout.js';
import {ROOM_TYPES,departmentFor} from '../dist/departments.js';
import {beginJump,advanceVertical,safeStairStep,reachesNextFloor} from '../dist/movement.js';
import {cleanRun} from '../dist/inventory.js';
test('every floor has 30 distinct room purposes and deterministic floor-specific plans',()=>{
 const fingerprints=new Set();
 for(let f=1;f<=100;f++){const l=generateLayout(f,42);assert.deepEqual(new Set(l.rooms.map(r=>r.type)),new Set(ROOM_TYPES));assert.equal(l.rooms[24].type,'reception');assert.equal(l.rooms[5].type,f===100?'vault':'security');fingerprints.add(JSON.stringify([l.edges.map(e=>e.type),l.rooms.map(r=>[r.type,r.rotation,r.variant])]));assert.deepEqual(l,generateLayout(f,42));}
 assert.equal(fingerprints.size,100);assert.equal(new Set(Array.from({length:10},(_,i)=>departmentFor(i*10+1).name)).size,10);
});
test('jump rises, cannot double-jump, lands, and respects a low ceiling',()=>{
 const b={feet:0,velocity:0,grounded:true};assert.ok(beginJump(b));assert.equal(beginJump(b),false);let apex=0;
 for(let i=0;i<120;i++){advanceVertical(b,1/120,0);apex=Math.max(apex,b.feet);}assert.ok(apex>.9&&apex<1.2);assert.equal(b.feet,0);assert.ok(b.grounded);assert.ok(beginJump(b));for(let i=0;i<120;i++){advanceVertical(b,1/120,0,2.2);assert.ok(b.feet+1.8<=2.2);}assert.ok(b.grounded);
});
test('stair guardrails contain both flights and allow the switchback',()=>{
 assert.equal(safeStairStep({x:16.5,z:-25,feet:1.2},{x:16.2,z:-25}),false);
 assert.equal(safeStairStep({x:23.5,z:-25,feet:4.2},{x:23.8,z:-25}),false);
 assert.equal(safeStairStep({x:19.4,z:-25,feet:2},{x:19.7,z:-25}),false);
 assert.equal(safeStairStep({x:19.4,z:-31.5,feet:2.7},{x:19.7,z:-31.5}),true);
 assert.equal(safeStairStep({x:18,z:-33,feet:2.7},{x:18,z:-33.4}),false);
 assert.equal(safeStairStep({x:20.7,z:-20.4,feet:5.4},{x:20.5,z:-20.4}),false);
 assert.equal(safeStairStep({x:18,z:-19,feet:0},{x:18,z:-20.1}),true);
});
test('walking into the upper landing advances floors without an interaction key',()=>{
 assert.equal(reachesNextFloor(1,{x:22,z:-20},5.4),true);assert.equal(reachesNextFloor(99,{x:22,z:-20},5.4),true);
 assert.equal(reachesNextFloor(100,{x:22,z:-20},5.4),false);assert.equal(reachesNextFloor(1,{x:22,z:-20},0),false);assert.equal(reachesNextFloor(1,{x:18,z:-20},5.4),false);
});
test('outdoor progress is resumable as level zero without invalidating interior saves',()=>{
 const s={version:2,floor:0,seed:55,health:77,inventory:{potions:3,grenades:2},entryInventory:{potions:2,grenades:3},collected:[],defeated:['gate:0']};assert.equal(cleanRun(s).floor,0);assert.deepEqual(cleanRun(s).defeated,s.defeated);assert.equal(cleanRun({...s,floor:-1}),null);assert.equal(cleanRun({...s,floor:25}).floor,25);
});
