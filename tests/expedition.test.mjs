import test from 'node:test';
import assert from 'node:assert/strict';
import {generateLayout,createNavigation,STAIR_NODES,supportHeight} from '../dist/layout.js';
import {makePanel,intersectsBody,damageCell} from '../dist/voxels.js';
import {collectItem,usePotion,consumeGrenade,cleanRun} from '../dist/inventory.js';

test('all 100 floors connect every room and both stair flights',()=>{
 for(let floor=1;floor<=100;floor++)for(const seed of [13,91,7123]){
  const layout=generateLayout(floor,seed),nav=createNavigation(layout);
  for(const room of layout.rooms)assert.ok(nav.route('r24','r'+room.id).length,`floor ${floor} room ${room.id}`);
  assert.deepEqual(nav.route('s0','s5').map(n=>n.id),STAIR_NODES.map(n=>n.id));
  for(const e of layout.edges.filter(e=>e.type==='door'))assert.ok(nav.links.get('p'+e.id).has('r'+e.a)&&nav.links.get('p'+e.id).has('r'+e.b));
  assert.ok(layout.groups.some(g=>g.stairs&&g.count>=1));
  assert.ok(layout.groups.filter(g=>!g.stairs).every(g=>![24,18,25].includes(g.room)&&g.count>=2));
 }
});
test('new seeds vary maze, squad placement and count; resume seed reproduces them',()=>{
 const layouts=Array.from({length:24},(_,i)=>generateLayout(15,i+1));
 assert.ok(new Set(layouts.map(l=>l.groups.reduce((n,g)=>n+g.count,0))).size>3);
 assert.ok(new Set(layouts.map(l=>l.groups.map(g=>g.room).join(','))).size>20);
 assert.ok(new Set(layouts.map(l=>l.edges.map(e=>e.type).join(','))).size>20);
 assert.deepEqual(generateLayout(15,42),generateLayout(15,42));
});
test('switchback walking surfaces connect continuously and distinguish overlapping landings',()=>{
 let current=0;
 for(let i=0;i<STAIR_NODES.length-1;i++){
  const a=STAIR_NODES[i],b=STAIR_NODES[i+1];
  for(let j=0;j<=100;j++){const t=j/100,h=supportHeight(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,current);assert.notEqual(h,null);assert.ok(Math.abs(h-current)<.06);current=h;}
 }
 assert.equal(current,5.4);assert.equal(supportHeight(22,-19,0),0);assert.equal(supportHeight(22,-19,5.4),5.4);
 assert.equal(supportHeight(25,0),null);
});
test('destroyed wall voxels create a real body-sized opening; adjacent wall remains solid',()=>{
 const cells=makePanel({x:0,z:0});const blocked=x=>cells.some(c=>intersectsBody(c,x,0,0));
 assert.equal(blocked(0),true);
 for(const c of cells)if(Math.abs(c.x)<1.1&&c.y<2.5)damageCell(c,100);
 assert.equal(blocked(0),false);assert.equal(blocked(2),true);
 const cell=cells.find(c=>c.hp>0);assert.equal(damageCell(cell,22),false);assert.equal(cell.hp,66);
});
test('doors can open or be breached; glass breaks faster than concrete',()=>{
 const door=makePanel({x:0,z:0,width:2.4,height:3.3,kind:'door'});
 assert.ok(door.some(c=>intersectsBody(c,0,0,0)));assert.ok(!door.some(c=>intersectsBody(c,0,0,0,.32,1.8,3.5)));
 for(const c of door)damageCell(c,40);assert.ok(!door.some(c=>intersectsBody(c,0,0,0)));
 const glass=makePanel({x:0,z:0,kind:'glass'})[0];assert.equal(damageCell(glass,22),true);
});
test('inventory stores pickups, respects capacity and only spends usable supplies',()=>{
 const bag={potions:2,grenades:11};assert.equal(collectItem(bag,'potions'),1);assert.equal(bag.potions,3);
 assert.deepEqual(usePotion(bag,100),{used:false,health:100});assert.equal(bag.potions,3);
 assert.deepEqual(usePotion(bag,40),{used:true,health:85});assert.equal(bag.potions,2);
 assert.equal(collectItem(bag,'grenades',4),1);assert.equal(collectItem(bag,'grenades'),0);
 for(let i=0;i<12;i++)assert.ok(consumeGrenade(bag));assert.equal(consumeGrenade(bag),false);
});
test('resume data retains supplies and cleared enemies, rejects invalid floors',()=>{
 const save={version:2,floor:80,seed:981,health:66,inventory:{potions:4,grenades:8},entryInventory:{potions:5,grenades:7},collected:['loot-1'],defeated:['2:1']};
 assert.deepEqual(cleanRun(JSON.parse(JSON.stringify(save))),save);
 assert.equal(cleanRun({...save,floor:101}),null);
 assert.deepEqual(cleanRun({...save,inventory:{potions:-4,grenades:999}}).inventory,{potions:0,grenades:12});
});
