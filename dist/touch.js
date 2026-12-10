// Touch controls for phones and tablets: a floating move stick under the left thumb, drag
// anywhere on the right to look, and on-screen action buttons. While driving, the stick is the
// wheel and pedals, with handbrake, horn and exit buttons. Everything feeds the same inputs the
// keyboard uses (the keys set and the game's action functions), so game logic is unchanged.
export const isTouchDevice=()=>typeof window!=='undefined'&&(matchMedia?.('(pointer: coarse)').matches||'ontouchstart' in window)&&navigator.maxTouchPoints>0;
const ON_FOOT=[['fire','FIRE','big'],['jump','JUMP'],['crouch','DUCK'],['reload','RELOAD'],['use','USE'],['weapon','SWAP'],['scope','SCOPE'],['grenade','GRENADE'],['shield','SHIELD']];
const IN_CAR=[['gas','GAS','big'],['brake','BRAKE'],['horn','HORN'],['drift','DRIFT'],['use','EXIT']];
// Maps a stick deflection (x right, y down, -1..1) to keys. Forward/back walks (the outer ring
// sprints); sideways turns you (see stickTurn), so the stick alone can walk anywhere. In a car
// the stick's vertical axis is the pedals and its horizontal axis is the steering wheel.
export function stickKeys(x,y,driving=false){const out=new Set();
 if(driving){if(y<-.35)out.add('KeyW');else if(y>.45)out.add('KeyS');return out;}
 if(y<-.3)out.add('KeyW');if(y>.3)out.add('KeyS');if(Math.hypot(x,y)>.92&&y<-.6)out.add('ShiftLeft');return out;}
