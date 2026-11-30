import test from 'node:test';
import assert from 'node:assert/strict';
import {WEAPONS,WEAPON_ORDER,magazineFor,damageFalloff,reloadWeapon,pelletDirections,cleanWeapons} from '../dist/weapons.js';
import {cleanLoadout,cleanRun,buyWeapon,buyUpgrade,radarRadius} from '../dist/inventory.js';
import {occlusionFilter,syllables} from '../dist/field-audio.js';
import {LINES,CHATTER,RADIO_CHECKS,RADIO_CONTACT,CLIP_FOR,fill,LinePicker} from '../dist/dialogue.js';
test('weapons differ in role: pellets, spread, range, damage and fire rate',()=>{
 assert.deepEqual(WEAPON_ORDER,['rifle','smg','shotgun','sniper','flamethrower']);
 assert.ok(WEAPONS.shotgun.pellets>=8&&WEAPONS.shotgun.spread>WEAPONS.rifle.spread*5);
 assert.ok(WEAPONS.sniper.range>WEAPONS.rifle.range*3&&WEAPONS.sniper.damage>WEAPONS.rifle.damage*4&&WEAPONS.sniper.scopedSpread===0);
 assert.ok(WEAPONS.smg.interval<WEAPONS.rifle.interval&&WEAPONS.smg.damage<WEAPONS.rifle.damage);
 assert.ok(WEAPONS.flamethrower.flame&&WEAPONS.flamethrower.range<10);
 assert.ok(damageFalloff('shotgun',3)>damageFalloff('shotgun',20));assert.equal(damageFalloff('sniper',300),1);
 const pellets=pelletDirections('shotgun',[0,0,-1],Math.random);assert.equal(pellets.length,9);assert.ok(pellets.every(([a,b])=>Math.hypot(a,b)<=WEAPONS.shotgun.spread+1e-9));
 assert.ok(pelletDirections('sniper',[0,0,-1],Math.random,true).every(([a,b])=>a===0&&b===0));
});
test('reloading any weapon conserves reserve rounds; the flamethrower turns rounds into fuel',()=>{
 const bag={ammo:50};assert.equal(reloadWeapon(bag,'shotgun',1),6);assert.equal(bag.ammo,45);
 const fuel={ammo:10};assert.equal(reloadWeapon(fuel,'flamethrower',100),120);assert.equal(fuel.ammo,5);
 const empty={ammo:0};assert.equal(reloadWeapon(empty,'rifle',3),3);
 assert.equal(magazineFor('rifle',{magazine:2}),40);assert.ok(magazineFor('smg',{magazine:1})>magazineFor('smg'));
});
test('weapons are bought once, saved with their magazines and survive a resume',()=>{
 const wallet={coins:100,upgrades:cleanLoadout({}).upgrades},kit={weapons:['rifle'],mags:{}};
 assert.equal(buyWeapon(wallet,kit,'flamethrower'),false);assert.equal(wallet.coins,100);
 assert.equal(buyWeapon(wallet,kit,'smg'),true);assert.equal(wallet.coins,15);assert.equal(buyWeapon(wallet,kit,'smg'),false);assert.deepEqual(kit.weapons,['rifle','smg']);assert.equal(kit.mags.smg,36);
 const loadout=cleanLoadout({...kit,weapon:'smg',coins:15});assert.equal(loadout.weapon,'smg');
 const run={version:3,floor:7,seed:1,health:90,...loadout,entryLoadout:cleanLoadout({}),pickups:[{id:'weapon-6',type:'weapon',weapon:'shotgun',x:1,z:2,y:0,quantity:1}],collected:[],defeated:[]};
 assert.deepEqual(cleanRun(JSON.parse(JSON.stringify(run))),run);
 assert.deepEqual(cleanWeapons(['nuke','sniper']),['rifle','sniper']);
});
test('the bear map upgrade widens the radar up to the whole floor',()=>{
 const w={coins:1000,upgrades:cleanLoadout({}).upgrades};let last=radarRadius(w.upgrades);for(let i=0;i<3;i++){assert.ok(buyUpgrade(w,'radar'));const r=radarRadius(w.upgrades);assert.ok(r>last);last=r;}assert.equal(buyUpgrade(w,'radar'),false);assert.ok(last>=46);
});
test('walls muffle sound progressively and voices follow the caption text',()=>{
 const levels=[0,1,2,3].map(occlusionFilter);for(let i=1;i<4;i++){assert.ok(levels[i].cutoff<levels[i-1].cutoff);assert.ok(levels[i].gain<levels[i-1].gain);}
 assert.ok(syllables('Bravo to Delta, radio check. Over.').length>=8);assert.ok(syllables('Hey!').every(s=>s.stress));
});
test('bear dialogue is varied, radio templates fill in, and lines do not repeat back to back',()=>{
 const total=Object.values(LINES).reduce((n,l)=>n+l.length,0)+CHATTER.length*2+RADIO_CHECKS.length*2;assert.ok(total>100);
 for(const text of Object.keys(CLIP_FOR))assert.ok(Object.values(LINES).some(l=>l.includes(text))||CHATTER.flat().includes(text)||text.startsWith('Copy that'));
 assert.equal(fill(RADIO_CONTACT[0],{me:'Bravo',room:'kitchen'}),'Bravo to all units! Contact in the kitchen! Lion spotted, over!');
 const p=new LinePicker();let prev=null;for(let i=0;i<40;i++){const l=p.pick('search',LINES.search);assert.notEqual(l,prev);prev=l;}
});
import {PROPS,partsOf} from '../dist/furnish.js';
import {intersectsBody,makePanel,damageCell} from '../dist/voxels.js';
import {capacity} from '../dist/inventory.js';
test('a ducking lion fits under desks and tables and through low breaches; standing does not',()=>{
 for(const kind of ['workstation','table_round','table_long','workbench','cubicle']){const top=partsOf({kind,x:0,z:0,rot:0}).find(p=>p.y0>0);assert.ok(top,kind);const cell={x:top.x,y:(top.y0+top.h)/2,z:top.z,sx:top.w,sy:top.h-top.y0,sz:top.d,hp:Infinity};
  assert.equal(intersectsBody(cell,top.x,top.z,0,.32,.85),false,kind);assert.equal(intersectsBody(cell,top.x,top.z,0,.32,1.8),true,kind);}
 const wall=makePanel({x:0,z:0});for(const c of wall)if(Math.abs(c.x)<.7&&c.y<1.1)damageCell(c,999);
 assert.equal(wall.some(c=>intersectsBody(c,0,0,0,.3,.85)),false);assert.equal(wall.some(c=>intersectsBody(c,0,0,0,.3,1.8)),true);
});
test('the backpack starts with 16 slots and armor survives a save',()=>{
 assert.equal(capacity({}),16);const base={version:3,floor:3,seed:1,health:80,...cleanLoadout({}),entryLoadout:cleanLoadout({}),pickups:[{id:'drop-armor-1:0',type:'armor',x:0,z:0,y:0,quantity:25}],collected:[],defeated:[]};
 assert.equal(cleanRun({...base,armor:40}).armor,40);assert.equal(cleanRun({...base,armor:0}).armor,undefined);assert.equal(cleanRun({...base,armor:400}).armor,100);assert.equal(cleanRun(base).pickups[0].type,'armor');
});
import {elevatorFloors,maxElevatorDeposit,ELEVATOR_FARE} from '../dist/inventory.js';
import {generateLayout,createNavigation,supportHeight,layoutTowers,ELEVATOR,SLOTS} from '../dist/layout.js';
import {safeStairStep} from '../dist/movement.js';
test('the elevator charges 100 coins per floor and never goes past floor 100',()=>{
 assert.equal(ELEVATOR_FARE,100);assert.equal(elevatorFloors(500,3),5);assert.equal(elevatorFloors(550,3),5);assert.equal(elevatorFloors(99,3),0);assert.equal(elevatorFloors(10000,97),3);assert.equal(elevatorFloors(500,100),0);
 assert.equal(maxElevatorDeposit(730,10),700);assert.equal(maxElevatorDeposit(730,98),200);assert.equal(maxElevatorDeposit(50,10),0);
});
test('every floor has a reachable elevator in the same shaft, clear of the stair towers',()=>{
 for(let f=1;f<=100;f++){const l=generateLayout(f,f*13),door=l.facade.find(e=>e.type==='elevator');assert.ok(door);assert.equal(door.x,ELEVATOR.door.x);assert.equal(door.z,ELEVATOR.door.z);
  const towers=layoutTowers(l);assert.equal(supportHeight(ELEVATOR.x,ELEVATOR.z,0,towers),0);assert.ok(safeStairStep({x:ELEVATOR.door.x,z:-19.7,feet:0},{x:ELEVATOR.door.x,z:-20.6},towers));
  if(f%10===0){const nav=createNavigation(l);assert.ok(nav.route({x:l.entryPoint.x,y:0,z:l.entryPoint.z},{x:ELEVATOR.door.x,y:0,z:-19}).length,`floor ${f}`);}}
 for(const s of SLOTS){const xs=[s.x-4*Math.abs(s.tx)-14.8*Math.max(0,-s.nx),s.x+4*Math.abs(s.tx)+14.8*Math.max(0,s.nx)],zs=[s.z-4*Math.abs(s.tz)-14.8*Math.max(0,-s.nz),s.z+4*Math.abs(s.tz)+14.8*Math.max(0,s.nz)];assert.ok(xs[1]<=ELEVATOR.x0||xs[0]>=ELEVATOR.x1||zs[1]<=ELEVATOR.z0||zs[0]>=ELEVATOR.z1,'tower slot '+s.id+' overlaps the shaft');}
});
