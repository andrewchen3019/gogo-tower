import * as THREE from 'three';
import {Batch} from './city.js';
import {SPECIES,FUR,CLOTHES} from './city-plan.js';
import {seededRandom} from './layout.js';
// Pedestrians of Gogo City: plush animals in everyday clothes who stroll the sidewalks, cross at
// corners, chat, put their hands up when a gun is pointed at them, scatter from gunfire,
// explosions and speeding cars, and cower in shops.
const sphere=new THREE.SphereGeometry(1,12,8).toNonIndexed(),cone=new THREE.ConeGeometry(1,1,8).toNonIndexed();
const W=[1,1,1],BLACK=[.05,.05,.05],CREAM=[1,.95,.85],PINK=[.95,.65,.65];
const furGeo=new Map(),parts={};
function speciesGeometry(sp){if(furGeo.has(sp))return furGeo.get(sp);const B=new Batch(),S=(x,y,z,a,b,c,col=W)=>B.mesh('f',sphere,x,y,z,a,b,c,col);
 S(0,1.28,0,.26,.25,.24);S(0,1.21,.19,.13,.1,.1,sp==='panda'?W:CREAM);S(0,1.26,.29,.045,.035,.03,BLACK);for(const x of [-.095,.095]){S(x,1.33,.2,.034,.04,.025,BLACK);if(sp==='panda')S(x,1.32,.18,.07,.08,.05,BLACK);}
 if(sp==='bunny')for(const x of [-.09,.09]){S(x,1.66,-.02,.06,.24,.04);S(x,1.66,.012,.035,.18,.02,PINK);}
 if(sp==='cat'||sp==='fox')for(const x of [-.13,.13])B.mesh('f',cone,x,1.53,0,.09,.2,.06,sp==='fox'?[.95,.6,.35]:W);
 if(sp==='dog')for(const x of [-.25,.25])S(x,1.22,-.02,.07,.17,.06,[.75,.65,.55]);
 if(sp==='mouse'||sp==='panda')for(const x of [-.2,.2])S(x,1.48,-.02,.12,.12,.04,sp==='panda'?BLACK:PINK);
 S(0,.58,-.2,sp==='bunny'?.09:.05,sp==='bunny'?.09:.05,sp==='fox'?.22:sp==='bunny'?.09:.18,sp==='fox'?CREAM:W);
 const g=B.b('f').geometry();furGeo.set(sp,g);return g;}
function shared(){if(parts.torso)return parts;const B=new Batch();B.mesh('t',sphere,0,.82,0,.27,.33,.2);B.box('t',0,.56,0,.4,.12,.26);parts.torso=B.b('t').geometry();
 const A=new Batch();A.mesh('a',sphere,0,-.18,0,.07,.2,.07);A.mesh('a',sphere,0,-.38,.02,.075,.075,.075,CREAM);parts.arm=A.b('a').geometry();
 const L=new Batch();L.mesh('l',sphere,0,-.18,0,.085,.2,.085);L.mesh('l',sphere,0,-.36,.05,.09,.06,.12,[.3,.25,.2]);parts.leg=L.b('l').geometry();return parts;}