// Turn rate (rad/s, positive = left) for a sideways stick push: gentle near the middle, fast at the edge.
export function stickTurn(x){const a=Math.abs(x);if(a<.18)return 0;return -Math.sign(x)*Math.pow((a-.18)/.82,1.5)*2.6;}
// Steering wheel angle (-1..1, positive = left) for a sideways stick push while driving.
export function stickSteer(x){const a=Math.abs(x);if(a<.1)return 0;return -Math.sign(x)*Math.min(1,(a-.1)/.8);}
export function setupTouch(api){if(!isTouchDevice())return null;document.body.classList.add('touch');
 const root=document.createElement('div');root.id='touch';root.innerHTML=`<div class="t-look"></div><div class="t-stick hidden"><i></i></div><div class="t-buttons"></div><div class="t-car"></div><div class="t-hint t-hint-move">MOVE · TURN</div><div class="t-hint t-hint-look">DRAG HERE TO LOOK</div>`;document.body.appendChild(root);const hint=document.createElement('div');hint.id='rotate-hint';hint.innerHTML='<b>↻</b>Turn your phone sideways to play';document.body.appendChild(hint);
 const look=root.querySelector('.t-look'),stick=root.querySelector('.t-stick'),knob=stick.querySelector('i'),foot=root.querySelector('.t-buttons'),car=root.querySelector('.t-car');
 const make=(host,list)=>list.map(([id,label,size])=>{const b=document.createElement('button');b.className='t-btn '+(size||'');b.dataset.act=id;b.textContent=label;host.appendChild(b);return b;});
 const buttons=[...make(foot,ON_FOOT),...make(car,IN_CAR)],held=new Map(),stickKeysOn=new Set(),stickState={x:0,y:0,active:false},pedals={gas:false,brake:false,drift:false};let move=null,lookTouches=new Map(),looked=false;
 const setStick=(x,y)=>{stickState.x=x;stickState.y=y;stickState.active=!!move;const keys=stickKeys(x,y,api.driving);for(const k of stickKeysOn)if(!keys.has(k))api.keys.delete(k);for(const k of keys)api.keys.add(k);stickKeysOn.clear();for(const k of keys)stickKeysOn.add(k);};
 const releaseAll=()=>{move=null;setStick(0,0);pedals.gas=pedals.brake=pedals.drift=false;for(const [,b]of held)press(b,false);held.clear();lookTouches.clear();move=null;stick.classList.add('hidden');api.fire(false);};
 function press(b,on){const a=b.dataset.act;b.classList.toggle('down',on);
  if(a==='fire')api.fire(on);else if(a in pedals)pedals[a]=on;else if(a==='horn')api.horn(on);
  else if(on){({jump:api.jump,crouch:api.crouch,reload:api.reload,use:api.interact,weapon:api.cycleWeapon,scope:api.scope,grenade:api.grenade,shield:api.shield})[a]?.();navigator.vibrate?.(8);}}
 const R=40; // stick radius in px
 root.addEventListener('touchstart',e=>{if(api.state!=='playing')return;e.preventDefault();for(const t of e.changedTouches){const b=t.target.closest?.('.t-btn');
   if(b){held.set(t.identifier,b);press(b,true);if(b.dataset.act==='fire')lookTouches.set(t.identifier,{x:t.clientX,y:t.clientY,x0:t.clientX});continue;}
   if(t.clientX<innerWidth*.42&&!move){move={id:t.identifier,x:t.clientX,y:t.clientY};stick.style.left=t.clientX+'px';stick.style.top=t.clientY+'px';stick.classList.remove('hidden');knob.style.transform='';continue;}
   lookTouches.set(t.identifier,{x:t.clientX,y:t.clientY,x0:t.clientX});}},{passive:false});
 root.addEventListener('touchmove',e=>{if(api.state!=='playing')return;e.preventDefault();for(const t of e.changedTouches){
   if(move&&t.identifier===move.id){let dx=t.clientX-move.x,dy=t.clientY-move.y;const l=Math.hypot(dx,dy);if(l>R*1.6){move.x+=dx*(1-R*1.6/l);move.y+=dy*(1-R*1.6/l);stick.style.left=move.x+'px';stick.style.top=move.y+'px';dx=t.clientX-move.x;dy=t.clientY-move.y;}
    const l2=Math.hypot(dx,dy)||1,c=Math.min(1,R/l2);knob.style.transform=`translate(${dx*c}px,${dy*c}px)`;setStick(dx/l2*Math.min(1,l2/R),dy/l2*Math.min(1,l2/R));continue;}
   const L=lookTouches.get(t.identifier);if(L){api.look(t.clientX-L.x,t.clientY-L.y);L.x=t.clientX;L.y=t.clientY;if(!looked&&Math.abs(t.clientX-L.x0)>30){looked=true;root.querySelector('.t-hint-look').classList.add('hidden');}}}},{passive:false});
 const end=e=>{for(const t of e.changedTouches){if(move&&t.identifier===move.id){move=null;stick.classList.add('hidden');setStick(0,0);root.querySelector('.t-hint-move').classList.add('hidden');}lookTouches.delete(t.identifier);const b=held.get(t.identifier);if(b){held.delete(t.identifier);press(b,false);}}};
 root.addEventListener('touchend',end);root.addEventListener('touchcancel',end);
 // Model viewer: drag to turn the model.
 let gx=null;window.addEventListener('touchstart',e=>{if(api.state==='gallery')gx=e.touches[0].clientX;},{passive:true});window.addEventListener('touchmove',e=>{if(api.state==='gallery'&&gx!==null){api.gallery(e.touches[0].clientX-gx);gx=e.touches[0].clientX;}},{passive:true});
 // Keep the radar clear of every on-screen button: it lives top-left and shrinks if a short
 // screen would make it reach the controls (also when enlarged).
 const fitMap=()=>{const map=document.getElementById('map-wrap');if(!map)return;const css=document.documentElement.style,vis=buttons.filter(b=>b.offsetParent);
  const top=8,label=16,aspect=270/224,room=Math.min(...vis.map(b=>b.getBoundingClientRect().top),innerHeight)-top-label-12,left=Math.min(...vis.map(b=>b.getBoundingClientRect().left),innerWidth)-24;
  const small=Math.max(56,Math.min(84,room/aspect)),big=Math.max(120,Math.min(innerHeight-top-label-16,innerHeight*.95)/aspect);css.setProperty('--map-w',small+'px');css.setProperty('--map-xw',Math.min(big,left-8,innerWidth*.5)+'px');
  const r=map.getBoundingClientRect();return vis.some(b=>{const q=b.getBoundingClientRect();return!(q.left>=r.right||q.right<=r.left||q.top>=r.bottom||q.bottom<=r.top);});};
 let fitClock=0;addEventListener('resize',()=>fitClock=0);addEventListener('orientationchange',()=>fitClock=0);
 let lastState='',lastDriving=null;
 // Called every frame: show the controls only in play, swap foot/car sets, light up USE when something is in reach.
 return{update(){const st=api.state,playing=st==='playing';if(st!==lastState){root.classList.toggle('active',playing);hint.classList.toggle('active',playing);if(!playing)releaseAll();lastState=st;}if(!playing)return;
   if(api.driving!==lastDriving){lastDriving=api.driving;foot.classList.toggle('hidden',lastDriving);car.classList.toggle('hidden',!lastDriving);root.querySelector('.t-hint-look').classList.toggle('hidden',lastDriving||looked);releaseAll();}
   if((fitClock-=1)<=0){fitClock=30;fitMap();}
   for(const b of buttons){const a=b.dataset.act;if(a==='use')b.classList.toggle('ready',/\[ E \]|STEAL|CARJACK|GET OUT|ELEVATOR|REVIVE|TALK|FUSES|CHAT/.test(api.prompt));if(a==='scope'){b.classList.toggle('hidden',!api.scopeable);b.classList.toggle('on',api.scoped);}if(a==='crouch')b.classList.toggle('on',api.crouched);}},
  release:releaseAll,fitMap,stick:stickState,pedals};
}
