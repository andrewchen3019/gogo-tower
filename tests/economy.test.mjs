import test from 'node:test';
import assert from 'node:assert/strict';
import {capacity,usedSlots,collectItem,usePotion,consumeGrenade,magazineSize,reloadMagazine,buyUpgrade,buySupply,cleanLoadout,cleanRun} from '../dist/inventory.js';
const fresh=()=>cleanLoadout({});
test('shared slots count ammo stacks, partial pickups stay within capacity',()=>{
 const b={potions:4,grenades:4,ammo:25};assert.equal(usedSlots(b),10);assert.equal(collectItem(b,'potions'),0);assert.equal(collectItem(b,'ammo',50),23);assert.equal(b.ammo,48);assert.equal(collectItem(b,'ammo',1),0);
 assert.equal(collectItem(b,'ammo',-5),0);assert.equal(collectItem(b,'coins',10),0);assert.equal(usedSlots(b),10);
});
test('reload conserves rounds and never manufactures ammo',()=>{
 const kit=fresh();let loaded=8;const total=loaded+kit.inventory.ammo;loaded=reloadMagazine(kit.inventory,loaded,kit.upgrades);assert.equal(loaded,24);assert.equal(loaded+kit.inventory.ammo,total);
 kit.inventory.ammo=3;assert.equal(reloadMagazine(kit.inventory,0,kit.upgrades),3);assert.equal(kit.inventory.ammo,0);assert.equal(reloadMagazine(kit.inventory,3,kit.upgrades),3);
});
test('upgrades charge exactly once and enforce affordability and maximum level',()=>{
 const w={coins:49,upgrades:fresh().upgrades};assert.equal(buyUpgrade(w,'pack'),false);assert.equal(w.coins,49);w.coins=1000;for(let i=0;i<4;i++)assert.ok(buyUpgrade(w,'pack'));assert.equal(w.coins,390);assert.equal(capacity(w.upgrades),34);assert.equal(buyUpgrade(w,'pack'),false);assert.equal(buyUpgrade(w,'unknown'),false);assert.equal(w.coins,390);
 assert.ok(buyUpgrade(w,'magazine'));assert.equal(magazineSize(w.upgrades),32);
});
test('supply purchases are atomic when the backpack is full',()=>{
 const w={coins:100,upgrades:fresh().upgrades},b={potions:5,grenades:5,ammo:0};assert.equal(buySupply(w,b,'ammo'),false);assert.equal(w.coins,100);assert.equal(b.ammo,0);assert.ok(consumeGrenade(b));assert.ok(buySupply(w,b,'ammo'));assert.equal(b.ammo,24);assert.equal(w.coins,85);assert.equal(usedSlots(b),10);
 assert.deepEqual(usePotion(b,100),{used:false,health:100});assert.deepEqual(usePotion(b,40),{used:true,health:85});
});
test('resume and retry retain the right economy without duplicating partial corpse drops',()=>{
 const kit=fresh(),entry=structuredClone(kit);kit.coins=137;kit.inventory.ammo=11;kit.ammo=7;kit.upgrades.damage=1;
 const s={version:3,floor:17,seed:42,health:63,...kit,entryLoadout:entry,pickups:[{id:'drop-ammo-1',type:'ammo',quantity:7,x:18,y:2.7,z:-31}],collected:['coins-0'],defeated:['1']};
 const restored=cleanRun(JSON.parse(JSON.stringify(s)));assert.deepEqual(restored,s);assert.equal(restored.coins,137);assert.equal(restored.ammo,7);assert.equal(restored.inventory.ammo,11);assert.equal(restored.entryLoadout.coins,0);assert.equal(restored.entryLoadout.inventory.ammo,72);assert.equal(restored.pickups[0].quantity,7);
 assert.equal(cleanRun({...s,version:99}),null);
});
test('corrupt loadouts are bounded and migrated packs have enough slots',()=>{for(const input of [{inventory:{potions:999,grenades:999,ammo:Infinity},coins:-10},{inventory:{potions:12,grenades:12,ammo:72},upgrades:{pack:-2,magazine:99}}]){const k=cleanLoadout(input);assert.ok(usedSlots(k.inventory)<=capacity(k.upgrades));assert.ok(k.coins>=0);assert.ok(k.ammo<=magazineSize(k.upgrades));}});