const matCache=new Map();const mat=(c,v=true)=>{const k=c+':'+v;if(!matCache.has(k)){const m=new THREE.MeshStandardMaterial({color:c,vertexColors:v,roughness:.95});m.userData.surface='fabric';matCache.set(k,m);}return matCache.get(k);};
const hitGeo=new THREE.BoxGeometry(.6,1.6,.5),hitMat=new THREE.MeshBasicMaterial({visible:false});
const NAMES=['Pip','Mochi','Biscuit','Clover','Juniper','Pickles','Waffles','Nutmeg','Poppy','Bramble','Tofu','Maple','Pebble','Sprout','Dumpling','Hazel'];
export const LINES={
 panic:['Aaah! He has a gun!','Run! Everybody run!','Call the bear patrol!','Not my stuffing!','Help! Somebody help!','Get down!','My car!','I just washed this fur!'],
 hands:['Please don\'t shoot!','Take whatever you want!','I\'m just a plush!','Easy, easy!'],
 hello:['Nice day in Gogo City.','Is that a lion?','Have you tried the honey buns?','Watch out for the bear patrols.','Lovely mane.','I hear Gogo keeps a treasure up there.'],
 car:['Watch where you\'re driving!','Hey, that\'s my car!','Road hog!'],
 approach:['Oh, hello there.','Morning!','Oh! You startled me.','Hi! Nice mane.','Is that a real lion?','Good day to you.','Hey there, big cat.'],
 close:['Personal space, please.','Um, you are standing very close.','Can I help you with something?','Excuse me, I am walking here.'],
 sprint:['Whoa! Slow down!','Hey, no running on the sidewalk!','Where is the fire?'],
 scared:['Please, I do not want any trouble!','Leave me alone!','Do not hurt me, please!','Somebody call the bears!'],
 bumped:['Hey, watch it!','Excuse you!','Careful!','Oof! Watch where you are going.','Do you mind?','Ow, my paw!'],
 knocked:['Hey! Watch where you are going!','Ow! What is wrong with you?','Are you kidding me?','My back! You big furball!','Watch it, lion!','Ugh. Rude!'],
 witness:['Hey! Did you see that?','Oh my goodness!','How rude!','Are you okay?']
};
// Speaking voices by species: smaller animals speak higher with shorter vocal tracts.
const VOICE_BASE={bunny:[235,1.16],mouse:[262,1.18],cat:[205,1.1],fox:[178,1.08],dog:[142,1.02],panda:[126,.98]};
export function makeCivilian(species,fur,shirt,pants){const s=shared(),g=new THREE.Group();g.rotation.order='YXZ';
 const head=new THREE.Mesh(speciesGeometry(species),mat(fur));const torso=new THREE.Mesh(s.torso,mat(shirt,false));const arms=[-.31,.31].map(x=>{const p=new THREE.Group();p.position.set(x,1.02,0);const m=new THREE.Mesh(s.arm,mat(fur));p.add(m);g.add(p);return p;});const legs=[-.12,.12].map(x=>{const p=new THREE.Group();p.position.set(x,.46,0);const m=new THREE.Mesh(s.leg,mat(pants,false));p.add(m);g.add(p);return p;});
 g.add(head,torso);g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});const hit=new THREE.Mesh(hitGeo,hitMat);hit.position.y=.8;g.add(hit);g.userData={arms,legs,hit,character:true};return g;}
