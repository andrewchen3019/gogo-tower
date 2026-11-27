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
 assert.equal(buyWeapon(wallet,kit,'sniper'),false);assert.equal(wallet.coins,100);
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
