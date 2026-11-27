import * as THREE from 'three';
// Persistent fire simulation. Explosions leave fires that burn indefinitely; furniture, doors,
// scenery, barrels, bears and the player can all catch fire from nearby flames.
function flameTexture(){const c=document.createElement('canvas');c.width=64;c.height=128;const x=c.getContext('2d');const g=x.createRadialGradient(32,92,2,32,80,58);g.addColorStop(0,'rgba(255,255,235,1)');g.addColorStop(.18,'rgba(255,224,120,.95)');g.addColorStop(.45,'rgba(255,130,40,.7)');g.addColorStop(.75,'rgba(190,50,10,.25)');g.addColorStop(1,'rgba(120,20,0,0)');x.fillStyle=g;x.beginPath();x.moveTo(32,2);x.bezierCurveTo(58,50,62,92,32,126);x.bezierCurveTo(2,92,6,50,32,2);x.fill();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
export const FIRE_LIMIT=72;
export class FireSystem{
 constructor(scene,effects){this.scene=scene;this.effects=effects;this.fires=[];this.tex=flameTexture();this.mats=[0xffd27a,0xff9a3c,0xff6a24].map(color=>new THREE.SpriteMaterial({map:this.tex,color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));this.lights=[];for(let i=0;i<3;i++){const l=new THREE.PointLight(0xff8a3a,0,9,1.6);scene.add(l);this.lights.push(l);}this.time=0;this.spreadClock=0;}
 // Returns the fire (or the existing fire it merged into).
 ignite(pos,{size=1,fuel=Infinity,item=null,door=null,follow=null,visual=false}={}){
  const p=pos.clone?pos.clone():new THREE.Vector3(pos.x,pos.y,pos.z);
  if(!follow&&!item&&!door){const near=this.fires.find(f=>!f.follow&&!f.item&&!f.door&&f.pos.distanceTo(p)<Math.max(.8,size*.7));if(near){near.size=Math.min(2.2,Math.max(near.size,size)+.15);if(fuel>near.fuel)near.fuel=fuel;return near;}}
  if(this.fires.length>=FIRE_LIMIT){const i=this.fires.findIndex(f=>Number.isFinite(f.fuel)&&!f.item);this.remove(i>=0?i:0);}
  const group=new THREE.Group();group.position.copy(p);this.scene.add(group);const n=Math.min(7,3+Math.round(size*2.2)),sprites=[];
  for(let i=0;i<n;i++){const s=new THREE.Sprite(this.mats[i%3]);s.userData={ox:(Math.random()-.5)*size*.8,oz:(Math.random()-.5)*size*.8,phase:Math.random(),rate:.9+Math.random()*.8,scale:.55+Math.random()*.6};group.add(s);sprites.push(s);}
  const fire={pos:p,group,sprites,size,fuel,item,door,follow,visual,age:0,smoke:Math.random()*.3,ember:Math.random(),heatClock:0};
  if(!follow&&!item&&!door)this.effects.decal(new THREE.Vector3(p.x,(this.effects.groundHeight?.(p.x,p.z,p.y)??p.y)+.02,p.z),new THREE.Vector3(0,1,0),1.4*size+.6);
  this.fires.push(fire);return fire;
 }
 igniteItem(item,visual=false){if(!item||item.burning||item.destroyed||!item.flammable)return null;item.burning=true;item.heat=0;return this.ignite(new THREE.Vector3(item.x,Math.min(item.h,1.6)*.55,item.z),{size:Math.min(1.8,.55+item.radius*.7),fuel:item.fuel,item,visual});}
 igniteDoor(door,visual=false){if(!door||door.burning||!door.cells.some(c=>c.hp>0&&Number.isFinite(c.max)))return null;door.burning=true;return this.ignite(door.center.clone().setY(door.base+1.1),{size:1.1,fuel:22,door,visual});}
 remove(i){const f=this.fires[i];if(!f)return;this.scene.remove(f.group);if(f.item)f.item.burning=false;if(f.door)f.door.burning=false;this.fires.splice(i,1);}
 clear(){while(this.fires.length)this.remove(this.fires.length-1);for(const l of this.lights)l.intensity=0;}
 nearest(p){let best=null,d=Infinity;for(const f of this.fires){const dd=f.pos.distanceTo(p)/Math.max(.4,f.size);if(dd<d){d=dd;best=f;}}return best?{fire:best,distance:best.pos.distanceTo(p)}:null;}
 // ctx: {world, enemies, player:{pos,feet}, heatPlayer(dps,dt), heatEnemy(e,dps,dt), barrels, heatBarrel(b), onIgnite(fire)}
 update(dt,ctx){
  this.time+=dt;this.spreadClock-=dt;const spread=this.spreadClock<=0;if(spread)this.spreadClock=.5;
  for(let i=this.fires.length-1;i>=0;i--){
   const f=this.fires[i];f.age+=dt;if(Number.isFinite(f.fuel))f.fuel-=dt;
   if(f.follow){if(!f.follow.parent||f.follow.userData.extinguished){f.fuel=Math.min(f.fuel,.2);}else{f.follow.getWorldPosition(f.pos);f.pos.y+=.9;f.group.position.copy(f.pos);}}
   // Flicker: sprites rise, swell and fade on staggered cycles.
   const grow=Math.min(1,f.age*2.5)*(Number.isFinite(f.fuel)&&f.fuel<3?Math.max(.15,f.fuel/3):1);
   for(const s of f.sprites){const u=s.userData,t=(this.time*u.rate+u.phase)%1,size=f.size*u.scale*grow;s.position.set(u.ox*(1-t*.5),size*.45+t*size*.9,u.oz*(1-t*.5));s.scale.set(size*(1-t*.45)*(.85+.15*Math.sin(this.time*17+u.phase*9)),size*1.6*(1-t*.3),1);}
   f.smoke-=dt;if(f.smoke<=0){f.smoke=.22+Math.random()*.2;this.effects.smoke(f.pos.clone().add(new THREE.Vector3((Math.random()-.5)*f.size*.6,f.size*1.4,(Math.random()-.5)*f.size*.6)),.6+f.size*.9,2.6+Math.random()*1.5);}
   f.ember-=dt;if(f.ember<=0){f.ember=.12+Math.random()*.3;this.effects.particle(f.pos.clone().add(new THREE.Vector3((Math.random()-.5)*f.size,f.size*.6,(Math.random()-.5)*f.size)),new THREE.Vector3((Math.random()-.5)*1.4,1.5+Math.random()*2.5,(Math.random()-.5)*1.4),.01+Math.random()*.015,0xffb04a,.6+Math.random()*.8,true);}
   if(!f.visual&&ctx.world){
    if(f.item){const item=f.item;ctx.world.charItem?.(item,dt/Math.max(4,item.fuel));if(f.fuel<=0&&!item.destroyed){ctx.world.destroyItem(item,'fire');f.item=null;f.fuel=14+Math.random()*10;f.size*=.6;f.pos.y=.15;f.group.position.copy(f.pos);}else if(item.destroyed){f.item=null;f.fuel=Math.min(f.fuel,10);f.pos.y=.15;f.group.position.copy(f.pos);}}
    if(f.door&&spread){const live=f.door.cells.filter(c=>c.hp>0);for(let k=0;k<3&&live.length;k++){const c=live[Math.floor(Math.random()*live.length)];const leaf=f.door.leaves.find(l=>l.cells.includes(c));if(leaf)leaf.damage(leaf.cells.indexOf(c),7);}if(!f.door.cells.some(c=>c.hp>0)){f.door.burning=false;f.door=null;f.fuel=Math.min(f.fuel,8);f.pos.y=.2;f.group.position.copy(f.pos);}}
    if(spread)this.spread(f,ctx);
    this.heat(f,dt,ctx);
   }
   if(Number.isFinite(f.fuel)&&f.fuel<=0)this.remove(i);
  }
  // Light pool follows the fires nearest the listener.
  const p=ctx.player?.pos;if(p){const list=[...this.fires].sort((a,b)=>a.pos.distanceToSquared(p)-b.pos.distanceToSquared(p));this.lights.forEach((l,i)=>{const f=list[i];if(!f){l.intensity=0;return;}l.position.copy(f.pos).setY(f.pos.y+f.size*.8);l.intensity=(5+f.size*7)*(.75+.25*Math.sin(this.time*23+i*2)+.1*Math.sin(this.time*61+i));l.distance=6+f.size*5;});}
 }
 spread(f,ctx){
  const reach=.5+f.size*.75,world=ctx.world;
  for(const item of world.items){if(item.burning||item.destroyed||!item.flammable||item===f.item)continue;const d=Math.hypot(item.x-f.pos.x,item.z-f.pos.z)-item.radius;if(d<reach&&!ctx.wallBetween?.(f.pos,item)){item.heat=(item.heat||0)+.1*f.size/Math.max(.4,d+.4);if(item.heat>=1){const fire=this.igniteItem(item);if(fire)ctx.onIgnite?.(fire);}}}
  for(const door of world.doors){if(door.burning)continue;const d=Math.hypot(door.center.x-f.pos.x,door.center.z-f.pos.z);if(d<reach+1&&Math.abs(door.base-(f.pos.y-1))<2.5){door.heat=(door.heat||0)+.12*f.size;if(door.heat>=1){const fire=this.igniteDoor(door);if(fire)ctx.onIgnite?.(fire);}}}
  for(const b of ctx.barrels||[]){if(b.exploded)continue;const d=b.group.position.distanceTo(f.pos);if(d<reach+.6){b.heat=(b.heat||0)+.25;if(b.heat>=1)ctx.heatBarrel?.(b);}}
  // Scorch nearby wall sections.
  for(const s of world.surfaces){if(s.hinge||s.kind==='glass')continue;const b=s.bounds;if(f.pos.x+1.5<b.minX||f.pos.x-1.5>b.maxX||f.pos.z+1.5<b.minZ||f.pos.z-1.5>b.maxZ)continue;for(let i=0;i<s.cells.length;i++){const c=s.cells[i];if(c.hp>0&&!c.char&&Math.abs(c.x-f.pos.x)<1.2&&Math.abs(c.z-f.pos.z)<1.2&&c.y<f.pos.y+f.size*2.4&&Math.random()<.25)s.scorch(i,.75);}}
 }
 heat(f,dt,ctx){
  const r=.45+f.size*.55;
  for(const e of ctx.enemies||[]){if(!e.alive||e.model===f.follow)continue;const p=e.model.position;if(Math.hypot(p.x-f.pos.x,p.z-f.pos.z)<r+(e.boss?.5:.25)&&Math.abs(p.y-(f.pos.y-f.size*.4))<1.6)ctx.heatEnemy?.(e,16*f.size,dt);}
  const pl=ctx.player;if(pl&&!f.follow&&Math.hypot(pl.pos.x-f.pos.x,pl.pos.z-f.pos.z)<r+.25&&Math.abs(pl.feet-(f.pos.y-f.size*.4))<1.4)ctx.heatPlayer?.(14*Math.min(1.6,f.size),dt);
 }
}