export class CityLife{
 constructor(scene,plan,say){this.scene=scene;this.plan=plan;this.say=say;this.walk=plan.walk.nodes;this.adj=new Map(this.walk.map(n=>[n.id,[]]));for(const [a,b]of plan.walk.links){this.adj.get(a).push(b);this.adj.get(b).push(a);}
  this.npcs=[];this.rand=seededRandom(4242);this.talk=0;this.max=46;this.time=0;}
 hitboxes(){return this.npcs.filter(n=>n.alive&&n.model.visible).map(n=>n.model.userData.hit);}
 spawn(at,{x,z,still=false,name,species,voice:fixedVoice}={}){const r=this.rand,sp=species||SPECIES[Math.floor(r()*SPECIES.length)],model=makeCivilian(sp,FUR[Math.floor(r()*FUR.length)],CLOTHES[Math.floor(r()*CLOTHES.length)],CLOTHES[Math.floor(r()*CLOTHES.length)]);this.scene.add(model);const s=.9+r()*.22;model.scale.setScalar(s);
  const node=at??(still?null:this.nearestWalk(x,z)),p=at!=null?this.walk[at]:{x,z},j=at!=null?1.2:0;const [vf,vs]=VOICE_BASE[sp]||[190,1.1],voice={f0:Math.round(vf*(.85+r()*.35)),scale:+(vs*(.97+r()*.06)).toFixed(3),breath:+(.12+r()*.2).toFixed(2),rough:+(r()*.25).toFixed(2),rate:+(.95+r()*.15).toFixed(2),tilt:+(.3+r()*.2).toFixed(2)};if(fixedVoice)Object.assign(voice,fixedVoice);const npc={model,voice,talkUntil:0,greeted:false,closeT:0,stumble:0,species:sp,name:name||NAMES[Math.floor(r()*NAMES.length)],x:p.x+(r()-.5)*j,z:p.z+(r()-.5)*j,node,target:node,speed:1.05+r()*.5,state:still?'idle':'walk',timer:r()*4,phase:r()*6,alive:true,still,hp:30,panic:0,threat:null,pitch:1.25+r()*.35,heading:0,dead:0};
  model.userData.hit.userData.civilian=npc;if(node!==null)npc.target=this.next(node,null);this.npcs.push(npc);return npc;}
 nearestWalk(x,z){let best=0,d=Infinity;for(const w of this.walk){const dd=(w.x-x)**2+(w.z-z)**2;if(dd<d){d=dd;best=w.id;}}return best;}
 next(at,prev){const opts=this.adj.get(at)||[];const f=opts.filter(n=>n!==prev);const list=f.length?f:opts;return list.length?list[Math.floor(this.rand()*list.length)]:at;}
 // A loud noise or danger: everyone within the radius panics and runs away from it.
 threat(point,radius,{scream=true}={}){for(const n of this.npcs){if(!n.alive)continue;const d=Math.hypot(n.x-point.x,n.z-point.z);if(d>radius)continue;const was=n.panic>0;n.panic=Math.max(n.panic,6+this.rand()*5);n.threat={x:point.x,z:point.z};n.state=n.still?'cower':'flee';if(!was&&scream&&d<26)this.shout(n,'panic');}}
 // Each pedestrian has their own speaking cooldown; a short global gap keeps lines from overlapping.
 shout(n,kind,force=false){if(!n.alive||this.time<n.talkUntil||(!force&&this.time<this.talk))return false;this.talk=this.time+.7;n.talkUntil=this.time+3;const list=LINES[kind];this.say?.(n,list[Math.floor(this.rand()*list.length)]);return true;}
 // Contact with a body moving at speed (the player, a bear): a light shove, or knocked flat.
 bump(px,pz,vx,vz,speed,who='player'){const out={contact:false,knocked:null,shoved:false};for(const n of this.npcs){if(!n.alive||n.state==='down'||n.state==='getup')continue;const dx=n.x-px,dz=n.z-pz,d=Math.hypot(dx,dz);if(d>.62)continue;out.contact=true;
   let ux=dx/(d||1),uz=dz/(d||1);if(d<.05){const l=Math.hypot(vx,vz)||1;ux=vx/l;uz=vz/l;}
   if((who==='player'&&speed>5.8)||(who==='bear'&&speed>3)||(who==='player'&&n.stumble>0&&speed>3.8)){this.knock(n,ux,uz,who);out.knocked=n;continue;}
   const push=.64-d;this.move(n,ux*push,uz*push,this.lastCtx||{});n.stumble=.5;n.stumbleDir=[ux,uz];out.shoved=true;if(who==='player'&&n.panic<=0)this.shout(n,'bumped',true);}
  return out;}
 knock(n,ux,uz,who){n.state='down';n.downT=0;n.downFor=1.6+this.rand()*1.4;n.model.rotation.y=Math.atan2(-ux,-uz);n.knockedBy=who;n.stumble=0;this.move(n,ux*.45,uz*.45,this.lastCtx||{});this.onKnocked?.(n,who);
  for(const o of this.npcs)if(o!==n&&o.alive&&o.panic<=0&&Math.hypot(o.x-n.x,o.z-n.z)<9&&this.rand()<.5){this.shout(o,'witness');break;}}
 hurt(n,amount,from){if(!n.alive)return false;n.hp-=amount;if(n.hp<=0){n.alive=false;n.state='dead';n.dead=0;n.model.rotation.y=Math.atan2(n.x-(from?.x??n.x),n.z-(from?.z??n.z+1))+Math.PI;n.model.userData.hit.userData.civilian=null;return true;}this.threat(from||n,22);return false;}
 // ctx: {player:{x,z}, aim:{origin,dir}|null, cars:[{x,z,fx,fz,speed,car}], playerSpeed, wanted, driving, blocked(x,z)}
 update(dt,ctx){this.time+=dt;this.lastCtx=ctx;const p=ctx.player,r=this.rand;
  // Keep a crowd around the player: despawn the far ones, spawn new walkers out of sight.
  for(let i=this.npcs.length-1;i>=0;i--){const n=this.npcs[i];const d=Math.hypot(n.x-p.x,n.z-p.z);if((d>150&&!n.still)||(n.dead>25)){n.model.removeFromParent();this.npcs.splice(i,1);}}
  let walkers=this.npcs.filter(n=>!n.still).length;let tries=0;while(walkers<this.max&&tries<40){tries++;const node=Math.floor(r()*this.walk.length),w=this.walk[node],d=Math.hypot(w.x-p.x,w.z-p.z);if(d<(this.npcs.length<8?12:34)||d>125)continue;this.spawn(node);walkers++;}
  for(const n of this.npcs){const m=n.model;n.phase+=dt;
   if(!n.alive){n.dead+=dt;const k=Math.min(1,n.dead*2.2);m.rotation.x=-Math.PI/2*k;m.position.y=.12*k;continue;}
   const dp=Math.hypot(n.x-p.x,n.z-p.z);
   // Knocked down: fall flat on the back, lie there a moment, get up and complain.
   if(n.state==='down'||n.state==='getup'){n.downT+=dt;let k;if(n.state==='down'){const u=Math.min(1,n.downT/.32);k=u<1?u*u:1-.06*Math.sin(Math.min(1,(n.downT-.32)/.25)*Math.PI);if(n.downT>n.downFor){n.state='getup';n.downT=0;}}
    else{k=1-Math.min(1,n.downT/.75);k=k*k*(3-2*k);if(n.downT>.75){n.state='complain';n.timer=1.8;m.rotation.x=0;if(n.knockedBy==='player')this.shout(n,'knocked',true);}}
    m.rotation.x=-Math.PI/2*k;m.position.set(n.x,.14*k,n.z);m.userData.arms.forEach((a,i)=>{a.rotation.x=-2.2*k;a.rotation.z=(i?-1:1)*.6*k;});m.userData.legs.forEach((l,i)=>l.rotation.x=(i?.35:-.15)*k);m.visible=dp<140;continue;}
   if(n.state==='complain'){n.timer-=dt;m.rotation.x=0;m.userData.arms.forEach(a=>a.rotation.z=0);m.rotation.y=Math.atan2(p.x-n.x,p.z-n.z);const wave=Math.sin(n.phase*7);m.userData.arms[1].rotation.x=-1.4+wave*.5;m.userData.arms[0].rotation.x=-.2;m.userData.legs.forEach(l=>l.rotation.x=0);m.position.set(n.x,0,n.z);
    if(n.timer<=0){if(ctx.wanted>=1||n.knockedBy==='bear'){n.state='flee';n.panic=5;n.threat={x:p.x,z:p.z};}else n.state=n.still?'idle':'walk';}continue;}
   // Approaching people: they notice, greet, ask for space, and get nervous around a wanted lion.
   if(n.panic<=0&&(n.state==='walk'||n.state==='idle')&&!ctx.driving){
    if(dp<4.5&&!n.greeted){n.greeted=true;if(ctx.wanted>=2){n.state=n.still?'cower':'flee';n.panic=6;n.threat={x:p.x,z:p.z};this.shout(n,'scared',true);}else if(r()<.45){n.look=2;this.shout(n,'approach');}}
    else if(dp>9)n.greeted=false;
    if(dp<1.6){n.closeT+=dt;if(n.closeT>1.4){n.closeT=-4;this.shout(n,'close',true);const ax=n.x-p.x,az=n.z-p.z,l=Math.hypot(ax,az)||1;n.backoff=[ax/l,az/l,.7];}}else n.closeT=Math.max(0,n.closeT-dt);
    if(ctx.playerSpeed>6&&dp<2.6&&dp>.7)this.shout(n,'sprint');}
   if(n.backoff){const [bx,bz,t]=n.backoff;this.move(n,bx*1.4*dt,bz*1.4*dt,ctx);n.backoff[2]-=dt;if(n.backoff[2]<=0)n.backoff=null;}
   // Dodge speeding cars; get hit by them.
   // Dodge speeding cars after a moment's reaction; anyone still in the way is run down.
   let danger=false;for(const c of ctx.cars){if(c.speed<3.5)continue;const rx=n.x-c.x,rz=n.z-c.z,ahead=rx*c.fx+rz*c.fz,side=Math.abs(rx*c.fz-rz*c.fx),reach=2.4+c.speed*.45;if(ahead>-2&&ahead<reach&&side<2.4){danger=true;if(ahead<2.6&&side<1.25){this.onRunOver?.(n,c);break;}n.react??=.3+r()*.35;n.react-=dt;if(n.react>0)break;if(n.state!=='flee'){n.state='flee';n.panic=4;n.threat={x:c.x,z:c.z};this.shout(n,'car');}const s=(rx*c.fz-rz*c.fx)>=0?1:-1;this.move(n,c.fz*s*3.4*dt,-c.fx*s*3.4*dt,ctx);}}if(!danger)n.react=undefined;if(!n.alive)continue;
   let speed=0,arms=0;
   if(n.panic>0){n.panic-=dt;if(n.panic<=0){n.state=n.still?'idle':'walk';n.threat=null;}}
   const aimed=ctx.aim&&dp<18&&n.panic<=0&&(()=>{const ox=n.x-ctx.aim.origin.x,oz=n.z-ctx.aim.origin.z,l=Math.hypot(ox,oz)||1;return(ox*ctx.aim.dir.x+oz*ctx.aim.dir.z)/l>.985;})();
   if(aimed){if(n.state!=='hands')this.shout(n,'hands');n.state='hands';n.handsTimer=1.2;}
   if(n.state==='hands'){n.handsTimer-=dt;arms=-2.9;m.rotation.y=Math.atan2(p.x-n.x,p.z-n.z);if(n.handsTimer<=0)n.state=n.still?'idle':'walk';}
   else if(n.state==='cower'){arms=-2.4;m.scale.y=m.scale.x*.72;}
   else if(n.state==='flee'&&!n.still){const t=n.threat||p,ax=n.x-t.x,az=n.z-t.z,l=Math.hypot(ax,az)||1;
    // Run along the sidewalk graph, always choosing the node that leads away from danger.
    let goal=n.target!==null&&n.target!==undefined?this.walk[n.target]:null;if(!goal||Math.hypot(goal.x-n.x,goal.z-n.z)<1.2){let best=null,score=-Infinity;for(const id of this.adj.get(n.target??n.node)||[]){const w=this.walk[id],s=(w.x-t.x)*ax/l+(w.z-t.z)*az/l;if(s>score){score=s;best=id;}}if(best!==null){n.node=n.target;n.target=best;goal=this.walk[best];}}
    if(goal){const gx=goal.x-n.x,gz=goal.z-n.z,gl=Math.hypot(gx,gz)||1;speed=4.3;if(!this.move(n,gx/gl*speed*dt,gz/gl*speed*dt,ctx)){n.stuck=(n.stuck||0)+dt;if(n.stuck>1){n.target=n.node??n.target;n.stuck=0;}}m.rotation.y=Math.atan2(gx,gz);}arms=-2.6;}
   else if(n.state==='walk'){const goal=this.walk[n.target];if(goal){const gx=goal.x-n.x,gz=goal.z-n.z,gl=Math.hypot(gx,gz);if(gl<.8){const nx=this.next(n.target,n.node);n.node=n.target;n.target=nx;if(r()<.08){n.state='idle';n.timer=2+r()*4;}}else{speed=n.speed;if(dp<1.1){const s=(gx*(p.z-n.z)-gz*(p.x-n.x))>0?1:-1;this.move(n,-gz/gl*s*speed*dt,gx/gl*s*speed*dt,ctx);}else{const ok=this.move(n,gx/gl*speed*dt,gz/gl*speed*dt,ctx);n.stuck=ok?0:(n.stuck||0)+dt;if(n.stuck>1.2){const t=n.target;n.target=n.node??this.next(t,null);n.node=t;n.stuck=0;}}m.rotation.y=Math.atan2(gx,gz);}}
    if(n.look>0){n.look-=dt;const want=Math.atan2(p.x-n.x,p.z-n.z);let df=want-m.rotation.y;df=Math.atan2(Math.sin(df),Math.cos(df));m.rotation.y+=df*Math.min(1,Math.abs(df)<1.6?.6:.2);}}
   else if(n.state==='idle'){n.timer-=dt;if(n.timer<=0&&!n.still)n.state='walk';if((n.still||n.look>0)&&dp<7)m.rotation.y=Math.atan2(p.x-n.x,p.z-n.z);if(n.look>0)n.look-=dt;}
   if(n.state!=='cower')m.scale.y=m.scale.x;
   const swing=speed>0?Math.min(1,speed/2):0,t=n.phase*(speed>3?11:7);m.userData.legs.forEach((l,i)=>l.rotation.x=Math.sin(t+i*Math.PI)*.7*swing);m.userData.arms.forEach((a,i)=>a.rotation.x=arms||Math.sin(t+i*Math.PI+Math.PI)*.5*swing);
   if(n.stumble>0){n.stumble-=dt;m.rotation.x=-.32*Math.sin(Math.min(1,n.stumble/.5)*Math.PI);m.userData.arms.forEach((a,i)=>a.rotation.x=-1.1-(i?.3:0));}else m.rotation.x=0;
   m.position.set(n.x,speed>0?Math.abs(Math.sin(t))*.05:0,n.z);m.visible=dp<140;}
  // Pedestrians keep a little space between each other.
  for(let i=0;i<this.npcs.length;i++){const a=this.npcs[i];if(!a.alive||a.state==='down'||a.state==='getup')continue;for(let j=i+1;j<this.npcs.length;j++){const b=this.npcs[j];if(!b.alive||b.state==='down'||b.state==='getup')continue;const dx=b.x-a.x,dz=b.z-a.z;if(Math.abs(dx)>.6||Math.abs(dz)>.6)continue;const d=Math.hypot(dx,dz);if(d<.55&&d>.001){const push=(.55-d)*.5,ux=dx/d,uz=dz/d;if(!a.still)this.move(a,-ux*push,-uz*push,ctx);if(!b.still)this.move(b,ux*push,uz*push,ctx);}}}
 }
 move(n,dx,dz,ctx){const x=n.x+dx,z=n.z+dz;if(ctx.blocked&&ctx.blocked(x,z))return false;n.x=x;n.z=z;return true;}
 remove(n){n.model.removeFromParent();this.npcs.splice(this.npcs.indexOf(n),1);}
 dispose(){for(const n of this.npcs)n.model.removeFromParent();this.npcs=[];}
}
