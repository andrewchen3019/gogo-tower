// One potion/grenade is one slot. Rounds stack in packs of 24 and feed every weapon.
import {WEAPONS,cleanWeapons,magazineFor} from './weapons.js';
export const AMMO_STACK=24;
export const UPGRADE_DEFS={grenade:{name:'Grenade payload',costs:[60,120,220],detail:'+25% blast damage and +0.65m radius per level'},pack:{name:'Expanded backpack',costs:[50,100,180,280],detail:'+6 shared slots per level'},damage:{name:'Weapon power',costs:[75,150,250],detail:'+20% damage for every weapon per level'},armor:{name:'Reinforced stuffing',costs:[90,170,280],detail:'12% less incoming damage per level'},magazine:{name:'Extended magazines',costs:[65,130,220],detail:'Larger magazines for every weapon (+8 rifle rounds per level)'},radar:{name:'Bear map range',costs:[60,130,230],detail:'Bear radar 12 m → 20 → 30 → whole floor'}};
export const RADAR_RANGES=[12,20,30,46];
export function radarRadius(upgrades={}){return RADAR_RANGES[Math.max(0,Math.min(3,upgrades.radar||0))];}
export function buyWeapon(wallet,kit,weapon){const def=WEAPONS[weapon];if(!def||kit.weapons.includes(weapon)||wallet.coins<def.cost)return false;wallet.coins-=def.cost;kit.weapons=cleanWeapons([...kit.weapons,weapon]);kit.mags[weapon]=magazineFor(weapon,wallet.upgrades);return true;}
const integer=(v,max=999999)=>Math.max(0,Math.min(max,Math.floor(Number(v)||0)));
export function cleanUpgrades(v={}){return Object.fromEntries(Object.entries(UPGRADE_DEFS).map(([k,d])=>[k,integer(v[k],d.costs.length)]));}
export const BASE_SLOTS=16;
export function capacity(upgrades={}){return BASE_SLOTS+6*(upgrades.pack||0);}
export function usedSlots(bag){return (bag.potions||0)+(bag.grenades||0)+Math.ceil((bag.ammo||0)/AMMO_STACK);}
export function cleanInventory(value={}){return{potions:integer(value.potions,34),grenades:integer(value.grenades,34),ammo:integer(value.ammo,816)};}
export function collectItem(inventory,type,quantity=1,upgrades={}){if(!['potions','grenades','ammo'].includes(type))return 0;const free=Math.max(0,capacity(upgrades)-usedSlots(inventory));let room=free;if(type==='ammo')room=free*AMMO_STACK+(inventory.ammo?Math.ceil(inventory.ammo/AMMO_STACK)*AMMO_STACK-inventory.ammo:0);const added=Math.min(integer(quantity),room);inventory[type]=(inventory[type]||0)+added;return added;}
export function usePotion(inventory,health){if(inventory.potions<1||health>=100||health<=0)return{used:false,health};inventory.potions--;return{used:true,health:Math.min(100,health+45)};}
export function consumeGrenade(inventory){if(inventory.grenades<=0)return false;inventory.grenades--;return true;}
export function magazineSize(upgrades={}){return 24+8*(upgrades.magazine||0);}
export function reloadMagazine(inventory,loaded,upgrades={}){const moved=Math.min(Math.max(0,magazineSize(upgrades)-loaded),inventory.ammo||0);inventory.ammo-=moved;return loaded+moved;}
export function buyUpgrade(wallet,type){const def=UPGRADE_DEFS[type],level=wallet.upgrades[type]||0,cost=def?.costs[level];if(cost===undefined||wallet.coins<cost)return false;wallet.coins-=cost;wallet.upgrades[type]=level+1;return true;}
export const SUPPLIES={ammo:{quantity:24,cost:15},potions:{quantity:1,cost:25},grenades:{quantity:1,cost:30}};
export function buySupply(wallet,bag,type){const s=SUPPLIES[type];if(!s||wallet.coins<s.cost)return false;const copy={...bag};if(collectItem(copy,type,s.quantity,wallet.upgrades)!==s.quantity)return false;Object.assign(bag,copy);wallet.coins-=s.cost;return true;}
export function cleanLoadout(v={}){const inventory=cleanInventory(v.inventory??{potions:2,grenades:3,ammo:72}),upgrades=cleanUpgrades(v.upgrades);while(usedSlots(inventory)>capacity(upgrades)&&upgrades.pack<4)upgrades.pack++;while(usedSlots(inventory)>capacity(upgrades)){if(inventory.ammo)inventory.ammo=Math.max(0,inventory.ammo-24);else if(inventory.grenades)inventory.grenades--;else inventory.potions--;}
 const weapons=cleanWeapons(v.weapons),mags={};for(const w of weapons)if(w!=='rifle')mags[w]=integer(v.mags?.[w]??magazineFor(w,upgrades),magazineFor(w,upgrades));
 return{inventory,upgrades,coins:integer(v.coins),ammo:integer(v.ammo??24,magazineSize(upgrades)),weapons,mags,weapon:weapons.includes(v.weapon)?v.weapon:'rifle'};}
export function cleanRun(value){if(!value||![2,3].includes(value.version)||!Number.isInteger(value.floor)||value.floor<0||value.floor>100||!Number.isInteger(value.seed))return null;const legacy=value.version===2,loadout=cleanLoadout({...value,inventory:legacy?{...value.inventory,ammo:72}:value.inventory}),entry=cleanLoadout(value.entryLoadout??{...loadout,inventory:legacy?{...value.entryInventory,ammo:72}:loadout.inventory});const drops=Array.isArray(value.pickups)?value.pickups.filter(p=>p&&typeof p.id==='string'&&['potions','grenades','ammo','coins','weapon','armor'].includes(p.type)&&[p.x,p.z,p.y??0].every(Number.isFinite)).slice(0,300).map(p=>({id:p.id,type:p.type,x:p.x,z:p.z,y:p.y||0,quantity:integer(p.quantity,999),...(p.type==='weapon'&&WEAPONS[p.weapon]?{weapon:p.weapon}:{})})):null;return{version:3,...(value.plan===2?{plan:2}:{}),...(Number(value.armor)>0?{armor:Math.min(100,Math.round(Number(value.armor)))}:{}),floor:value.floor,seed:value.seed>>>0,health:Math.max(0,Math.min(100,Number(value.health)||0)),...loadout,entryLoadout:entry,pickups:drops,collected:Array.isArray(value.collected)?value.collected.filter(v=>typeof v==='string').slice(0,300):[],defeated:Array.isArray(value.defeated)?value.defeated.filter(v=>typeof v==='string').slice(0,100):[]};}

// Express elevator: every floor climbed costs 100 coins, up to floor 100.
export const ELEVATOR_FARE=100;
export function elevatorFloors(deposit,floor){return Math.max(0,Math.min(100-floor,Math.floor((Number(deposit)||0)/ELEVATOR_FARE)));}
export function maxElevatorDeposit(coins,floor){return Math.max(0,Math.min(100-floor,Math.floor(coins/ELEVATOR_FARE)))*ELEVATOR_FARE;}
