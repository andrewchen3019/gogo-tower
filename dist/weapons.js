// Weapon definitions shared by the HUD, the shop, co-op and the tests.
// damage is per pellet; falloff gives [full-damage range, zero-falloff range, minimum multiplier].
export const WEAPONS={
 rifle:{key:'1',name:'Lionheart rifle',short:'AUTO RIFLE',auto:true,interval:.125,damage:22,head:34,pellets:1,spread:.006,range:80,falloff:[25,80,.6],mag:24,magStep:8,reload:1.4,breach:22,shake:.019,cost:0,detail:'Reliable automatic fire at any range.'},
 smg:{key:'2',name:'Pocket SMG',short:'SMG',auto:true,interval:.068,damage:12,head:19,pellets:1,spread:.032,range:55,falloff:[10,40,.45],mag:36,magStep:10,reload:1.2,breach:10,shake:.012,cost:85,detail:'Very fast fire, light damage, wide spread.'},
 shotgun:{key:'3',name:'Pump shotgun',short:'SHOTGUN',auto:false,interval:.82,damage:15,head:21,pellets:9,spread:.085,range:32,falloff:[5,24,.15],mag:6,magStep:2,reload:2.1,breach:30,shake:.075,cost:110,detail:'Nine-pellet blast: devastating up close, weak far away.'},
 sniper:{key:'4',name:'Longshot sniper',short:'SNIPER',auto:false,interval:1.15,damage:115,head:260,pellets:1,spread:.045,scopedSpread:0,range:320,falloff:[320,320,1],mag:5,magStep:1,reload:2.4,breach:70,shake:.06,pierce:2,scope:true,cost:160,detail:'Pin-point accurate when scoped (right mouse). Pierces cover and bears.'},
 flamethrower:{key:'5',name:'Flamethrower',short:'FLAMER',auto:true,interval:.05,damage:3.2,head:3.2,pellets:1,spread:.12,range:7.5,falloff:[7.5,7.5,1],mag:120,magStep:30,reload:2.2,breach:3,shake:.004,flame:true,fuelPerRound:4,cost:200,detail:'Short-range fire stream that ignites bears, furniture and doors.'}
};
export const WEAPON_ORDER=Object.keys(WEAPONS);
export function magazineFor(weapon,upgrades={}){const w=WEAPONS[weapon]||WEAPONS.rifle;return w.mag+w.magStep*(upgrades.magazine||0);}
export function damageFalloff(weapon,distance){const [full,end,min]=(WEAPONS[weapon]||WEAPONS.rifle).falloff;if(distance<=full)return 1;if(distance>=end)return min;return 1-(1-min)*(distance-full)/(end-full);}
// Rounds needed from the reserve to refill a magazine (the flamethrower converts rounds to fuel).
export function reloadWeapon(inventory,weapon,loaded,upgrades={}){const w=WEAPONS[weapon]||WEAPONS.rifle,ratio=w.fuelPerRound||1,space=Math.max(0,magazineFor(weapon,upgrades)-loaded),rounds=Math.min(Math.ceil(space/ratio),inventory.ammo||0);inventory.ammo-=rounds;return Math.min(magazineFor(weapon,upgrades),loaded+rounds*ratio);}
export function pelletDirections(weapon,forward,rand=Math.random,scoped=false){const w=WEAPONS[weapon]||WEAPONS.rifle,spread=scoped&&w.scope?w.scopedSpread:w.spread,out=[];for(let i=0;i<w.pellets;i++){const a=rand()*Math.PI*2,r=Math.sqrt(rand())*spread;out.push([Math.cos(a)*r,Math.sin(a)*r]);}return out;}
export function cleanWeapons(list){const owned=new Set(['rifle']);if(Array.isArray(list))for(const w of list)if(WEAPONS[w])owned.add(w);return WEAPON_ORDER.filter(w=>owned.has(w));}
