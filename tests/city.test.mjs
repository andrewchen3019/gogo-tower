import test from 'node:test';
import assert from 'node:assert/strict';
import {generateCity,interiorProps,CITY,onRoad,insideBase,SHOPS} from '../dist/city-plan.js';
import {outdoorLayout,outdoorNavigation,BASE} from '../dist/base-plan.js';
import {partsOf} from '../dist/furnish.js';
const city=generateCity(7);
const overlap=(a,b,pad=0)=>Math.abs(a.x-b.x)<(a.w+b.w)/2+pad&&Math.abs(a.z-b.z)<(a.d+b.d)/2+pad;
test('Gogo City is a large, varied, deterministic street grid around the base',()=>{
 assert.deepEqual(generateCity(7),city);assert.ok(city.buildings.length>=200,'hundreds of buildings');
 const looks=new Set(city.buildings.map(b=>[b.style,b.floors,b.shop,b.features.setback,b.features.balconies,b.features.fireEscape,b.features.waterTower].join()));assert.ok(looks.size>=city.buildings.length*.9,'nearly every building looks different');
 assert.ok(new Set(city.buildings.map(b=>b.shop)).size>=15);assert.equal(city.buildings.filter(b=>b.shop==='police').length,1);assert.equal(new Set(city.buildings.map(b=>b.name)).size>city.buildings.length*.6,true);
 for(const b of city.buildings){assert.ok(!insideBase(b.x,b.z,2),b.id);for(const [dx,dz]of [[-1,-1],[1,-1],[-1,1],[1,1],[0,0]])assert.ok(!onRoad(b.x+dx*b.w/2,b.z+dz*b.d/2),`${b.id} sits on a road`);}
 for(let i=0;i<city.buildings.length;i++)for(let j=i+1;j<city.buildings.length;j++)assert.ok(!overlap(city.buildings[i],city.buildings[j]),`${city.buildings[i].id} overlaps ${city.buildings[j].id}`);
});
test('every building can be entered from the street and has a furnished ground floor with a clear way in',()=>{
 for(const b of city.buildings){assert.ok(b.nodes,`${b.id} has no door`);const L=interiorProps(b);assert.ok(L.props.length>=2,`${b.id} (${b.shop}) is nearly empty`);
  for(const p of L.props)for(const q of partsOf(p)){assert.ok(q.x-q.w/2>=L.inner.x0-1e-6&&q.x+q.w/2<=L.inner.x1+1e-6&&q.z-q.d/2>=L.inner.z0-1e-6&&q.z+q.d/2<=L.inner.z1+1e-6,`${b.id} ${p.kind} pokes through a wall`);assert.ok(Math.hypot(q.x-L.door.x,q.z-L.door.z)>1.4,`${b.id} ${p.kind} blocks the door`);}}
 for(const shop of Object.keys(SHOPS))if(shop!=='police')assert.ok(city.buildings.some(b=>b.shop===shop),shop);
});
test('streets have parked cars, kerbside furniture and sidewalks that connect for pedestrians',()=>{
 assert.ok(city.parked.length>=150);for(const c of city.parked){assert.ok(onRoad(c.x,c.z),'parked car off the road');for(const b of city.buildings)assert.ok(!overlap({x:c.x,z:c.z,w:2.2,d:2.2},b),'car inside a building');}
 assert.ok(city.curb.length>300);for(const c of city.curb)assert.ok(!onRoad(c.x,c.z,-.5),`${c.kind} in the road`);
 const {nodes,links}=city.walk,adj=new Map(nodes.map(n=>[n.id,[]]));for(const [a,b]of links){adj.get(a).push(b);adj.get(b).push(a);}const seen=new Set([0]),stack=[0];while(stack.length)for(const n of adj.get(stack.pop()))if(!seen.has(n)){seen.add(n);stack.push(n);}assert.equal(seen.size,nodes.length,'every sidewalk is reachable');
 for(const n of nodes){for(const b of city.buildings)assert.ok(!overlap({x:n.x,z:n.z,w:.6,d:.6},b),'sidewalk node inside a building');}
});
test('bear patrols can chase you from the base into every street and shop',()=>{
 const l=outdoorLayout(7),nav=outdoorNavigation(l),gate=nav.nearest({x:0,z:142});const cityRooms=l.rooms.filter(r=>r.city);assert.ok(cityRooms.length>1000);
 for(const b of city.buildings.filter((_,i)=>i%9===0)){const r=nav.route(gate,{x:b.x,z:b.z});assert.ok(r.length>2,b.id);assert.equal(r.at(-1).tag,'inside');}
 assert.ok(l.groups.filter(g=>g.city).length>=8);for(const g of l.groups.filter(g=>g.city))assert.ok(l.rooms[g.room].city);
 assert.ok(BASE.walk.x1>=CITY.x1&&BASE.walk.z1>=CITY.z1,'the city is walkable to its edges');
});
