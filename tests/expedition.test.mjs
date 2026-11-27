import test from 'node:test';
import assert from 'node:assert/strict';
import {generateLayout,createNavigation,towerNodes,supportHeight,layoutTowers,toWorld,STOREY} from '../dist/layout.js';
import {partsOf} from '../dist/furnish.js';
import {makePanel,intersectsBody,damageCell} from '../dist/voxels.js';
import {cleanRun} from '../dist/inventory.js';

test('every room on all 100 floors is reachable from the arrival point, around the furniture',()=>{
 for(let floor=1;floor<=100;floor++)for(const seed of [13,7123]){
  const layout=generateLayout(floor,seed),nav=createNavigation(layout),from={x:layout.entryPoint.x,y:0,z:layout.entryPoint.z};
  for(const room of layout.rooms)assert.ok(nav.route(from,{x:room.x,y:0,z:room.z}).length,`floor ${floor} room ${room.id} (${room.type})`);
  if(floor<100){const top=nav.towers.find(t=>t.role==='departure').nodes[6],path=nav.route(from,top);assert.ok(path.length,`floor ${floor} stairs`);assert.equal(path.at(-1).y,STOREY);}
  else{assert.equal(layout.departure,null);assert.ok(layout.rooms.some(r=>r.type==='vault'));assert.ok(layout.vault?.treasure);}
  for(const e of layout.edges)assert.ok(['wall','door','open'].includes(e.type));
  for(const room of layout.rooms)assert.ok(layout.edges.some(e=>e.type!=='wall'&&(e.a===room.id||e.b===room.id))||layout.facade.some(f=>f.a===room.id&&['door','entrance'].includes(f.type)),`floor ${floor} room ${room.id} has an opening`);
  assert.ok(layout.groups.some(g=>g.stairs&&g.count>=1)||floor===100);
  assert.ok(layout.groups.filter(g=>!g.stairs).every(g=>g.room!==layout.entryRoom&&g.count>=2));
 }
});
test('furniture stays inside its room and never overlaps other furniture',()=>{
 for(const floor of [1,9,23,57,100]){const l=generateLayout(floor,5),boxes=[];
  for(const p of l.props)for(const part of partsOf(p)){assert.ok(Math.abs(part.x)+part.w/2<=24&&Math.abs(part.z)+part.d/2<=20);for(const b of boxes)if(b.id!==p.id)assert.ok(Math.abs(part.x-b.x)>=(part.w+b.w)/2-.01||Math.abs(part.z-b.z)>=(part.d+b.d)/2-.01,`${p.kind} overlaps ${b.kind}`);boxes.push({...part,id:p.id,kind:p.kind});}
  assert.ok(l.props.length>80,`floor ${floor} is furnished`);}
});
test('new seeds vary the plan, squads and loot; a resume seed reproduces them',()=>{
 const layouts=Array.from({length:24},(_,i)=>generateLayout(15,i+1));
 assert.ok(new Set(layouts.map(l=>l.groups.reduce((n,g)=>n+g.count,0))).size>3);
 assert.ok(new Set(layouts.map(l=>l.cells)).size>20);
 assert.ok(new Set(layouts.map(l=>l.props.map(p=>p.kind+p.x+p.z).join())).size>20);
 assert.deepEqual(generateLayout(15,42),generateLayout(15,42));
});
test('stair towers have continuous walking surfaces in both the climbing and the arrival role',()=>{
 for(const floor of [2,40,99]){const l=generateLayout(floor,3),towers=layoutTowers(l);
  for(const t of towers){const nodes=towerNodes(t.slot,t.offset);let current=nodes[1].y;
   for(let i=1;i<6;i++){const a=nodes[i],b=nodes[i+1];for(let j=0;j<=100;j++){const k=j/100,h=supportHeight(a.x+(b.x-a.x)*k,a.z+(b.z-a.z)*k,current,towers);assert.notEqual(h,null);assert.ok(Math.abs(h-current)<.07,`${t.role} ${i} ${h} ${current}`);current=h;}}
   assert.equal(current,t.offset+STOREY);
   // The doorway joins the floor plate at the right level only.
   const door=t.role==='departure'?toWorld(t.slot,-2,.6):toWorld(t.slot,2,.6);assert.equal(supportHeight(door.x,door.z,0,towers),0);}}
});
test('destroyed wall voxels create a real body-sized opening; adjacent wall remains solid',()=>{
 const cells=makePanel({x:0,z:0});const blocked=x=>cells.some(c=>intersectsBody(c,x,0,0));
 assert.equal(blocked(0),true);
 for(const c of cells)if(Math.abs(c.x)<1.1&&c.y<2.5)damageCell(c,100);
 assert.equal(blocked(0),false);assert.equal(blocked(2),true);
 const cell=cells.find(c=>c.hp>0);assert.equal(damageCell(cell,22),false);assert.equal(cell.hp,66);
 const strong=makePanel({x:0,z:0,hp:Infinity});assert.equal(damageCell(strong[0],1e6),false);
 const holes=makePanel({x:0,z:0,width:8,openings:[{at:-2,width:2.42,bottom:-1,top:3.31},{at:2,width:2.42,bottom:-1,top:3.31}]});assert.ok(!holes.some(c=>intersectsBody(c,-2,0,0)));assert.ok(!holes.some(c=>intersectsBody(c,2,0,0)));assert.ok(holes.some(c=>intersectsBody(c,0,0,0)));
});
test('doors can open or be breached; glass breaks faster than concrete',()=>{
 const door=makePanel({x:0,z:0,width:2.4,height:3.3,kind:'door'});
 assert.ok(door.some(c=>intersectsBody(c,0,0,0)));assert.ok(!door.some(c=>intersectsBody(c,0,0,0,.32,1.8,3.5)));
 for(const c of door)damageCell(c,40);assert.ok(!door.some(c=>intersectsBody(c,0,0,0)));
 const glass=makePanel({x:0,z:0,kind:'glass'})[0];assert.equal(damageCell(glass,22),true);
});
test('legacy saves migrate without losing collected supplies or defeated bears',()=>{
 const save={version:2,floor:80,seed:981,health:66,inventory:{potions:4,grenades:8},entryInventory:{potions:5,grenades:7},collected:['loot-1'],defeated:['2:1']};const migrated=cleanRun(save);
 assert.equal(migrated.version,3);assert.equal(migrated.inventory.potions,4);assert.equal(migrated.inventory.grenades,8);assert.equal(migrated.inventory.ammo,72);assert.deepEqual(migrated.defeated,['2:1']);assert.equal(migrated.entryLoadout.inventory.potions,5);assert.deepEqual(migrated.weapons,['rifle']);assert.equal(cleanRun({...save,floor:101}),null);
});
