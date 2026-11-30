import test from 'node:test';
import assert from 'node:assert/strict';
import {BASE,ROADS,BUILDINGS,GENERATORS,TOWER_BLOCK,WATCHTOWERS,outdoorLayout,outdoorNavigation,zoneAt,insideBuilding} from '../dist/base-plan.js';
const overlap=(a,b,pad=0)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+pad&&Math.abs(a.z-b.z)<(a.d+b.d)/2+pad;
const roadRects=ROADS.map(([[x0,z0],[x1,z1]])=>({x:(x0+x1)/2,z:(z0+z1)/2,w:Math.abs(x1-x0)+9,d:Math.abs(z1-z0)+9}));
test('the base has walled districts, enterable buildings off the roads, and a city start outside the gate',()=>{
 assert.ok(BASE.spawn.z>BASE.z1+50,'you start in the city');assert.equal(zoneAt(BASE.spawn.x,BASE.spawn.z),'Gogo City');
 assert.ok(new Set(BUILDINGS.map(b=>zoneAt(b.x,b.z))).size>=8);
 const tower={x:(TOWER_BLOCK.x0+TOWER_BLOCK.x1)/2,z:(TOWER_BLOCK.z0+TOWER_BLOCK.z1)/2,w:TOWER_BLOCK.x1-TOWER_BLOCK.x0,d:TOWER_BLOCK.z1-TOWER_BLOCK.z0};
 for(const b of BUILDINGS){assert.ok(b.x-b.w/2>BASE.x0&&b.x+b.w/2<BASE.x1&&b.z-b.d/2>BASE.z0&&b.z+b.d/2<BASE.z1,b.id);for(const r of roadRects)assert.ok(!overlap(b,r),`${b.id} sits on a road`);assert.ok(!overlap(b,tower,2),b.id);for(const o of BUILDINGS)if(o!==b)assert.ok(!overlap(b,o,2),`${b.id} overlaps ${o.id}`);assert.ok(b.doors.length>=1);}
 for(const g of GENERATORS){assert.equal(insideBuilding(g.x,g.z,2),null);for(const r of roadRects)assert.ok(!overlap({x:g.x,z:g.z,w:7,d:7},r),g.id);}
 assert.equal(new Set(GENERATORS.map(g=>zoneAt(g.x,g.z))).size,3);assert.ok(WATCHTOWERS.length>=4);
});
test('patrol waypoints connect the whole base, including every building interior',()=>{
 const l=outdoorLayout(7),nav=outdoorNavigation(l),gate=nav.nearest({x:0,z:142});
 for(const r of l.rooms)assert.ok(nav.route(gate,'r'+r.id).length,`node ${r.id} (${r.tag}) at ${r.x},${r.z}`);
 for(const b of BUILDINGS){const inside=l.rooms.filter(r=>r.tag==='inside'&&insideBuilding(r.x,r.z)===b);assert.ok(inside.length,b.id);}
 assert.deepEqual(outdoorLayout(7),outdoorLayout(7));
 const roaming=l.groups.filter(g=>!g.stationary),sentries=l.groups.find(g=>g.stationary);assert.ok(roaming.length>=9);assert.ok(sentries.posts.every(p=>p.y>5));
 assert.ok(l.loot.some(p=>p.type==='weapon')&&l.loot.some(p=>p.type==='armor')&&l.loot.filter(p=>p.type==='coins').length>=8);
});
test('the base is generous with coins, potions and armor, and the sniper is cheap',async()=>{
 const {WEAPONS}=await import('../dist/weapons.js');const l=outdoorLayout(3),sum=t=>l.loot.filter(p=>p.type===t).reduce((n,p)=>n+(p.quantity||1),0);
 assert.ok(sum('coins')>=600);assert.ok(sum('potions')>=20);assert.ok(sum('armor')>=100);assert.ok(WEAPONS.sniper.cost<=sum('coins')/5);
 assert.equal(new Set(l.loot.map(p=>p.id)).size,l.loot.length);
 for(const p of l.loot.filter(p=>!['approach-potion','approach-grenade'].includes(p.id)))assert.ok(p.x>BASE.x0&&p.x<BASE.x1&&p.z>BASE.z0&&p.z<BASE.z1,p.id);
});
