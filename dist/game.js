import * as THREE from 'three';
import {mat,plush,mesh,box,ell,cylinder,label,createLion,createMew,createCoopAvatar,createBear,createGogo,createTower,createWeapon,createPaws,createTreasure} from './models.js';
import {Effects} from './effects.js';
import {floorConfig,blastDamage,safeCheckpoint} from './rules.js';
import {MazeWorld} from './world.js';
import {ExteriorWorld,BASE,zoneAt} from './exterior.js';
import {beginJump,advanceVertical,reachesNextFloor} from './movement.js';
import {ROOM_NAMES} from './departments.js';
import {STOREY,gridIndex} from './layout.js';
import {cleanInventory,collectItem,usePotion,consumeGrenade,cleanRun,cleanLoadout,capacity,usedSlots,magazineSize,buyUpgrade,buySupply,buyWeapon,radarRadius,UPGRADE_DEFS,SUPPLIES,ELEVATOR_FARE,elevatorFloors,maxElevatorDeposit} from './inventory.js';
import {CoopClient} from './coop-client.js';
import {makeShield,toggleShield,tickShield,absorbShield,grenadeStats} from './combat.js';
import {WEAPONS,WEAPON_ORDER,magazineFor,damageFalloff,reloadWeapon,pelletDirections} from './weapons.js';
import {FireSystem} from './fire.js';
import {applyRealism,QUALITY} from './realism.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {LINES,CHATTER,RADIO_CHECKS,RADIO_CONTACT,RADIO_ACK,RADIO_MISSING,RADIO_LOST,RADIO_FIRE,CALLSIGNS,CLIP_FOR,fill as fillLine,LinePicker} from './dialogue.js';
const shield=makeShield();
let coopRestart=0,guestRestart=0;
let missionStarted=false,roomConnected=false,roomNoticeUntil=0;
let coop=null,partner=null,partnerModel=null,networkSolids=[],netEvents=[],eventId=0,lastEvent=0,peerId=null,networkReady=true,worldEpoch=0,guestEpoch=-1;
const $=id=>document.getElementById(id),show=(id,on=true)=>$(id).classList.toggle('hidden',!on),canvas=$('game');
let renderer;try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}catch(e){show('loading',false);show('fatal');throw e;}
renderer.setPixelRatio(Math.min(devicePixelRatio,isTouchDevice()?1.25:1.6));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;renderer.outputColorSpace=THREE.SRGBColorSpace;
const menuScene=new THREE.Scene(),gameScene=new THREE.Scene(),galleryScene=new THREE.Scene();
menuScene.background=new THREE.Color(0x101c1c);menuScene.fog=new THREE.FogExp2(0x14201f,.0045);gameScene.background=new THREE.Color(0x141c1c);gameScene.fog=new THREE.Fog(0x17282b,32,95);galleryScene.background=new THREE.Color(0x131e19);galleryScene.fog=new THREE.Fog(0x131e19,10,26);
const camera=new THREE.PerspectiveCamera(66,innerWidth/innerHeight,.06,150),menuCamera=new THREE.PerspectiveCamera(43,innerWidth/innerHeight,.1,650),galleryCamera=new THREE.PerspectiveCamera(38,innerWidth/innerHeight,.1,100);camera.rotation.order='YXZ';
let state='menu',floor=1,config=floorConfig(1),health=100,ammo=24,reloadTime=0,shotTime=0,yaw=0,pitch=0,shake=0,damageAlpha=0,hitTime=0,noticeTime=0,elapsed=0,kills=0,victory=false,transition=0,steps=0;
const keys=new Set();let firing=false,dragging=false,lastX=0,lastY=0,sensitivity=1;const pos=new THREE.Vector3(0,1.65,13),ray=new THREE.Raycaster(),v=new THREE.Vector3(),v2=new THREE.Vector3();
let level=new THREE.Group(),world=null,enemies=[],corpses=[],projectiles=[],pickups=[],barrels=[],groups=[],treasure=null,boss=null,checkpoint=1;
let replayFrames=[],replayEvents=[],replayClock=0,replayIds=0,lastHit=null,replay=null,replayAvatar=null,elevatorRide=null,elevatorDeposit=0,elevatorArrive=0,liftHum=0,crouch=false,crouchHeld=false,eyeHeight=1.65,armor=0,playerHeat=0,weapons=['rifle'],mags={},weaponId='rifle',lastWeapon='rifle',switchTime=0,scoped=false,trigger=false,playerBurn=0,talkQueue=[],radioClock=14,fireTalkClock=0,radioFireClock=0,partnerHeat=0,flameTick=0,treasureLabel=null;
const effects=new Effects(gameScene);
const fires=new FireSystem(gameScene,effects),lines=new LinePicker();
const audio={ctx:null,enabled:false,noise:null};
import {FieldAudio} from './field-audio.js';
import {CarAudio} from './car-audio.js';
import {setupTouch,isTouchDevice,stickTurn,stickSteer} from './touch.js';
import {HANDLER,START_CASH,LEADS,LEAD_ORDER,INTRO,TIPS,pickContacts,newStory,cleanStory,offer,choose,disguiseSight,decoyGroups,inGateZone,insideBaseWalls,entryReport,entryMessage,recap,revealsFloor} from './story.js';
import {estimateDuration} from './voice.js';
import {Car} from './vehicles.js';
const TOUCH=isTouchDevice();if(TOUCH)document.documentElement.classList.add('touch');
let carAudio=null,moveSpeed=0;const fieldAudio=new FieldAudio(audio,(text,dur)=>{$('radio-caption').textContent=text;radioTime=Math.max(2.4,dur||3.4);});
carAudio=new CarAudio(fieldAudio);
let radioTime=0,ambienceClock=0;
function initAudio(){if(!audio.ctx){audio.ctx=new (window.AudioContext||window.webkitAudioContext)();const c=audio.ctx,b=c.createBuffer(1,c.sampleRate*2,c.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;audio.noise=b;}if(audio.ctx.state==='suspended')audio.ctx.resume();}
function sound(type,distance=0){if(!audio.enabled)return;initAudio();const c=audio.ctx,now=c.currentTime,g=c.createGain();g.connect(c.destination);const volume=Math.max(.035,.3/(1+distance*.1));
 const shots={shot:[1800,.12,.4],'shot-rifle':[1800,.12,.4],'shot-smg':[2600,.075,.3],'shot-shotgun':[900,.32,.75],'shot-sniper':[650,.55,.95],'shot-flamethrower':[1400,.1,.1]};
 if(shots[type]||type==='blast'||type==='hit'||type==='step'){const [freq,duration,vol]=shots[type]||(type==='blast'?[450,1.4,2]:type==='step'?[180,.07,.16]:[1800,.12,.4]);const s=c.createBufferSource();s.buffer=audio.noise;const filter=c.createBiquadFilter();filter.type=type==='shot-flamethrower'?'bandpass':'lowpass';filter.frequency.value=freq;s.connect(filter);filter.connect(g);g.gain.setValueAtTime(volume*vol,now);g.gain.exponentialRampToValueAtTime(.001,now+duration);s.start(0,Math.random()*1.5);s.stop(now+duration);
  if(type==='blast'||type==='shot-shotgun'||type==='shot-sniper'){const o=c.createOscillator(),og=c.createGain();o.type='sine';o.frequency.setValueAtTime(type==='blast'?85:type==='shot-sniper'?120:95,now);o.frequency.exponentialRampToValueAtTime(22,now+.7);og.gain.setValueAtTime(volume*(type==='blast'?2:1.3),now);og.gain.exponentialRampToValueAtTime(.001,now+.6);o.connect(og);og.connect(c.destination);o.start();o.stop(now+.8);}
  if(type==='shot-sniper'){const s2=c.createBufferSource(),hp=c.createBiquadFilter(),g2=c.createGain();s2.buffer=audio.noise;hp.type='highpass';hp.frequency.value=3500;g2.gain.setValueAtTime(volume*.8,now);g2.gain.exponentialRampToValueAtTime(.001,now+.08);s2.connect(hp);hp.connect(g2);g2.connect(c.destination);s2.start();s2.stop(now+.1);}}
 else{const o=c.createOscillator();o.type='sine';o.frequency.setValueAtTime(type==='reload'?320:type==='switch'?520:650,now);o.frequency.exponentialRampToValueAtTime(type==='switch'?780:1000,now+.3);g.gain.setValueAtTime(volume*(type==='switch'?.12:.2),now);g.gain.exponentialRampToValueAtTime(.001,now+(type==='switch'?.15:.5));o.connect(g);o.start();o.stop(now+.5);}}
function hurtSound(){if(!audio.enabled)return;initAudio();const c=audio.ctx,now=c.currentTime,g=c.createGain();g.connect(c.destination);g.gain.setValueAtTime(.42,now);g.gain.exponentialRampToValueAtTime(.001,now+.38);const o=c.createOscillator();o.type='triangle';o.frequency.setValueAtTime(180,now);o.frequency.exponentialRampToValueAtTime(48,now+.3);o.connect(g);o.start();o.stop(now+.4);const n=c.createBufferSource();n.buffer=audio.noise;const filter=c.createBiquadFilter();filter.type='lowpass';filter.frequency.value=650;n.connect(filter);filter.connect(g);n.start();n.stop(now+.12);}
$('pause-sound').onclick=()=>{$('sound').click();$('pause-sound').textContent='SOUND '+(audio.enabled?'ON':'OFF');if(!audio.enabled)fieldAudio.silence();};
$('sound').onclick=()=>{audio.enabled=!audio.enabled;if(audio.enabled)initAudio();$('sound').querySelector('span').textContent=audio.enabled?'ON':'OFF';};
function lighting(scene,ambient=1){scene.add(new THREE.HemisphereLight(0xb8cdd3,0x363321,ambient));const key=new THREE.DirectionalLight(0xffdda6,2.3);key.position.set(8,12,12);scene.add(key);return key;}
lighting(menuScene,.9);const moonLight=new THREE.DirectionalLight(0xa5c3d1,2);moonLight.position.set(-40,100,-50);menuScene.add(moonLight);const tower=createTower();tower.position.set(16,0,0);menuScene.add(tower);
const ground=box(menuScene,mat(0x17211f,.87),[0,-.65,0],[400,1,350]);const moon=ell(menuScene,new THREE.MeshBasicMaterial({color:0xf4e8bb}),[64,104,-95],[5,5,5]);const stars=new THREE.BufferGeometry(),sp=[];for(let i=0;i<500;i++)sp.push((Math.random()-.5)*450,35+Math.random()*190,-120-Math.random()*180);stars.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));menuScene.add(new THREE.Points(stars,new THREE.PointsMaterial({color:0xb4c1b7,size:.22,transparent:true,opacity:.7})));
for(let i=0;i<30;i++){const x=(i%2?-1:1)*(30+Math.random()*110),z=-25-Math.random()*120,h=5+Math.random()*22;box(menuScene,mat(0x182424),[x,h/2,z],[8+Math.random()*10,h,8]);}
const beams=[];for(let x of [-3,35]){const b=mesh(menuScene,new THREE.ConeGeometry(10,65,24,1,true),new THREE.MeshBasicMaterial({color:0xd7dbb5,transparent:true,opacity:.045,depthWrite:false,side:THREE.DoubleSide}),[x,30,12]);b.rotation.z=x<0?-.6:.6;beams.push(b);const l=new THREE.SpotLight(0xffd698,160,100,.45,.8,1);l.position.set(x,7,10);l.target.position.set(16,48,0);menuScene.add(l,l.target);}
const menuLion=createLion();menuLion.scale.setScalar(5.7);menuLion.position.set(23,0,29);menuLion.rotation.y=.12;menuScene.add(menuLion);const heroLight=new THREE.PointLight(0xffc77e,80,45,1.4);heroLight.position.set(18,14,38);menuScene.add(heroLight);const enemyMenu=createBear();enemyMenu.scale.setScalar(3.2);enemyMenu.position.set(39,0,5);enemyMenu.rotation.y=-.4;menuScene.add(enemyMenu);
const menuTarget=new THREE.Vector3(0,33,0);menuCamera.position.set(102,49,138);menuCamera.lookAt(menuTarget);
lighting(galleryScene,1.6);const rim=new THREE.DirectionalLight(0xadc7e7,3);rim.position.set(-4,5,-3);galleryScene.add(rim);cylinder(galleryScene,mat(0x29332b,.65,.3),[0,-.18,0],1.6,1.7,.3);const stageRing=mesh(galleryScene,new THREE.TorusGeometry(1.62,.012,8,96),mat(0xc8a36a,.4,.6),[0,-.015,0]);stageRing.rotation.x=Math.PI/2;box(galleryScene,mat(0x17231c),[0,-.36,0],[100,.1,100]);
const catalog={mew:{make:createMew,name:'Mew Mew',tag:'YOUR CO-OP PARTNER',desc:'Golden plush, rounded white-lined ears, a peach nose, split white muzzle, shaggy white chest, and oversized paws. Mew Mew joins Lion to take back the treasure.',ref:'assets/mew.png'},lion:{make:createLion,name:'Lion',tag:'THE OPERATIVE',desc:'Cream plush, a golden shaggy mane, glassy eyes, stitched paws. Small enough to sneak in. Brave enough to finish the job.',ref:'assets/lion.png'},bear:{make:createBear,name:'Bear soldier',tag:'GOGO’S GUARD',desc:'Brown textured plush, a tilted black beret, utility vest, brass insignia, and a detailed rifle. The tower’s very unfriendly welcome committee.',ref:'assets/bears.png'},gogo:{make:createGogo,name:'Gogo',tag:'THE TOP DOG',desc:'Golden plush, long chocolate ears, a cream muzzle, and that unmistakable oversized nose. He guards the Treasure of Doom on floor 100.',ref:'assets/gogo.png'},tower:{make:createTower,name:'Gogo Tower',tag:'100 FLOORS OF TROUBLE',desc:'An imposing concrete tower with a stepped crown, three-column facade, illuminated windows, and twin searchlight posts. Every floor is part of the mission.',ref:''}};
let galleryModel=null,modelName='lion',galleryAngle=.3,galleryDistance=6,wire=false;
function selectModel(name){if(galleryModel)galleryScene.remove(galleryModel);modelName=name;const d=catalog[name];galleryModel=d.make();if(name==='tower')galleryModel.scale.setScalar(.039);galleryScene.add(galleryModel);galleryAngle=.2;galleryDistance=name==='tower'?7.8:6;wire=false;$('wireframe').textContent='WIREFRAME: OFF';$('model-name').textContent=d.name;$('model-desc').textContent=d.desc;$('model-number').textContent=d.tag;$('reference').src=d.ref;$('reference').style.display=d.ref?'':'none';document.querySelectorAll('[data-model]').forEach(b=>b.classList.toggle('active',b.dataset.model===name));}
function gallery(){state='gallery';show('menu',false);show('gallery');selectModel('lion');}
$('models').onclick=gallery;document.querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>selectModel(b.dataset.model));$('wireframe').onclick=()=>{wire=!wire;galleryModel.traverse(o=>{if(o.isMesh){if(!o.userData.privateMat){o.material=o.material.clone();o.userData.privateMat=true;}o.material.wireframe=wire;}});$('wireframe').textContent='WIREFRAME: '+(wire?'ON':'OFF');};
$('export-model').onclick=async()=>{const b=$('export-model');b.textContent='PREPARING MODEL…';b.disabled=true;try{const{GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js');const m=catalog[modelName].make();m.traverse(o=>{o.userData={};});const result=await new GLTFExporter().parseAsync(m,{binary:true});const url=URL.createObjectURL(new Blob([result],{type:'model/gltf-binary'})),a=document.createElement('a');a.href=url;a.download='gogo-tower-'+modelName+'.glb';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);b.textContent='MODEL DOWNLOADED';}catch(e){console.error(e);b.textContent='EXPORT FAILED · TRY AGAIN';}finally{b.disabled=false;setTimeout(()=>b.textContent='DOWNLOAD 3D MODEL',2500);}};
const weapon=new THREE.Group(),gunModels={},GUN_POSE={rifle:[.55,.22,-.23,-.45],smg:[.62,.22,-.22,-.43],shotgun:[.55,.22,-.24,-.45],sniper:[.5,.21,-.22,-.42],flamethrower:[.56,.24,-.24,-.44]};let gun=null,pawColor=0xe6d1a0;const playerPaws=createPaws();weapon.add(playerPaws);camera.add(weapon);gameScene.add(camera);const muzzleFlash=ell(weapon,new THREE.MeshBasicMaterial({color:0xffdb81}),[.22,-.2,-1.03],[.035,.035,.18]);muzzleFlash.visible=false;const weaponLight=new THREE.PointLight(0xffc377,0,7,1.5);camera.add(weaponLight);weaponLight.position.set(.25,-.2,-.8);
// Each weapon model reports its grip points; the smooth plush arms are rebuilt to hold it.
function equipModel(id){if(gun)gun.visible=false;gun=gunModels[id]??=(()=>{const g=createWeapon(id),[s,x,y,z]=GUN_POSE[id];g.scale.setScalar(s);g.position.set(x,y,z);weapon.add(g);return g;})();gun.visible=true;weapon.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true;}});const at=a=>new THREE.Vector3(...a).multiplyScalar(gun.scale.x).add(gun.position),u=gun.userData;playerPaws.userData.setGrip(at(u.fore).toArray(),at(u.grip).toArray(),pawColor);muzzleFlash.position.copy(at(u.muzzle));weaponLight.position.copy(at(u.muzzle)).add(new THREE.Vector3(0,0,.25));}
const ambientGame=new THREE.HemisphereLight(0xc1d1d2,0x4c3e2c,1.45);gameScene.add(ambientGame);const fill=new THREE.DirectionalLight(0xcad9df,.8);fill.position.set(-6,12,8);fill.castShadow=true;fill.shadow.mapSize.set(1024,1024);fill.shadow.camera.left=-35;fill.shadow.camera.right=35;fill.shadow.camera.top=38;fill.shadow.camera.bottom=-38;fill.shadow.camera.far=65;fill.shadow.normalBias=.035;fill.shadow.bias=-.0002;fill.target.position.set(0,0,-5);gameScene.add(fill,fill.target);
// ---------- Realistic lighting ----------
// The sun's shadow map follows the player; the nearest ceiling lights cast shadows indoors;
// a PMREM environment gives every PBR surface reflections; GTAO adds contact shadows.
let quality=(()=>{try{const q=localStorage.getItem('gogo-quality');return QUALITY[q]?q:isTouchDevice()?'low':'ultra';}catch{return isTouchDevice()?'low':'ultra';}})();
const sunOffset=new THREE.Vector3(-14,30,18),pmrem=new THREE.PMREMGenerator(renderer);gameScene.environment=pmrem.fromScene(new RoomEnvironment(),.04).texture;gameScene.environmentIntensity=.4;
const composer=new EffectComposer(renderer),gtao=new GTAOPass(gameScene,camera,innerWidth,innerHeight);composer.addPass(new RenderPass(gameScene,camera));gtao.blendIntensity=.9;gtao.updateGtaoMaterial({radius:.45,distanceExponent:1.2,thickness:1,scale:1,samples:12});gtao.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:5,rings:2,samples:12});composer.addPass(gtao);composer.addPass(new OutputPass());
function shadowExtent(){return floor===0?(quality==='ultra'?75:50):30;}
function setQuality(q,rebuild=false){if(!QUALITY[q])q='ultra';quality=q;try{localStorage.setItem('gogo-quality',q);}catch{}const Q=QUALITY[q];const changed=renderer.shadowMap.enabled!==Q.shadows;renderer.shadowMap.enabled=Q.shadows;fill.castShadow=Q.shadows;fill.shadow.mapSize.set(Q.sunMap,Q.sunMap);fill.shadow.map?.dispose();fill.shadow.map=null;configureSun();if(world)configurePointShadows();if(changed)gameScene.traverse(o=>{if(o.material)for(const m of [].concat(o.material))m.needsUpdate=true;});const sel=document.getElementById('quality');if(sel)sel.value=q;}
function configureSun(){const e=shadowExtent(),c=fill.shadow.camera;c.left=-e;c.right=e;c.top=e;c.bottom=-e;c.near=1;c.far=140;c.updateProjectionMatrix();fill.shadow.bias=-.0004;fill.shadow.normalBias=.04;fill.shadow.radius=2;}
function configurePointShadows(){const n=QUALITY[quality].pointShadows;(world.lights||[]).forEach((l,i)=>{l.castShadow=i<n;l.shadow.mapSize.set(512,512);l.shadow.camera.near=.15;l.shadow.camera.far=13;l.shadow.bias=-.003;l.shadow.normalBias=.03;});}
setQuality(quality);$('quality').onchange=e=>setQuality(e.target.value);
function followSun(){const e=shadowExtent(),texel=2*e/fill.shadow.mapSize.x,x=Math.round(camera.position.x/texel)*texel,z=Math.round(camera.position.z/texel)*texel;fill.target.position.set(x,0,z);fill.position.set(x,0,z).add(sunOffset);fill.target.updateMatrixWorld();}

const zones=['THE LOBBY','SECURITY DIVISION','THE ARCHIVES','EXECUTIVE FLOORS','THE CROWN'];
let inventory={potions:2,grenades:3,ammo:72},wallet={coins:0,upgrades:{pack:0,damage:0,armor:0,magazine:0}},entryLoadout=null,collected=new Set(),defeated=new Set(),runSeed=1,savedRun=null;
const motion={feet:0,velocity:0,grounded:true};
let damageSoundTime=0,damageTextTime=0,feet=0,uiClock=0,mapClock=0,dirtySave=false,saveClock=0,alerted=false;
const mapContext=$('minimap').getContext('2d');
try{savedRun=cleanRun(JSON.parse(localStorage.getItem('gogo-run-v2')));checkpoint=savedRun?.floor??safeCheckpoint(localStorage.getItem('gogo-floor-v1'));}catch{}
function randomSeed(){return crypto.getRandomValues(new Uint32Array(1))[0];}
function loadout(){return{inventory:{...inventory},coins:wallet.coins,upgrades:{...wallet.upgrades},ammo,weapons:[...weapons],mags:{...mags},weapon:weaponId,story:structuredClone(story)};}
function getMag(id=weaponId){return id==='rifle'?ammo:(mags[id]??0);}
function setMag(value,id=weaponId){if(id==='rifle')ammo=value;else mags[id]=value;}
function selectWeapon(id){if(!weapons.includes(id)||id===weaponId||state!=='playing'||health<=0)return;lastWeapon=weaponId;weaponId=id;reloadTime=0;switchTime=.35;scoped=false;equipModel(id);sound('switch');dirtySave=true;notify(WEAPONS[id].name.toUpperCase()+' · '+WEAPONS[id].detail,2);updateHUD();}
function cycleWeapon(step){const i=weapons.indexOf(weaponId);selectWeapon(weapons[(i+step+weapons.length)%weapons.length]);}
function snapshot(){return{version:3,plan:2,entryStory:structuredClone(entryStory),floor,seed:runSeed,health,armor:Math.round(armor),...loadout(),entryLoadout,pickups:pickups.map(({id,type,x,z,y,quantity,weapon})=>({id,type,x,z,y:y||0,quantity:quantity||1,...(weapon?{weapon}:{})})),collected:[...collected],defeated:[...defeated]};}
function saveRun(){if(coop||!world)return;savedRun=snapshot();checkpoint=floor;try{localStorage.setItem('gogo-run-v2',JSON.stringify(savedRun));}catch{}dirtySave=false;}
function clearLevel(){carAudio?.stopAll();if(typeof clearStoryTimers==='function'){clearStoryTimers();closeTalk();sabotage=null;}replayFrames=[];replayEvents=[];lastHit=null;fieldAudio.silence();fires.clear();talkQueue=[];treasureLabel=null;$('radio-caption').textContent='';effects.clear();for(const p of projectiles){gameScene.remove(p.mesh);if(!p.shared){p.mesh.geometry.dispose();p.mesh.material.dispose();}}projectiles=[];world?.dispose();enemies=[];corpses=[];pickups=[];barrels=[];groups=[];boss=null;treasure=null;}
function pickup(data){if(collected.has(data.id))return;const g=new THREE.Group();g.userData.character=true;g.position.set(data.x,(data.y||0)+.35,data.z);level.add(g);if(data.type==='potions'){const bottle=cylinder(g,new THREE.MeshStandardMaterial({color:0x78bda0,metalness:.15,roughness:.2,emissive:0x31664d,emissiveIntensity:.45}),[0,0,0],.16,.2,.35);cylinder(g,mat(0xc8b988),[0,.25,0],.07,.07,.13);box(g,mat(0xf4e5bc),[0,.05,.19],[.16,.045,.025]);box(g,mat(0xf4e5bc),[0,.05,.19],[.045,.16,.025]);}else if(data.type==='coins'){const coin=cylinder(g,mat(0xf4c45f,.24,.85),[0,0,0],.23,.23,.06);coin.rotation.x=Math.PI/2;mesh(g,new THREE.PlaneGeometry(.25,.25),label('$'),[0,0,.035]);}else if(data.type==='ammo'){box(g,mat(0x40584b),[0,0,0],[.42,.28,.25]);for(let i=-1;i<=1;i++)cylinder(g,mat(0xdbc17e,.3,.75),[i*.1,.22,0],.035,.035,.2);}else if(data.type==='armor'){box(g,mat(0x4a6170,.5,.35),[0,0,0],[.42,.5,.12]);box(g,mat(0x4a6170,.5,.35),[0,.05,-.06],[.5,.42,.06]);for(const x of [-.13,.13])box(g,mat(0x2c3a43),[x,.22,.02],[.1,.14,.13]);box(g,mat(0xd7a34b,.4,.6),[0,.02,.065],[.3,.04,.01]);box(g,mat(0xd7a34b,.4,.6),[0,-.1,.065],[.3,.04,.01]);}else if(data.type==='weapon'){box(g,mat(0x5a4a2e),[0,-.08,0],[.95,.3,.44]);for(const x of [-.48,.48])box(g,mat(0xd7a34b,.4,.6),[x,-.08,0],[.03,.32,.46]);const gm=createWeapon(data.weapon||'smg');gm.scale.setScalar(.42);gm.rotation.y=Math.PI/2;gm.position.y=.18;g.add(gm);mesh(g,new THREE.PlaneGeometry(1.4,.32),label((WEAPONS[data.weapon]||WEAPONS.smg).short),[0,.62,0]);}else{ell(g,mat(0x7b8964,.4,.6),[0,0,0],[.17,.22,.17]);box(g,mat(0xd3bd7a,.3,.8),[.04,.24,0],[.07,.12,.08]);}const ring=mesh(g,new THREE.TorusGeometry(.29,.015,6,24),new THREE.MeshBasicMaterial({color:data.type==='potions'?0x92d5a9:data.type==='armor'?0x8fc3e0:0xebc47d}),[0,-.26,0]);ring.rotation.x=-Math.PI/2;pickups.push({...data,quantity:data.quantity||1,group:g});}
function addBarrel(x,z){const g=new THREE.Group();g.position.set(x,0,z);level.add(g);const b=cylinder(g,mat(0x99543c,.5,.45),[0,.58,0],.37,.37,1.16);for(const y of [.1,.35,.85,1.1])cylinder(g,mat(0x393f3d,.35,.75),[0,y,0],.39,.39,.055);mesh(g,new THREE.PlaneGeometry(.4,.35),label('!','#ffdc8a'),[0,.63,.376]);const barrel={group:g,body:b,hp:35,exploded:false};b.userData.barrel=barrel;barrels.push(barrel);b.userData.obstacle={x,y:.58,z,sx:.74,sy:1.16,sz:.74,hp:Infinity,max:Infinity};world.solids.push(b);}
function spawnEnemy(x,z,id,group,isBoss=false,ground=0){
 if(defeated.has(id))return null;const model=isBoss?createGogo():createBear();model.userData.character=true;if(isBoss)model.scale.setScalar(1.55);model.position.set(x,ground,z);level.add(model);
 const e={id,group,model,hp:isBoss?650:config.health,max:isBoss?650:config.health,alive:true,boss:isBoss,fire:.7+Math.random()*.8,burst:0,voiceTime:0,stun:0,phase:Math.random()*6,ground,pace:0,path:[],goalKey:null,routeAge:0,stuck:0,seen:false,notice:0,speed:3.1+Math.random()*.7,strafe:Math.random()<.5?-1:1,hitboxes:[],burning:0,flame:null,talkUntil:0,hurtTalk:0,pitch:.86+(Math.abs([...id].reduce((h,c)=>(h*31+c.charCodeAt(0))|0,7))%10)*.032};
 const body=box(model,mat(0x000000),[0,.85,.03],isBoss?[1.1,1.55,.8]:[.75,1.35,.52]);const head=ell(model,mat(0x000000),[0,isBoss?1.85:1.72,.08],isBoss?[.65,.57,.43]:[.4,.37,.33]);for(const h of [body,head]){h.visible=false;h.userData.enemy=e;e.hitboxes.push(h);}head.userData.headshot=true;enemies.push(e);return e;
}
function weaponCrate(){if(floor<1||floor===100||floor%4!==2)return[];const kind=['smg','shotgun','sniper','flamethrower'][Math.floor(floor/4)%4],rooms=world.layout.rooms,room=rooms.find(r=>r.type==='armory')||rooms[(floor*7)%rooms.length],s=world.navigation.freeSpot(room.x+.8,room.z-.8,3);return s?[{id:'weapon-'+floor,type:'weapon',weapon:kind,x:s.x,z:s.z,quantity:1}]:[];}
function buildFloor(f,options={}){
 const arrival=options.arrival||null;
 clearLevel();worldEpoch++;Object.assign(shield,makeShield());floor=f===0?0:safeCheckpoint(f);config=floorConfig(floor);runSeed=options.seed??randomSeed();const kit=cleanLoadout(options);inventory=kit.inventory;wallet={coins:kit.coins,upgrades:kit.upgrades};ammo=kit.ammo;weapons=kit.weapons;mags=kit.mags;weaponId=kit.weapon;entryLoadout=cleanLoadout(options.entryLoadout??kit);health=options.health??100;armor=Math.max(0,Math.min(100,options.armor||0));collected=new Set(options.collected||[]);defeated=new Set(options.defeated||[]);reloadTime=shotTime=switchTime=0;transition=0;damageTextTime=damageSoundTime=0;alerted=false;playerBurn=0;scoped=false;
 if(!arrival){crouch=crouchHeld=false;eyeHeight=1.65;feet=motion.feet=motion.velocity=0;motion.grounded=true;yaw=pitch=0;shake=damageAlpha=0;firing=false;keys.clear();}
 driving=null;story=cleanStory(options.story);entryStory=structuredClone(story);
 world=floor===0?new ExteriorWorld(gameScene,effects,0,runSeed):new MazeWorld(gameScene,effects,floor,runSeed);level=world.root;effects.groundHeight=(x,z,y)=>world.height(x,z,y)??-100;
 world.onDoor=(d,action)=>{fieldAudio.door({x:d.center.x,y:d.center.y,z:d.center.z},action,d.autoClose);if(coop?.role==='host')emitNet('door-sound',{p:d.center.toArray(),action,heavy:!!d.autoClose});if(action==='open'&&elapsed>2)for(const e of enemies)if(e.alive&&!e.seen&&e.model.position.distanceTo(d.center)<5&&Math.random()<.08){bearLine(e,'door');break;}};
 if(floor===0){for(const g of world.generators)if(defeated.has(g.id))world.destroyItem(g,'restore');world.setBlastOpen(!world.generatorsLeft());}
 world.onItemDestroyed=(item,cause)=>{dirtySave=true;if(!item.generator||cause==='restore')return;const left=world.generatorsLeft();defeated.add(item.id);
  if(cause==='sabotage'){const g=groups.find(g=>members(g).length&&!g.city&&!g.stationary);if(g)queue(1.5,()=>radio(g,`${g.callsign} here. ${item.name} just went dark. Probably the fuses again.`));notify(left?`GENERATOR SHUT DOWN QUIETLY · ${left} LEFT`:'ALL GENERATORS DOWN · THE TOWER BLAST DOORS ARE OPEN',4);if(!left)world.setBlastOpen(true);saveRun();return;}
  if(coop?.role!=='guest'){explode(new THREE.Vector3(item.x,1.4,item.z),7,140,240);alertSquads(new THREE.Vector3(item.x,1,item.z),120);const g=groups.find(g=>members(g).length&&g.id!=='sentries');if(g)queue(1.2,()=>radio(g,left?`${g.callsign} to all units! Generator down at the ${item.name.toLowerCase()}! ${left} left, protect them!`:'All units! All generators are down! The tower blast doors are open!'));}
  notify(left?`GENERATOR DESTROYED · ${left} LEFT`:'ALL GENERATORS DOWN · THE TOWER BLAST DOORS ARE OPEN',5);if(!left)world.setBlastOpen(true);saveRun();};
 const spawn=world.layout.spawn;
 if(floor===0){pos.set(BASE.spawn.x,1.65,BASE.spawn.z);pitch=.04;yaw=0;}
 else if(arrival?.tower){feet=motion.feet=arrival.feet;motion.velocity=arrival.velocity||0;motion.grounded=arrival.grounded!==false;pos.y=feet+1.65;}
 else if(arrival?.elevator){feet=motion.feet=0;motion.velocity=0;motion.grounded=true;pos.y=1.65;elevatorArrive=.9;}
 else if(arrival?.entrance){feet=motion.feet=0;pos.set(Math.max(-1.5,Math.min(1.5,pos.x)),1.65,19.25);}
 else{pos.set(spawn.x,1.65,spawn.z);yaw=spawn.yaw;feet=motion.feet=0;}
 camera.position.copy(pos);camera.rotation.set(pitch,yaw,0);camera.fov=66;camera.far=floor===0?8000:150;camera.updateProjectionMatrix();gameScene.fog=new THREE.Fog(floor===0?0xa1b4b8:0x263a40,floor===0?(TOUCH?100:150):32,floor===0?(TOUCH?420:680):95);gameScene.background.set(floor===0?0x9cbbc8:0x172328);ambientGame.intensity=floor===0?1.05:1.2;fill.intensity=floor===0?4.6:1.05;gameScene.environmentIntensity=floor===0?.42:.32;configureSun();gtao.updateGtaoMaterial({radius:floor===0?1.1:.45});
 const defaults=floor===0?[...world.layout.loot]:[...world.layout.loot,...weaponCrate()];
 [...(options.pickups??defaults),...(options.extraPickups||[])].forEach(pickup);
 for(const b of world.layout.barrels||[])addBarrel(b.x,b.z);for(const r of world.layout.rooms)if(floor>0&&['storage','generator','workshop','janitor'].includes(r.type)){const s=floor===0?{x:r.x-.8,z:r.z+.8}:world.navigation.freeSpot(r.x+(r.id%2?1.3:-1.3),r.z+1.3,3);if(s)addBarrel(s.x,s.z);}
 const departure=world.towers?.find(t=>t.role==='departure');
 for(const def of world.layout.groups){const group={...def,alert:0,goal:null,goalKey:0,wait:1+Math.random()*3,lastSeen:null,callsign:CALLSIGNS[(Number(def.id)||0)%CALLSIGNS.length],chatter:5+Math.random()*9};groups.push(group);for(let i=0;i<def.count;i++){const id=`${def.id}:${i}`;if(def.posts){const q=def.posts[i%def.posts.length],pe=spawnEnemy(q.x,q.z,id,group,false,q.y);if(pe)pe.post=q.tower;}else if(def.stairs){const n=departure?.nodes?.[Math.min(5,2+i)];if(n)spawnEnemy(n.x+(i%2?.2:-.2),n.z,id,group,false,n.y);}else{const r=world.layout.rooms[def.room],offsets=[[-1,-.8],[1,-.8],[-.8,1],[1,1]];const s=floor===0?{x:r.x+offsets[i][0],z:r.z+offsets[i][1]}:world.navigation.freeSpot(r.x+offsets[i][0],r.z+offsets[i][1],3)||{x:r.x,z:r.z};spawnEnemy(s.x,s.z,id,group);}}}
 if(options.carry?.enemies?.length){const g={id:'carry',room:world.layout.entryRoom??0,stairs:false,alert:options.carry.alert||0,goal:null,goalKey:0,wait:2,lastSeen:null,callsign:'Stairwell',chatter:6,carried:true};groups.push(g);options.carry.enemies.forEach((c,i)=>{const e=spawnEnemy(c.x,c.z,'carry:'+floor+':'+i,g,false,c.ground);if(e){e.hp=Math.min(e.max,c.hp);e.model.rotation.y=c.yaw||0;}});if(g.alert>0){g.lastSeen=pos.clone();g.goal=new THREE.Vector3(pos.x,feet,pos.z);g.goalKey++;}}
 if(config.boss){const v=world.layout.vault||{room:0,x:0,z:0,treasure:{x:0,z:1.5}},g={id:'boss',stairs:false,alert:0,goal:null,goalKey:0,wait:1,lastSeen:null,room:v.room,callsign:'Gogo',chatter:9};groups.push(g);const s=world.navigation.freeSpot(v.x+1.8,v.z+1.8,5)||{x:v.x,z:v.z};boss=spawnEnemy(s.x,s.z,'gogo',g,true);treasure=createTreasure();treasure.position.set(v.treasure.x,.7,v.treasure.z);level.add(treasure);treasureLabel=mesh(level,new THREE.PlaneGeometry(3.4,.6),label('TREASURE OF DOOM'),[v.treasure.x,3.2,v.treasure.z]);const light=new THREE.PointLight(0x71e8be,8,8);light.position.set(v.treasure.x,2,v.treasure.z);level.add(light);}
 applyRealism(world.root,{textures:QUALITY[quality].textures});configurePointShadows();setupCity();setupStory();updateDisguiseLook();if(revealsFloor(story,floor)){for(const r of world.layout.rooms)world.explored.add(r.id);queue(2.5,()=>notify('HAZEL\'S BLUEPRINTS COVER THIS FLOOR · YOUR BEAR MAP IS COMPLETE',4));}
 networkSolids=[...world.solids];level.updateMatrixWorld(true);world.update(.1,pos);equipModel(weaponId);show('boss-health',!!boss?.alive);$('floor').textContent=floor===0?'EXT':String(floor).padStart(2,'0');$('zone').textContent=floor===0?'GOGO CITY MILITARY BASE':config.boss?'GOGO’S VAULT':world.layout.department.name.toUpperCase();notify(floor===0?(story.entry?'GOGO CITY · INFILTRATE THE BASE · DESTROY 3 GENERATORS TO OPEN THE TOWER':'GOGO CITY · CHOOSE YOUR WAY INTO THE BASE · ★ CONTACTS ON YOUR RADAR'):arrival?.tower?`FLOOR ${floor} · ${world.layout.department.name.toUpperCase()} · OPEN THE STAIR DOOR`:`FLOOR ${floor} · ${world.layout.department.name.toUpperCase()}`,5);$('damage-flash').style.opacity=0;$('damage-number').style.opacity=0;$('prompt').textContent='';updateHUD();saveRun();
}
function notify(text,time=2.5){$('notification').textContent=text;noticeTime=time;$('notification').style.opacity=1;}
function updateHUD(){
 $('player-name').textContent=coop?.role==='guest'?'MEW MEW':'LION';$('shield-value').textContent=(shield.active?'SHIELD UP ':'SHIELD ')+Math.ceil(shield.energy)+'%';$('shield-glow').style.opacity=shield.active?1:0;
 $('health-value').textContent=Math.ceil(health);$('armor-value').textContent=armor>0?'ARMOR '+Math.ceil(armor):'';$('armor-bar').style.width=armor+'%';$('crouch-state').classList.toggle('on',crouch);$('health-bar').style.width=health+'%';$('health-bar').style.background=health<30?'#d57452':'#dac48c';$('ammo').textContent=getMag();$('reserve').textContent=inventory.ammo;$('coin-count').textContent=wallet.coins+' COINS';$('ammo-status').textContent=reloadTime>0?'RELOADING…':WEAPONS[weaponId].short+(scoped&&WEAPONS[weaponId].scope?' · SCOPED':'');$('weapon-name').textContent=WEAPONS[weaponId].name.toUpperCase();$('weapon-slots').innerHTML=WEAPON_ORDER.filter(w=>weapons.includes(w)).map(w=>w===weaponId?`<span class="active"><kbd>${WEAPONS[w].key}</kbd>${WEAPONS[w].short}</span>`:`<span title="${WEAPONS[w].name}"><kbd>${WEAPONS[w].key}</kbd></span>`).join('');$('burn-overlay').style.opacity=playerBurn>0?Math.min(1,.45+playerBurn*.25):0;$('grenades').textContent=inventory.grenades+' GRENADES';$('potions').textContent=inventory.potions+' POTIONS';
 const alive=enemies.filter(e=>e.alive),inTower=floor>0?world.towerAt?.(pos.x,pos.z):null,nearStairs=inTower?.tower.role==='departure';
 $('objective').textContent=floor===0?storyObjective()??(world.generatorsLeft()?`Destroy the base generators (${3-world.generatorsLeft()}/3) to open the tower`:'Blast doors open · enter Gogo Tower'):floor===100?(boss?.alive?'Find and defeat Gogo':'Claim the Treasure of Doom'):nearStairs?'Climb the stairs to floor '+(floor+1):inTower?'Open the stair door to enter floor '+floor:'Find the stairwell up · check your bear map';const room=world.roomAt(pos.x,pos.z);$('room-name').textContent=floor===0?world.roomAt(pos.x,pos.z).name.toUpperCase():inTower?'STAIRWELL':room?(room.kind==='hall'?'CORRIDOR':ROOM_NAMES[room.type]||''):'';
 $('enemy-count').textContent=alerted?'CONTACT · SQUADS CONVERGING':alive.length?'Bear patrols are searching':'All patrols cleared';$('enemy-count').classList.toggle('alert',alerted);
 if(boss)$('boss-health').querySelector('i').style.width=Math.max(0,boss.hp/boss.max*100)+'%';
 $('bag-health').textContent=Math.ceil(health)+' / 100';$('bag-potions').textContent=inventory.potions;$('bag-grenades').textContent=inventory.grenades;$('bag-ammo').textContent=inventory.ammo+' ROUNDS';$('pack-capacity').textContent=usedSlots(inventory)+' / '+capacity(wallet.upgrades)+' SLOTS';$('bag-coins').textContent=wallet.coins+' COINS';updateShop();$('use-potion').disabled=health>=100||inventory.potions===0||health<=0;$('equip-grenade').disabled=inventory.grenades===0;$('bag-location').textContent=(floor===0?'OUTDOOR APPROACH':'FLOOR '+floor)+' · ITEMS CARRY BETWEEN FLOORS';
}
$('show-upgrades').onclick=()=>$('upgrade-section').scrollIntoView({behavior:'smooth',block:'start'});
function updateShop(){for(const [key,def]of Object.entries(UPGRADE_DEFS)){const level=wallet.upgrades[key],cost=def.costs[level],b=$('upgrade-'+key);b.textContent=def.name+' · '+(cost===undefined?'MAX':cost+' coins');b.disabled=cost===undefined||wallet.coins<cost;$('level-'+key).textContent='LEVEL '+level+' / '+def.costs.length+' · '+def.detail;}for(const [key,def]of Object.entries(SUPPLIES)){const copy={...inventory};$('buy-'+key).disabled=wallet.coins<def.cost||collectItem(copy,key,def.quantity,wallet.upgrades)<def.quantity;}for(const id of WEAPON_ORDER){const b=$('buy-weapon-'+id);if(!b)continue;const def=WEAPONS[id],owned=weapons.includes(id);b.textContent=owned?(id===weaponId?'EQUIPPED':'EQUIP · KEY '+def.key):'BUY · '+def.cost+' COINS';b.disabled=owned?id===weaponId:wallet.coins<def.cost;}}
function buildWeaponShop(){const host=$('weapon-shop');host.innerHTML=WEAPON_ORDER.map(id=>{const d=WEAPONS[id];return`<article><small>KEY ${d.key} · ${d.pellets>1?d.pellets+' PELLETS':d.flame?'IGNITES TARGETS':Math.round(d.damage)+' DAMAGE'} · ${magazineFor(id)} ROUNDS</small><h4>${d.name}</h4><p>${d.detail}</p><button id="buy-weapon-${id}" class="secondary"></button></article>`;}).join('');for(const id of WEAPON_ORDER)$('buy-weapon-'+id).onclick=()=>{if(state!=='inventory')return;if(weapons.includes(id)){weaponId===id||(state='playing',selectWeapon(id),state='inventory');updateHUD();return;}const kit={weapons,mags};if(buyWeapon(wallet,kit,id)){weapons=kit.weapons;sound('clear');state='playing';selectWeapon(id);state='inventory';saveRun();updateHUD();}};}
buildWeaponShop();
for(const key of Object.keys(UPGRADE_DEFS))$('upgrade-'+key).onclick=()=>{if(state!=='inventory')return;if(buyUpgrade(wallet,key)){sound('clear');saveRun();updateHUD();}};
for(const key of Object.keys(SUPPLIES))$('buy-'+key).onclick=()=>{if(state!=='inventory')return;if(buySupply(wallet,inventory,key)){sound('clear');saveRun();updateHUD();}};
for(const key of ['potions','grenades','ammo'])$('drop-'+key).onclick=()=>{if(state!=='inventory'||!inventory[key])return;const amount=Math.min(inventory[key],key==='ammo'?24:1);inventory[key]-=amount;const drop={id:'discard-'+crypto.randomUUID(),type:key,quantity:amount,x:pos.x,z:pos.z,y:feet,availableAt:elapsed+2};if(coop?.role==='guest')coop.send('drop',{item:drop,floor,epoch:guestEpoch});else pickup(drop);saveRun();updateHUD();};
let lockUnavailable=false;
function lock(){if(lockUnavailable||TOUCH)return;try{canvas.requestPointerLock()?.catch(()=>{lockUnavailable=true;notify('DRAG TO AIM · CLICK TO FIRE',4);});}catch{lockUnavailable=true;}}
function start(f=0,mode='new'){if(TOUCH){try{document.documentElement.requestFullscreen?.({navigationUI:'hide'})?.then(()=>screen.orientation?.lock?.('landscape').catch(()=>{})).catch(()=>{});}catch{}}if(!coop)pawColor=0xe6d1a0;
 victory=false;kills=0;elapsed=0;let options={inventory:{potions:2,grenades:3,ammo:72},coins:0,upgrades:{},ammo:24,health:100};
 if(mode==='continue'&&savedRun){options=savedRun.plan===2?savedRun:{...savedRun,pickups:undefined};if(savedRun.health<=0)options={seed:savedRun.seed,...savedRun.entryLoadout,story:savedRun.entryStory,health:100};}
 if(mode==='retry')options={seed:runSeed,...entryLoadout,story:structuredClone(entryStory),health:100};
 buildFloor(f,options);state='playing';for(const id of ['menu','gallery','pause','end','inventory','header'])show(id,false);show('hud');audio.enabled=true;initAudio();fieldAudio.load();$('sound').querySelector('span').textContent='ON';lock();
}
function pause(){if(state!=='playing')return;fieldAudio.silence();state='paused';firing=false;keys.clear();saveRun();show('pause');document.exitPointerLock?.();}
function resume(){state='playing';show('pause',false);show('inventory',false);lock();}
function openBag(){if(state==='inventory'){resume();return;}if(state!=='playing')return;state='inventory';fieldAudio.silence();firing=false;keys.clear();saveRun();updateHUD();show('inventory');document.exitPointerLock?.();}
function mainMenu(){missionStarted=false;roomConnected=false;show('room-home',false);$('restart-floor').disabled=false;$('retry').disabled=false;$('pause').querySelector('h2').textContent='Mission paused.';networkReady=true;if(coop){coop.close();clearLevel();world=null;coop=null;partner=null;partnerModel?.removeFromParent();partnerModel=null;show('coop-status',false);}fieldAudio.silence();$('damage-flash').style.opacity=0;$('damage-number').style.opacity=0;if(world&&!victory&&state!=='ended')saveRun();state='menu';document.exitPointerLock?.();show('menu');show('header');for(const id of ['hud','pause','end','gallery','inventory'])show(id,false);keys.clear();firing=false;show('continue',!!savedRun||checkpoint>1);$('continue').innerHTML='CONTINUE · <span>'+(checkpoint===0?'OUTDOOR APPROACH':'FLOOR '+checkpoint)+'</span>';}
// Healing is automatic: a stored potion is drunk as soon as it would not be wasted (health 55 or less).
let autoHealAt=0;function autoHeal(){if(health>0&&health<=55&&inventory.potions>0&&elapsed>=autoHealAt&&state==='playing'){autoHealAt=elapsed+1.2;drinkPotion(true);}}
function drinkPotion(auto=false){if(health<=0||!['playing','inventory'].includes(state))return;const result=usePotion(inventory,health);if(result.used){health=result.health;sound('clear');notify(auto?'AUTO-HEAL · POTION USED · +45 STUFFING':'HEALTH POTION · +45 STUFFING');saveRun();updateHUD();}else if(health>=100)notify('HEALTH FULL · POTION KEPT IN YOUR PACK');else notify('NO HEALTH POTIONS · SEARCH THE ROOMS');}
$('start').onclick=()=>start(0);$('continue').onclick=()=>start(checkpoint,'continue');$('pause-button').onclick=pause;$('resume').onclick=resume;$('restart-floor').onclick=retryFloor;$('quit').onclick=mainMenu;$('end-quit').onclick=mainMenu;$('gallery-back').onclick=mainMenu;document.querySelector('.brand').onclick=e=>{e.preventDefault();mainMenu();};$('retry').onclick=retryFloor;$('sensitivity').oninput=e=>sensitivity=Number(e.target.value);$('bag-button').onclick=openBag;$('bag-close').onclick=resume;$('use-potion').onclick=drinkPotion;$('equip-grenade').onclick=()=>{resume();throwGrenade();};
function retryFloor(){
 if(coop?.role==='guest'){
  if(!coop.pending.some(action=>action.kind==='retry')){
   coop.send('retry',{floor,epoch:guestEpoch});
   $('retry').textContent='RESTARTING WITH LION…';
   $('restart-floor').textContent='RESTARTING WITH LION…';
  }
  return;
 }
 if(coop){
  coopRestart++;
  netEvents=[];
 }
 start(victory?0:floor,victory?'new':'retry');
 $('restart-floor').textContent='RESTART THIS FLOOR';
}
function finish(won){if(coop?.role==='host')emitNet('finish',{won});fieldAudio.silence();victory=won;state='ended';document.exitPointerLock?.();show('end');show('inventory',false);firing=false;keys.clear();$('end-eyebrow').textContent=won?'OPERATION COMPLETE':'MISSION INTERRUPTED';$('end-title').textContent=won?'Small lion. Big legend.':'A little unstuffed.';$('end-copy').textContent=won?`The Treasure of Doom is yours. ${kills} enemies defeated in this run.`:`${floor===0?'The checkpoint':'Floor '+floor} got the better of Lion. Retry with your floor-entry supplies. Use H to drink a stored potion, or breach a wall to escape.`;$('retry').textContent=won?'PLAY AGAIN':'RETRY THIS FLOOR';$('end-story').textContent=recap(story).join(' ');if(won&&!coop){checkpoint=1;savedRun=null;try{localStorage.removeItem('gogo-run-v2');localStorage.removeItem('gogo-floor-v1');}catch{}}else saveRun();}
function takeDamage(d,soft=false,source=null){if(elevatorRide)return;if(source&&d>0&&health>0){lastHit={...source,t:elapsed};logReplay('hit',{at:source.at?source.at.clone():null,soft});}if((state!=='playing'&&!coop)||health<=0||d<=0)return;d=absorbShield(shield,d);if(!d){if(!soft)sound('hit');updateHUD();return;}d*=Math.pow(.88,wallet.upgrades.armor);if(armor>0){const soak=Math.min(armor,d*.6);armor-=soak;d-=soak;if(!soft&&armor<=0)notify('ARMOR DESTROYED',1.5);}const lost=Math.min(health,d);health=Math.max(0,health-d);if(soft){damageAlpha=Math.max(damageAlpha,.18);dirtySave=true;if(!health){if(coop){shield.active=false;notify('DOWNED · WAIT FOR YOUR PARTNER TO REVIVE YOU',8);}else startReplay();}return;}damageAlpha=1;damageTextTime=.85;shake=Math.max(shake,.075);$('damage-flash').style.opacity=1;$('damage-number').textContent='−'+Math.max(1,Math.round(lost))+' HEALTH';$('damage-number').style.opacity=1;if(damageSoundTime<=0){hurtSound();damageSoundTime=.18;}dirtySave=true;updateHUD();if(!health){if(coop){shield.active=false;notify('DOWNED · WAIT FOR YOUR PARTNER TO REVIVE YOU',8);}else startReplay();}}
function alertSquads(point,radius=25){hearNoise(point,radius*1.6);}
// Sound travels: each squad hears a noise if its nearest member is within the noise's loudness,
// with every wall in between counting as extra distance. Squads investigate the source.
function wallCount(a,b){if(!world?.navigation?.occ||floor===0)return 0;const occ=world.navigation.occ,dx=b.x-a.x,dz=b.z-a.z,steps=Math.ceil(Math.hypot(dx,dz)/.25);let n=0,inWall=false;for(let s=1;s<steps;s++){const i=gridIndex(a.x+dx*s/steps,a.z+dz*s/steps),w=i>=0&&occ[i]===1;if(w&&!inWall)n++;inWall=w;}if(Math.abs((a.y??0)-(b.y??0))>4)n+=2;return Math.min(4,n);}
function hearNoise(point,loudness,source=point){for(const g of groups){let best=Infinity,who=null;for(const e of enemies){if(!e.alive||e.group!==g)continue;const p=e.model.position,d=Math.hypot(p.x-point.x,p.z-point.z,(p.y-point.y)*.5);if(d>loudness*1.2)continue;const eff=d*(1+.35*wallCount(p,point));if(eff<best){best=eff;who=e;}}
  if(best>loudness)continue;const was=g.alert>0;g.alert=Math.max(g.alert,best<loudness*.6?14:10);g.lastSeen=source.clone();if(!g.goal||g.goal.distanceTo(source)>4||!was){g.goal=source.clone();g.goal.y=world.height(source.x,source.z,source.y-1.65)??0;g.goalKey++;}g.wait=Math.max(g.wait,4);
  if(!was&&who&&elapsed>(who.voiceTime||0)&&!who.seen){who.voiceTime=elapsed+4;bearLine(who,'noise');}}}
// Bullets that hit or pass close to a bear tell it exactly where the shooter is.
function reactToShot(origin,end){const seg=end.clone().sub(origin),len2=seg.lengthSq()||1;for(const e of enemies){if(!e.alive)continue;const c=e.model.position.clone().setY(e.model.position.y+1.1),t=THREE.MathUtils.clamp(c.clone().sub(origin).dot(seg)/len2,0,1),d=origin.clone().addScaledVector(seg,t).distanceTo(c);if(d>4.5&&c.distanceTo(end)>6)continue;
  const fresh=!(e.aware>0);e.aware=9;const g=e.group;g.alert=Math.max(g.alert,14);g.lastSeen=origin.clone();if(!g.goal||g.goal.distanceTo(origin)>4){g.goal=origin.clone();g.goal.y=world.height(origin.x,origin.z,origin.y-1.65)??0;g.goalKey++;}g.wait=Math.max(g.wait,3);
  if(fresh&&!e.seen&&elapsed>(e.underFireTalk||0)){e.underFireTalk=elapsed+6;bearLine(e,'underfire',{force:true});}}}
function damageEnemy(e,amount,point,quiet=false){if(!e.alive||amount<=0)return;e.hp-=amount;const hit=point||e.model.position.clone().add(new THREE.Vector3(0,1.3,0));
 if(!quiet){if(e.hp<=0)bearLine(e,'down',{force:true});else if(elapsed>e.hurtTalk){e.hurtTalk=elapsed+2.6;bearLine(e,'hit');}e.stun=Math.max(e.stun,.18);effects.impact(hit,new THREE.Vector3(0,1,0),true);hitTime=.15;sound('hit',e.model.position.distanceTo(pos));}
 if(point&&e.hp>0&&!quiet){const local=e.model.worldToLocal(point.clone());ell(e.model,plush(0xc2ad83),[local.x,local.y,local.z],[.075,.045,.045]);}
 if(e.hp<=0){if(quiet)bearLine(e,'down',{force:true});const dropY=e.group.stationary?0:e.ground;e.alive=false;kills++;defeated.add(e.id);const dp=e.model.position;pickup({id:'drop-ammo-'+e.id,type:'ammo',quantity:e.boss?96:18+(e.id.length%3)*6,x:dp.x-.25,z:dp.z,y:dropY});{let roll=[...e.id].reduce((h,c)=>(Math.imul(h,33)+c.charCodeAt(0))>>>0,Math.imul(floor+1,2654435761)>>>0);roll^=roll>>>16;roll=Math.imul(roll,0x7feb352d);roll^=roll>>>15;roll=Math.imul(roll,0x846ca68b);roll=(roll^roll>>>16)>>>0;if(e.boss||roll%100<40)pickup({id:'drop-potion-'+e.id,type:'potions',quantity:1,x:dp.x,z:dp.z+.4,y:dropY});if(e.boss||(roll>>>10)%100<30)pickup({id:'drop-armor-'+e.id,type:'armor',quantity:e.boss?100:25,x:dp.x,z:dp.z-.4,y:dropY});}pickup({id:'drop-coins-'+e.id,type:'coins',quantity:e.boss?200:12+(e.id.length%4)*3,x:dp.x+.3,z:dp.z,y:dropY});dirtySave=true;e.model.rotation.order='YXZ';corpses.push({e,t:0,...fallPose(e)});for(let i=0;i<20;i++)effects.particle(hit,new THREE.Vector3((Math.random()-.5)*5,Math.random()*4,(Math.random()-.5)*5),.025+Math.random()*.04,i%4?0xe8d9b6:0x92744f,2);if(e.boss){show('boss-health',false);notify('GOGO DEFEATED · CLAIM THE TREASURE',4);}else if(!enemies.some(x=>x.alive&&x.group===e.group)){notify('PATROL NEUTRALIZED · KEEP MOVING',2);patrolLost(e.group);}if(e.flame)e.flame.fuel=Math.min(e.flame.fuel,5);}
 updateHUD();
}
// Pick the direction a defeated bear falls so it lies on open floor, not through a wall,
// furniture or the edge of a watchtower; with no room it slumps instead.
function fallPose(e){const p=e.model.position,yaw0=e.model.rotation.y,len=e.boss?2.9:1.9,ground=e.ground,post=e.post;let best={yaw:yaw0,room:-1};
 for(const turn of [0,Math.PI,Math.PI/2,-Math.PI/2,Math.PI/4,-Math.PI/4,Math.PI*.75,-Math.PI*.75]){const yaw=yaw0+turn,dx=-Math.sin(yaw),dz=-Math.cos(yaw);let room=0;
  for(let t=.35;t<=len;t+=.3){const x=p.x+dx*t,z=p.z+dz*t,h=world.height(x,z,ground);const support=post?Math.abs(x-post.x)<1.75&&Math.abs(z-post.z)<1.75:h!==null&&Math.abs(h-ground)<.35;if(!support||world.blocked(x,z,ground+.08,.24,.55))break;room=t;}
  if(room>best.room+.01)best={yaw,room};if(room>=len-.3)break;}
 const tilt=best.room>=len-.3?Math.PI/2:Math.max(.35,Math.PI/2*Math.max(0,best.room)/len);return{yaw0,yaw:best.yaw,tilt};}
// Probes around the bear's shoulders and rifle; any that end up inside a wall push the bear back.
function pushOutOfWalls(e,dt){e.probe=(e.probe??Math.random()*.15)-dt;if(e.probe>0)return;e.probe=.12;const p=e.model.position;if(p.distanceTo(pos)>45)return;const r=e.boss?.85:.45;let px=0,pz=0;
 for(let i=0;i<8;i++){const a=i*Math.PI/4,x=p.x+Math.sin(a)*r,z=p.z+Math.cos(a)*r;if(world.blocked(x,z,e.ground+.75,.06,.6)){px-=Math.sin(a);pz-=Math.cos(a);}}
 {const f=e.model.rotation.y,x=p.x+Math.sin(f)*.72,z=p.z+Math.cos(f)*.72;if(world.blocked(x,z,e.ground+1.05,.04,.3)){px-=Math.sin(f);pz-=Math.cos(f);}}
 if(px||pz){const l=Math.hypot(px,pz);moveActor(e,px/l*.12,pz/l*.12);}}
function targets(){return [...world.targets,...enemies.filter(e=>e.alive).flatMap(e=>e.hitboxes),...barrels.filter(b=>!b.exploded).map(b=>b.body),...cityTargets()];}
function lineOfSight(from,to){const direction=to.clone().sub(from),distance=direction.length();ray.set(from,direction.normalize());ray.far=distance-.08;return ray.intersectObjects(world.targets,false).length===0;}
function explode(p,radius=5.5,power=125,breach=210,{lasting=true,burn=true,by='blast'}={}){logReplay('blast',{p:p.clone()});if(coop?.role==='host')emitNet('blast',{p:p.toArray(),radius});effects.explosion(p);fieldAudio.blast(p);if(pos.distanceTo(p)<14)sound('blast',pos.distanceTo(p)*2.5);hearNoise(p,95);shake=Math.max(shake,.24*Math.max(0,1-pos.distanceTo(p)/24));
 for(const e of enemies){if(!e.alive)continue;const target=e.model.position.clone().add(new THREE.Vector3(0,1,0)),d=target.distanceTo(p);if(d<radius)damageEnemy(e,blastDamage(d,radius,power)*(lineOfSight(p,target)?1:.25),target);}
 takeDamage(blastDamage(pos.distanceTo(p),radius,power*.58)*(lineOfSight(p,pos)?1:.25),false,{kind:'blast',by,at:pos.clone().lerp(p,.25)});if(coop?.role==='host'&&partner?.health>0)emitNet('damage',{amount:blastDamage(new THREE.Vector3(...partner.p).distanceTo(p),radius,power*.58)*(lineOfSight(p,new THREE.Vector3(...partner.p))?1:.25)});world.blast(p,radius,breach);world.root.updateMatrixWorld(true);
 for(const b of [...barrels])if(!b.exploded&&b.group.position.distanceTo(p)<radius)barrelExplode(b);
 if(cityOn())cityBlast(p,radius,power,by);
 if(burn)startBlastFires(p,radius,lasting);
}
// Explosions leave fires: lasting ones burn for the rest of the floor and spread to anything nearby.
// Blasts against a wall leave only a brief, small fire set back from the breach, so the hole stays passable.
function nearestWallLine(x,z){let best=null;for(const e of [...(world.layout.edges||[]),...(world.layout.facade||[])]){if(e.type==='none')continue;const along=e.axis==='x',off=along?x-e.x:z-e.z,dist=Math.abs(along?z-e.z:x-e.x);if(Math.abs(off)<=2.1&&(!best||dist<best.dist))best={dist,nx:along?0:Math.sign(x-e.x)||1,nz:along?Math.sign(z-e.z)||1:0};}return best;}
function startBlastFires(p,radius,lasting){const ground=world.height(p.x,p.z,p.y-.6)??0;let fx=p.x,fz=p.z;const wall=floor>0?nearestWallLine(p.x,p.z):null,nearWall=wall&&wall.dist<1.6;
 if(nearWall){const side=Math.sign((pos.x-p.x)*wall.nx+(pos.z-p.z)*wall.nz)||1;fx=p.x+wall.nx*side*(1.6-wall.dist);fz=p.z+wall.nz*side*(1.6-wall.dist);lasting=false;}
 if(world.height(fx,fz,p.y-.6)!==null)igniteAt(new THREE.Vector3(fx,ground+.05,fz),{size:nearWall?.5:lasting?.75:.6,fuel:lasting?Infinity:nearWall?5+Math.random()*3:7+Math.random()*4});
 if(lasting)for(let i=0;i<1;i++){const a=Math.random()*Math.PI*2,d=radius*(.25+Math.random()*.35),x=p.x+Math.cos(a)*d,z=p.z+Math.sin(a)*d,h=world.height(x,z,p.y-.6);if(h!==null&&Math.abs(h-ground)<.6&&lineOfSight(p,new THREE.Vector3(x,h+.3,z))){const w2=nearestWallLine(x,z);if(!w2||w2.dist>1.6)igniteAt(new THREE.Vector3(x,h+.05,z),{size:.45+Math.random()*.2,fuel:Infinity});}}
 for(const item of world.items)if(!item.destroyed&&!item.burning&&Math.hypot(item.x-p.x,item.z-p.z)<radius*(lasting?.6:.35))igniteItem(item);
 for(const d of world.doors)if(!nearWall&&Math.hypot(d.center.x-p.x,d.center.z-p.z)<radius*.45&&Math.abs(d.base-ground)<2)igniteDoor(d);
 for(const e of enemies)if(e.alive&&e.model.position.distanceTo(p)<radius*.55)burnEnemy(e,4);
 if(pos.distanceTo(p)<radius*.3&&!shield.active)playerBurn=Math.max(playerBurn,1);
 fireAlert(p);}
function igniteAt(p,o){const f=fires.ignite(p,o);if(coop?.role==='host'&&f)emitNet('ignite',{p:p.toArray(),size:o.size,fuel:Number.isFinite(o.fuel)?o.fuel:-1});return f;}
function igniteItem(item){const f=fires.igniteItem(item);if(f&&coop?.role==='host')emitNet('ignite',{p:f.pos.toArray(),size:f.size,fuel:item.fuel});return f;}
function igniteDoor(d){const f=fires.igniteDoor(d);if(f&&coop?.role==='host')emitNet('ignite',{p:f.pos.toArray(),size:f.size,fuel:22});return f;}
function burnEnemy(e,time){if(!e.alive)return;const was=e.burning>0;e.burning=Math.max(e.burning,time);if(!e.flame||!fires.fires.includes(e.flame))e.flame=fires.ignite(e.model.position,{follow:e.model,fuel:e.burning+.6,size:e.boss?1.25:.75});else e.flame.fuel=Math.max(e.flame.fuel,e.burning+.6);if(!was)bearLine(e,'burning',{force:true});}
function barrelExplode(b){if(b.exploded)return;b.exploded=true;world.solids=world.solids.filter(s=>s!==b.body);const p=b.group.position.clone().add(new THREE.Vector3(0,.6,0));b.group.visible=false;explode(p,6,115,210,{by:'barrel'});}
function tracer(a,b,color,life){const distance=a.distanceTo(b),m=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,distance,5),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.8}));m.position.copy(a).lerp(b,.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.clone().sub(a).normalize());gameScene.add(m);projectiles.push({mesh:m,life,kind:'tracer'});}
function isScoped(){return scoped&&!!WEAPONS[weaponId].scope&&camera.fov<30;}
function fire(pulled=false){if(driving||elevatorRide||health<=0||shield.active||!networkReady||state!=='playing'||shotTime>0||reloadTime>0||switchTime>0)return false;const def=WEAPONS[weaponId];if(!def.auto&&!pulled)return false;const loaded=getMag();if(loaded<=0){reload();return false;}
 setMag(loaded-1);lastShotAt=elapsed;dirtySave=true;shotTime=def.interval;shake=Math.max(shake,def.shake*(isScoped()?.3:1));if(!def.flame||(flameTick=(flameTick+1)%3)===0)sound('shot-'+weaponId);hearNoise(pos,{rifle:70,smg:60,shotgun:75,sniper:100,flamethrower:18}[weaponId]||65);if(cityOn())cityGunfire();camera.getWorldDirection(v);level.updateMatrixWorld(true);weapon.updateMatrixWorld(true);const from=muzzleFlash.getWorldPosition(new THREE.Vector3());if(!def.flame)effects.flash(from,def.pellets>1?9:6,5,.045);
 if(coop?.role==='guest'){coop.send('fire',{dir:v.toArray(),weapon:weaponId,scoped:isScoped(),floor,epoch:guestEpoch});if(def.flame)flameVisual(from,v);else tracer(from,camera.position.clone().addScaledVector(v,30),0xffd588,.04);updateHUD();return true;}
 discharge(camera.position.clone(),v.clone(),weaponId,wallet.upgrades,from,isScoped());updateHUD();return true;}
const worldUp=new THREE.Vector3(0,1,0);
// Hitscan for every gun: pellets, spread, damage falloff, cover penetration (sniper) and breaching.
function discharge(origin,dir,id,upgrades,from,scope=false){const def=WEAPONS[id]||WEAPONS.rifle,power=1+(upgrades.damage||0)*.2;
 if(def.flame){flameStream(origin,dir,from,def,power);return;}
 const right=new THREE.Vector3().crossVectors(dir,worldUp);if(right.lengthSq()<.01)right.set(1,0,0);right.normalize();const up=new THREE.Vector3().crossVectors(right,dir).normalize(),struck=new Set();
 for(const [a,b]of pelletDirections(id,dir,Math.random,scope)){const d=dir.clone().addScaledVector(right,a).addScaledVector(up,b).normalize();ray.set(origin,d);ray.far=def.range;const hits=ray.intersectObjects(targets(),false);let pierce=def.pierce||0,end=origin.clone().addScaledVector(d,Math.min(def.range,70));
  for(const hit of hits){const fall=damageFalloff(id,hit.distance),e=hit.object.userData.enemy;
   if(e){if(def.pellets===1&&struck.has(e))continue;struck.add(e);damageEnemy(e,(hit.object.userData.headshot?def.head:def.damage)*fall*power,hit.point);end=hit.point;if(pierce-->0)continue;break;}
   if(cityHit(hit,def.damage*fall*power)){end=hit.point;break;}
   const surf=hit.object.userData.surface,normal=hit.face?hit.face.normal.clone().transformDirection(hit.object.matrixWorld):new THREE.Vector3(0,1,0);effects.impact(hit.point,normal,false,!surf);world.damageHit(hit,def.breach*fall);const b=hit.object.userData.barrel;if(b){b.hp-=def.breach;if(b.hp<=0)barrelExplode(b);}end=hit.point;
   if((surf?.kind==='glass'||surf?.kind==='door'||hit.object.userData.item)&&pierce-->0)continue;break;}
  reactToShot(origin,end);tracer(from,end,id==='sniper'?0xfff2c0:0xffd588,id==='sniper'?.14:.045);if(coop?.role==='host')emitNet('shot',{from:from.toArray(),to:end.toArray()});}
}
function flameStream(origin,dir,from,def,power){flameVisual(from,dir);reactToShot(origin,origin.clone().addScaledVector(dir,def.range));if(coop?.role==='host'&&(flameTick%2===0))emitNet('flame',{p:from.toArray(),d:dir.toArray()});
 for(const e of enemies){if(!e.alive)continue;const c=e.model.position.clone().add(new THREE.Vector3(0,1,0)),to=c.clone().sub(origin),dist=to.length();if(dist>def.range||to.normalize().dot(dir)<.93||!lineOfSight(origin,c))continue;damageEnemy(e,def.damage*power,null,true);burnEnemy(e,3.5);alertSquads(c,10);}
 ray.set(origin,dir);ray.far=def.range;const hit=ray.intersectObjects(world.targets,false)[0];
 if(hit){const item=hit.object.userData.item;if(item&&!item.burning&&item.flammable){item.heat=(item.heat||0)+.12;if(item.heat>=1)igniteItem(item);}const s=hit.object.userData.surface;if(s?.door){s.door.heat=(s.door.heat||0)+.08;if(s.door.heat>=1)igniteDoor(s.door);}if(Math.random()<.05){const h=world.height(hit.point.x,hit.point.z,hit.point.y-.4);if(h!==null&&Math.abs(h-hit.point.y)<1.6)igniteAt(new THREE.Vector3(hit.point.x,h+.05,hit.point.z),{size:.55,fuel:6+Math.random()*6});}}
 for(const b of barrels)if(!b.exploded){const to=b.group.position.clone().setY(.6).sub(origin),d=to.length();if(d<def.range&&to.normalize().dot(dir)>.94){b.hp-=3;if(b.hp<=0)barrelExplode(b);}}}
function flameVisual(from,dir){const s=new THREE.Sprite(fires.mats[Math.floor(Math.random()*3)]);s.position.copy(from);s.scale.setScalar(.2);gameScene.add(s);projectiles.push({mesh:s,shared:true,vel:dir.clone().multiplyScalar(12+Math.random()*3).add(new THREE.Vector3((Math.random()-.5)*1.3,(Math.random()-.3)*.9,(Math.random()-.5)*1.3)),life:.55,kind:'flame',age:0});}
function reload(){const def=WEAPONS[weaponId];if(reloadTime>0||switchTime>0||getMag()>=magazineFor(weaponId,wallet.upgrades))return;if(!inventory.ammo){notify('OUT OF AMMO · LOOT BEARS OR BUY SUPPLIES IN YOUR PACK');shotTime=.5;return;}reloadTime=def.reload;scoped=false;sound('reload');updateHUD();}
function throwGrenade(){if(driving||health<=0||shield.active||!networkReady||state!=='playing')return;if(!consumeGrenade(inventory)){notify('NO GRENADES · SEARCH THE ROOMS');return;}lastShotAt=elapsed;camera.getWorldDirection(v);if(coop?.role==='guest'){coop.send('grenade',{dir:v.toArray(),floor,epoch:guestEpoch});notify('GRENADE OUT · KEEP YOUR DISTANCE');updateHUD();return;}const m=new THREE.Mesh(new THREE.SphereGeometry(.1,10,8),mat(0x5b6750,.5,.6).clone());m.position.copy(pos).addScaledVector(v,.5);gameScene.add(m);projectiles.push({mesh:m,vel:v.clone().multiplyScalar(11).add(new THREE.Vector3(0,3,0)),life:1.65,kind:'grenade',stats:grenadeStats(wallet.upgrades)});notify('GRENADE OUT · KEEP YOUR DISTANCE',1);{const land=pos.clone().addScaledVector(v,7);for(const e of enemies)if(e.alive&&e.model.position.distanceTo(land)<10){bearLine(e,'grenade',{force:true});break;}}saveRun();updateHUD();}
function jump(){if(crouch||driving)return;if(health>0&&networkReady&&state==='playing'&&beginJump(motion))sound('step');}
function atExit(){return floor===0?world.atEntrance(pos):reachesNextFloor(floor,pos,feet,world.towers);}
function beginAscent(){if(coop?.role==='guest')return;if(transition>0||floor===100)return;if(coop&&(!partner||partner.health<=0||partner.floor!==floor||pos.distanceTo(new THREE.Vector3(...partner.p))>7)){notify('WAIT FOR MEW MEW ON THE STAIRS',.8);return;}advanceFloor();}
// Seamless hand-over: the tower you climb is rebuilt, identically, as the next floor's arrival
// tower. Position, view, momentum, nearby bears and dropped loot all carry across.
function advanceFloor(){
 if(floor===0){buildFloor(1,{...loadout(),health,armor,arrival:{entrance:true}});notify('PERIMETER BREACHED · FLOOR 1 · MAIN LOBBY',4);showRecap('THE STORY SO FAR');handlerSay([story.disguise==='worn'?'You are in the tower, and they still think you are one of them. Keep it that way.':'You are in the tower, Lion. Ninety nine floors to go. Climb.'],2);return;}
 const tower=world.towers.find(t=>t.role==='departure'),inside=p=>world.towerAt(p.x,p.z)?.tower===tower;
 const carry={alert:groups.some(g=>g.alert>0&&enemies.some(e=>e.alive&&e.group===g&&inside(e.model.position)))?8:0,enemies:enemies.filter(e=>e.alive&&inside(e.model.position)).map(e=>({x:e.model.position.x,z:e.model.position.z,ground:e.ground-STOREY,hp:e.hp,yaw:e.model.rotation.y}))};
 const keep=pickups.filter(p=>inside(p)&&(p.y||0)>1).map(({id,type,x,z,y,quantity,weapon})=>({id:'up-'+id,type,x,z,y:(y||0)-STOREY,quantity,...(weapon?{weapon}:{})}));
 buildFloor(floor+1,{...loadout(),health,armor,arrival:{tower:true,feet:feet-STOREY,velocity:motion.velocity,grounded:motion.grounded},carry,extraPickups:keep});sound('clear');
}
function interact(){if(health<=0||!networkReady||state!=='playing'||transition>0||elevatorRide)return;if(coop?.role!=='guest'&&storyInteract())return;if(cityOn()){if(driving){exitCar();return;}const car=world.vehicles.nearestEnterable(pos);if(car&&!car.wrecked&&!world.nearestDoor(pos)){enterCar(car);return;}}if(inElevator()){openElevator();return;}if(coop&&partner?.health<=0&&pos.distanceTo(new THREE.Vector3(...partner.p))<3){if(coop.role==='host'){emitNet('revive',{});reviveGrace=Date.now()+2000;}else coop.send('revive',{floor,epoch:guestEpoch});notify('PARTNER REVIVED');return;}if(coop?.role==='guest'){const d=world.nearestDoor(pos);coop.send(d?'door':'treasure',{door:world.doors.indexOf(d),floor,epoch:guestEpoch});return;}if(floor===100&&(!boss||!boss.alive)&&treasure&&pos.distanceTo(treasure.position)<2.6){finish(true);return;}const door=world.nearestDoor(pos);if(door){if(door.locked){world.toggleDoor(door);notify(door.base<0?'THE STAIRWELL BELOW IS SEALED · KEEP CLIMBING':'THIS DOOR OPENS ONCE YOU CLIMB THE STAIRS',2);return;}if(door.open&&Math.hypot(pos.x-door.center.x,pos.z-door.center.z)<1.4){notify('STEP CLEAR OF THE DOOR TO CLOSE IT');return;}world.toggleDoor(door,false,pos);}}
function chooseGoal(g){if(g.decoy&&elapsed<alarmUntil&&g.alert<=0){g.wait=10;return;}if(g.alert>0&&g.lastSeen){g.goal=g.lastSeen.clone();g.goal.y=world.height(g.goal.x,g.goal.z,g.goal.y-1.65)??0;}else if(g.stairs){const n=world.towers?.find(t=>t.role==='departure')?.nodes?.[1+Math.floor(Math.random()*6)];g.goal=n?new THREE.Vector3(n.x,n.y,n.z):g.goal;}else{const home=world.layout.rooms[g.room]||world.layout.rooms[0],rooms=floor===0?world.layout.rooms.filter(r=>Math.hypot(r.x-home.x,r.z-home.z)<55):world.layout.rooms,r=rooms[Math.floor(Math.random()*rooms.length)];g.goal=new THREE.Vector3(r.x,0,r.z);}g.goalKey++;g.wait=8+Math.random()*7;}
function moveActor(e,dx,dz){const p=e.model.position,old=p.clone();for(const [axis,delta]of [['x',dx],['z',dz]]){const x=axis==='x'?p.x+delta:p.x,z=axis==='z'?p.z+delta:p.z,h=world.height(x,z,e.ground);if(h!==null&&Math.abs(h-e.ground)<.38&&world.safeStep({x:p.x,z:p.z,feet:e.ground},{x,z},.32)&&!world.blocked(x,z,h,e.boss?.56:.32,e.boss?3.4:1.95)&&!playerAt(x,z,h,e.boss?.95:.66)&&!(floor===0&&world.vehicles?.blocks(x,z,.32))){p[axis]+=delta;e.ground=h;}}return Math.hypot(p.x-old.x,p.z-old.z);}
function playerAt(x,z,ground,r){if(health>0&&Math.hypot(x-pos.x,z-pos.z)<r&&Math.abs(ground-feet)<1.2)return true;if(partner&&partner.floor===floor&&partner.health>0){const q=partner.p;if(Math.hypot(x-q[0],z-q[2])<r&&Math.abs(ground-(q[1]-1.65))<1.2)return true;}return false;}
function bearAt(x,z,ground){for(const e of enemies){if(!e.alive)continue;const p=e.model.position;if(Math.hypot(x-p.x,z-p.z)<(e.boss?.95:.62)&&Math.abs(ground-e.ground)<1.2)return true;}return false;}
function updateEnemies(dt,time){
 alerted=false;for(const g of groups){const was=g.alert>0;g.alert=Math.max(0,g.alert-dt);if(was&&g.alert<=0)lostContact(g);g.wait-=dt;if(!g.goal||g.wait<=0)chooseGoal(g);g.chatter=(g.chatter??8)-dt;if(g.chatter<=0)groupChatter(g);}
 radioClock-=dt;if(radioClock<=0){radioClock=16+Math.random()*14;radioCheck();}
 for(const e of enemies){if(!e.alive)continue;if(e.burning>0){e.burning-=dt;damageEnemy(e,dt*9,null,true);if(!e.alive)continue;}const p=e.model.position;const aim=enemyTarget(e);const targetFeet=aim.y-1.65;e.stun=Math.max(0,e.stun-dt);e.aware=Math.max(0,(e.aware||0)-dt);e.notice-=dt;e.voiceTime=Math.max(0,e.voiceTime-dt);e.routeAge+=dt;e.fire-=dt;const distance=p.distanceTo(aim);
  if(e.notice<=0){e.notice=.23+Math.random()*.12;const eye=p.clone().add(new THREE.Vector3(0,e.boss?2.7:1.75,0));const wasSeen=e.seen,wasAlert=e.group.alert>0;e.seen=distance<((e.aware>0||e.group.alert>0)?(floor===0?120:64):(floor===0?40:24)*(crouch&&!firing?.6:1))&&lineOfSight(eye,aim);
   // Story: a supply truck waved through, a convincing uniform, or squads hurrying to a false alarm.
   if(e.seen&&!e.targetGuest){if(driving&&driving===truck&&story.truck==='inside')e.seen=false;else if(e.group.decoy&&distance>9)e.seen=false;else if(uniformFools(e,distance,.3))e.seen=false;}
   // Bears hear you close by through cover or a wall: running carries, ducking is nearly silent.
   if(!e.seen&&!e.targetGuest&&health>0&&!(e.aware>0)&&elapsed>(e.heardAt||0)){const hear=crouch?2.2:moveSpeed>6?9:moveSpeed>1?5:3;const walls=floor===0?1:wallCount(p,aim);if(distance<hear*(walls?.6:1)&&walls<2&&Math.abs(p.y-targetFeet)<2){e.heardAt=elapsed+8;e.aware=7;e.notice=.6;const g=e.group;g.lastSeen=aim.clone();g.goal=new THREE.Vector3(aim.x,targetFeet,aim.z);g.goalKey++;g.wait=3;e.model.rotation.y=Math.atan2(aim.x-p.x,aim.z-p.z);bearLine(e,'noise',{force:true});}}if(e.seen){e.group.alert=13;e.group.lastSeen=aim.clone();const targetRoom=world.navigation.nearest({x:aim.x,y:targetFeet,z:aim.z});if(e.group.targetRoom!==targetRoom||e.group.wait<1){e.group.targetRoom=targetRoom;e.group.goal=new THREE.Vector3(aim.x,targetFeet,aim.z);e.group.goalKey++;e.group.wait=3;}if(!wasSeen&&e.voiceTime<=0){e.voiceTime=7;if(!wasAlert)reportContact(e);else bearLine(e,e.boss?'gogo':'contact');}}}
  if(e.seen)alerted=true;e.model.visible=distance<(floor===0?110:38);if(e.stun>0){e.model.rotation.z=Math.sin(time*12)*.035;continue;}e.model.rotation.z=0;world.autoDoors(p);
  let dx=0,dz=0;const speed=e.group.alert>0||e.group.decoy?e.speed:1.6+e.phase*.06;
  if(e.seen&&distance<8&&Math.abs(p.y-targetFeet)<1){const angle=Math.atan2(aim.x-p.x,aim.z-p.z);dx=Math.cos(angle)*e.strafe*dt*1.5;dz=-Math.sin(angle)*e.strafe*dt*1.5;e.path=[];}
  else{if(e.goalKey!==e.group.goalKey||!e.path.length||e.stuck>1.2){const route=world.navigation.route({x:p.x,y:e.ground,z:p.z},e.group.goal);if(route.length&&Math.hypot(route[0].x-p.x,route[0].z-p.z)<1)route.shift();e.path=route.map(n=>({x:n.x,y:n.y,z:n.z}));if(route.length){e.path.push({x:e.group.goal.x+(e.id.endsWith('0')?-.4:.4),y:e.group.goal.y,z:e.group.goal.z});}e.goalKey=e.group.goalKey;e.routeAge=0;e.stuck=0;}
   while(e.path.length&&Math.hypot(p.x-e.path[0].x,p.z-e.path[0].z)<.4)e.path.shift();const target=e.path[0];if(target){const len=Math.hypot(target.x-p.x,target.z-p.z);dx=(target.x-p.x)/len*Math.min(speed*dt,len);dz=(target.z-p.z)/len*Math.min(speed*dt,len);}}
  if(e.group.stationary){dx=dz=0;e.path=[];}const moved=moveActor(e,dx,dz);if(moved<.002&&(Math.abs(dx)+Math.abs(dz)>.01))e.stuck+=dt;else e.stuck=0;
  // Small separation keeps a patrol's members distinct while sharing a route.
  for(const other of enemies){if(other===e||!other.alive||Math.abs(other.ground-e.ground)>.6)continue;const sx=p.x-other.model.position.x,sz=p.z-other.model.position.z,len=Math.hypot(sx,sz);if(len>.01&&len<.72)moveActor(e,sx/len*dt*.5,sz/len*dt*.5);}
  if(e.seen)e.model.rotation.y=Math.atan2(aim.x-p.x,aim.z-p.z);else if(moved>.001)e.model.rotation.y=Math.atan2(dx,dz);
  pushOutOfWalls(e,dt);e.pace+=moved*5;e.model.position.y=e.ground+(moved>.001?Math.abs(Math.sin(e.pace))*.045:0)+(world.towerAt?.(p.x,p.z)?.07:0);e.model.rotation.x=moved>.001?.06:0;
  const swing=moved>.001?(e.group.alert>0?.72:.35):.03;if(e.model.userData.legs)e.model.userData.legs.forEach((l,i)=>l.rotation.x=Math.sin(e.pace+i*Math.PI)*swing);if(e.model.userData.arms)e.model.userData.arms.forEach((a,i)=>a.rotation.x=-.45+Math.sin(e.pace+i*Math.PI)*swing*.35);
  if(e.seen&&e.fire<=0){if(!e.burst)e.burst=e.boss?1:config.burst;enemyShoot(e);e.burst--;e.fire=e.burst>0?.115:e.boss?.95:config.fireInterval+Math.random()*.3;}if(distance<1.3&&!(story.disguise==='worn'&&e.group.alert<=0)){if(e.targetGuest)emitNet('damage',{amount:dt*4});else takeDamage(dt*4,false,{kind:'bear',by:e,at:e.model.position.clone().setY(e.model.position.y+1)});}
 }
}
function enemyShoot(e){const aim=enemyTarget(e);const from=e.model.position.clone().add(new THREE.Vector3(0,e.boss?2.4:1.3,0));if(!lineOfSight(from,aim))return;fieldAudio.gunshot(from,e.boss);const range=aim.distanceTo(from),spread=.34+range*.022,dir=aim.clone().sub(from).add(new THREE.Vector3((Math.random()-.5)*spread,(Math.random()-.5)*(.3+range*.012),(Math.random()-.5)*spread)).normalize();const m=new THREE.Mesh(new THREE.SphereGeometry(e.boss?.17:.045,e.boss?10:6,6),new THREE.MeshBasicMaterial({color:e.boss?0xff8844:0xffbf5b}));m.position.copy(from).addScaledVector(dir,.6);gameScene.add(m);projectiles.push({mesh:m,vel:dir.multiplyScalar(e.boss?12:34),life:5,kind:e.boss?'boss':'bullet',damage:config.damage,shooter:e});logReplay('shot',{from:from.clone(),boss:e.boss});effects.flash(from,6,6,.1);if(coop?.role==='host')emitNet('bullet',{p:from.toArray(),vel:dir.toArray(),boss:e.boss});}
function updateProjectiles(dt){for(let i=projectiles.length-1;i>=0;i--){const p=projectiles[i];p.life-=dt;let remove=p.life<=0;
 if(p.kind==='grenade'){p.vel.y-=dt*9.8;const old=p.mesh.position.clone(),step=p.vel.length()*dt;ray.set(old,p.vel.clone().normalize());ray.far=step+.1;const hit=ray.intersectObjects(world.targets,false)[0];if(hit){const n=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);p.mesh.position.copy(hit.point).addScaledVector(n,.12);p.vel.reflect(n).multiplyScalar(.5);sound('step');}else p.mesh.position.addScaledVector(p.vel,dt);p.mesh.rotation.x+=dt*5;if(remove){const stats=p.stats||grenadeStats();explode(p.mesh.position.clone(),stats.radius,stats.power,stats.breach,{by:'grenade'});}}
 else if(p.kind==='flame'){p.age+=dt;p.vel.multiplyScalar(Math.exp(-dt*2.4));p.vel.y+=dt*1.6;const old=p.mesh.position.clone(),step=p.vel.length()*dt;ray.set(old,p.vel.clone().normalize());ray.far=step+.05;const hit=ray.intersectObjects(world.targets,false)[0];if(hit){p.mesh.position.copy(hit.point);p.vel.multiplyScalar(.15);}else p.mesh.position.addScaledVector(p.vel,dt);p.mesh.scale.setScalar(.2+p.age*2.4*(p.life>.12?1:p.life/.12));}
 else if(p.kind==='bullet'||p.kind==='boss'){const old=p.mesh.position.clone(),step=p.vel.length()*dt;ray.set(old,p.vel.clone().normalize());ray.far=step;const hit=ray.intersectObjects(cityOn()?[...world.targets,...world.vehicles.hitboxes()]:world.targets,false)[0];hit?.object.userData.car?.damage(p.kind==='boss'?40:5);let travelled=step;if(hit){travelled=hit.distance;p.mesh.position.copy(hit.point);remove=true;if(p.kind==='boss')explode(hit.point,3.2,55,210,{lasting:false,by:'gogo'});else{effects.impact(hit.point,hit.face.normal.clone().transformDirection(hit.object.matrixWorld),false,!hit.object.userData.surface);world.damageHit(hit,8);}}else p.mesh.position.addScaledVector(p.vel,dt);
  const segment=p.mesh.position.clone().sub(old),len2=segment.lengthSq(),t=len2?THREE.MathUtils.clamp(pos.clone().sub(old).dot(segment)/len2,0,1):0,closest=old.clone().addScaledVector(segment,t);if(closest.distanceTo(pos)<(p.kind==='boss'?.65:.4)){if(p.kind==='boss'&&!remove)explode(closest,3.2,55,210,{lasting:false,by:'gogo'});else if(p.kind==='bullet')takeDamage(p.damage,false,{kind:'bullet',by:p.shooter,at:closest.clone()});remove=true;}
 }
 if(coop?.role==='host'&&partner?.health>0&&(p.kind==='bullet'||p.kind==='boss')){const target=new THREE.Vector3(...partner.p),delta=p.vel.clone().multiplyScalar(-dt),start=p.mesh.position.clone().add(delta),seg=p.mesh.position.clone().sub(start),t=THREE.MathUtils.clamp(target.clone().sub(start).dot(seg)/(seg.lengthSq()||1),0,1);if(start.addScaledVector(seg,t).distanceTo(target)<.5){if(p.kind==='boss')explode(p.mesh.position.clone(),3.2,55,210,{lasting:false,by:'gogo'});else emitNet('damage',{amount:p.damage});remove=true;}}if(p.mesh.position.y< -30)remove=true;if(remove){gameScene.remove(p.mesh);if(!p.shared){p.mesh.geometry.dispose();p.mesh.material.dispose();}projectiles.splice(i,1);}}
}
function movePlayer(dt,time){if(health<=0){keys.clear();firing=false;}
 // Touch: a sideways push on the move stick turns you.
 if(TOUCH&&touchUI?.stick.active&&health>0)yaw+=stickTurn(touchUI.stick.x)*dt*(camera.fov<30?.3:1);
 // Duck: a 0.85 m body fits through low breaches and under desks and tables. Standing back up needs headroom.
 if(crouchHeld&&!crouch&&motion.grounded)crouch=true;else if(!crouchHeld&&crouch&&!world.blocked(pos.x,pos.z,feet+.02,.3,1.8))crouch=false;const bodyHeight=crouch?.85:1.8;
 const forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0),right=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0),speed=(crouch?2.2:keys.has('ShiftLeft')||keys.has('ShiftRight')?7:4.6)*(isScoped()?.45:1)*dt,len=Math.hypot(forward,right)||1,dx=(-Math.sin(yaw)*forward+Math.cos(yaw)*right)/len*speed,dz=(-Math.cos(yaw)*forward-Math.sin(yaw)*right)/len*speed;
 const push=cityBump(dx,dz,dt);moveSpeed=Math.hypot(dx,dz)/Math.max(dt,1e-4);
 for(const [axis,delta]of [['x',dx*push],['z',dz*push]]){const x=axis==='x'?pos.x+delta:pos.x,z=axis==='z'?pos.z+delta:pos.z,h=world.playerGround(x,z,feet),bodyFeet=motion.grounded&&h!==null&&h-feet<.35?Math.max(feet,h):feet;if((!motion.grounded||h===null||h-feet<.35)&&world.safeStep({x:pos.x,z:pos.z,feet},{x,z},.32)&&!world.blocked(x,z,bodyFeet,.32,bodyHeight)&&!bearAt(x,z,bodyFeet)&&!elevatorRide&&!(cityOn()&&world.vehicles.blocks(x,z,.32)))pos[axis]+=delta;}
 const ground=world.playerGround(pos.x,pos.z,feet);const fallDamage=advanceVertical(motion,dt,ground,world.ceilingAt(pos.x,pos.z,feet));feet=motion.feet;if(fallDamage)takeDamage(fallDamage,false,{kind:'fall'});if(feet< -15)takeDamage(100,false,{kind:'fall'});eyeHeight=THREE.MathUtils.damp(eyeHeight,crouch?.78:1.65,14,dt);pos.y=feet+eyeHeight;
 const moving=forward||right;steps+=moving&&motion.grounded?dt*(crouch?.6:1):0;if(steps>(keys.has('ShiftLeft')&&!crouch?.27:.43)){steps=0;const r=world.roomAt(pos.x,pos.z);fieldAudio.footstep(floor===0?'pavement':world.towerAt?.(pos.x,pos.z)?'stairs':r?.kind==='hall'?'tile':['gym','training','armory'].includes(r?.type)?'rubber':['library','executive','lounge','meeting','auditorium'].includes(r?.type)?'carpet':world.layout.department.flooring||'tile',keys.has('ShiftLeft')&&!crouch);}camera.position.x=pos.x;camera.position.z=pos.z;camera.position.y=THREE.MathUtils.damp(camera.position.y,pos.y+(moving&&motion.grounded?Math.sin(time*12)*.025:0),20,dt);camera.rotation.set(pitch,yaw,0);camera.rotation.x+=(Math.random()-.5)*shake;camera.rotation.z+=(Math.random()-.5)*shake*.3;shake*=Math.exp(-dt*9);
 const def=WEAPONS[weaponId],rt=reloadTime>0?Math.sin(reloadTime/def.reload*Math.PI):0,st=switchTime>0?Math.sin(switchTime/.35*Math.PI):0;weapon.position.y=(moving&&motion.grounded?Math.sin(time*12)*.015:0)-rt*.35-st*.32;weapon.rotation.z=rt*-.4;weapon.position.z=-.18+(shotTime>def.interval*.55?(shotTime-def.interval*.55)*(def.pellets>1||weaponId==='sniper'?.5:.8):0);muzzleFlash.visible=!def.flame&&shotTime>def.interval*.7;weaponLight.intensity=def.flame&&firing&&getMag()>0?5+Math.random()*3:muzzleFlash.visible?8:0;weaponLight.color.setHex(def.flame?0xff8a3a:0xffc377);
 const wantScope=scoped&&def.scope&&reloadTime<=0&&switchTime<=0;camera.fov=THREE.MathUtils.damp(camera.fov,wantScope?18:66,14,dt);camera.updateProjectionMatrix();weapon.visible=camera.fov>34;show('scope',camera.fov<30);$('crosshair').style.opacity=camera.fov<30?0:1;
}
function update(dt,time){if(coop&&(!networkReady||(coop.role==='host'&&partner?.epoch!==worldEpoch)))return;tickShield(shield,dt);updatePartner(dt,time);elapsed+=dt;world.update(dt,pos,enemies.filter(e=>e.alive).map(e=>e.model.position));shotTime=Math.max(0,shotTime-dt);switchTime=Math.max(0,switchTime-dt);damageSoundTime=Math.max(0,damageSoundTime-dt);if(reloadTime>0){reloadTime=Math.max(0,reloadTime-dt);if(reloadTime===0){setMag(reloadWeapon(inventory,weaponId,getMag(),wallet.upgrades));saveRun();sound('reload');updateHUD();}}
 fieldAudio.setListener(camera.position,yaw);fieldAudio.update(dt);runTalk();
 if(updateElevator(dt))return;
 const startFloor=floor;if(state==='playing'){if(driving)driveCar(dt,time);else movePlayer(dt,time);}if(health>0&&!driving&&atExit())beginAscent();if(floor!==startFloor)return;if(firing||trigger){if(fire(trigger))trigger=false;else if(!firing)trigger=false;}if(coop?.role!=='guest')updateEnemies(dt,time);
 updateFires(dt);recordReplay(dt);updateCity(dt,time);updateStory(dt,time);autoHeal();
 if(floor===0){const alarm=groups.some(g=>g.alert>0);let best=null,d=Infinity;for(const [x,z]of world.layout.speakers){const dd=Math.hypot(x-pos.x,z-pos.z);if(dd<d){d=dd;best={x,y:5.8,z};}}fieldAudio.siren(best,alarm);}
 if(state==='ended')return;if(coop?.role!=='guest')updateProjectiles(dt);else updateGuestEffects(dt);if(state==='ended')return;
 for(let i=corpses.length-1;i>=0;i--){const c=corpses[i];c.t+=dt;const k=Math.min(1,c.t*1.9);c.e.model.rotation.y=c.yaw0+(c.yaw-c.yaw0)*Math.min(1,c.t*6);c.e.model.rotation.x=-c.tilt*k;c.e.model.rotation.z=0;c.e.model.position.y=c.e.ground+.19*(c.tilt/(Math.PI/2))*k;if(c.e.model.userData.legs)c.e.model.userData.legs.forEach((l,j)=>l.rotation.z=(j?1:-1)*Math.min(.5,c.t));if(c.t>18){c.e.model.visible=false;corpses.splice(i,1);}}
 for(let i=pickups.length-1;i>=0;i--){const p=pickups[i];p.group.rotation.y=time*.65;p.group.position.y=(p.y||0)+.35+Math.sin(time*2)*.05;if(health>0&&Math.hypot(p.x-pos.x,p.z-pos.z)<1.25&&Math.abs(feet-(p.y||0))<.6&&elapsed>=(p.availableAt||0)){if(coop?.role==='guest'){if(!coop.pending.some(a=>a.kind==='loot'&&a.id===p.id))coop.send('loot',{id:p.id,floor,epoch:guestEpoch});continue;}if(p.type==='weapon'){const kind=WEAPONS[p.weapon]?p.weapon:'smg';collected.add(p.id);p.group.visible=false;pickups.splice(i,1);if(!weapons.includes(kind)){weapons=WEAPON_ORDER.filter(w=>w===kind||weapons.includes(w));setMag(magazineFor(kind,wallet.upgrades),kind);notify('NEW WEAPON · '+WEAPONS[kind].name.toUpperCase()+' · PRESS '+WEAPONS[kind].key,4);sound('clear');}else{const got=collectItem(inventory,'ammo',24,wallet.upgrades);notify('DUPLICATE '+WEAPONS[kind].short+' · STRIPPED FOR '+got+' ROUNDS',3);}saveRun();updateHUD();continue;}const added=p.type==='coins'?p.quantity:p.type==='armor'?Math.max(0,Math.min(p.quantity,Math.floor(100-armor))):collectItem(inventory,p.type,p.quantity,wallet.upgrades);if(added){if(p.type==='coins')wallet.coins+=added;if(p.type==='armor')armor=Math.min(100,armor+added);p.quantity-=added;notify('+'+added+' '+p.type.toUpperCase()+(p.type==='coins'?' · TAB TO BUY UPGRADES':' STORED'));sound('clear');if(!p.quantity){collected.add(p.id);p.group.visible=false;pickups.splice(i,1);}saveRun();updateHUD();}else notify(p.type==='armor'?'ARMOR FULL':'BACKPACK FULL · TAB TO USE, DROP, OR UPGRADE',.5);}}
 ambienceClock-=dt;if(ambienceClock<=0){ambienceClock=.2;let wind=floor===0?.55:0,pan=0;if(floor>0)for(const s of world.surfaces)if(s.kind==='glass'){const broken=s.cells.filter(c=>c.hp<=0);for(const c of broken){const d=Math.hypot(pos.x-c.x,pos.z-c.z),strength=Math.max(0,1-d/10)*.75;if(strength>wind){wind=strength;pan=THREE.MathUtils.clamp(((c.x-pos.x)*Math.cos(yaw)-(c.z-pos.z)*Math.sin(yaw))/10,-1,1);}}}fieldAudio.ambience(wind,pan,floor===0);}
 radioTime=Math.max(0,radioTime-dt);$('radio-caption').style.opacity=radioTime>0?1:0;
 let prompt=storyPrompt()||carPrompt();if(prompt){}else if(floor===0&&!world.blastDoor.open&&Math.hypot(pos.x,pos.z-16)<7)prompt=`BLAST DOORS SEALED · DESTROY ${world.generatorsLeft()} MORE GENERATOR${world.generatorsLeft()>1?'S':''}`;else if(elevatorRide)prompt='EXPRESS ELEVATOR · RIDING TO FLOOR '+elevatorRide.target;else if(inElevator()&&health>0)prompt=floor>=100?'TOP FLOOR · THE ELEVATOR GOES NO HIGHER':'[ E ]  ELEVATOR · 100 COINS PER FLOOR';else if(coop&&health<=0)prompt='DOWNED · YOUR PARTNER CAN REVIVE YOU WITH E';else if(coop&&partner?.health<=0&&pos.distanceTo(new THREE.Vector3(...partner.p))<3)prompt='[ E ] REVIVE YOUR PARTNER';else if(atExit())prompt=floor===0?'ENTERING GOGO TOWER':'CLIMBING TO FLOOR '+(floor+1);else if(floor===100&&(!boss||!boss.alive)&&treasure&&pos.distanceTo(treasure.position)<2.6)prompt='[ E ]  STEAL THE TREASURE OF DOOM';else{const d=world.nearestDoor(pos);if(d)prompt=d.locked?(d.base<0?'SEALED STAIR DOOR':'LOCKED · KEEP CLIMBING THE STAIRS'):'[ E ]  '+(d.open?'CLOSE DOOR':d.autoClose?'OPEN STAIR DOOR':'OPEN DOOR · OR BREACH IT');if(!prompt&&playerBurn>0)prompt='YOU ARE ON FIRE · KEEP MOVING';}$('prompt').textContent=prompt;
 if(treasure){treasure.userData.gem.rotation.y=time;treasure.userData.gem.position.y=.82+Math.sin(time*2)*.1;}if(treasureLabel)treasureLabel.lookAt(camera.position.x,treasureLabel.position.y,camera.position.z);
 effects.update(dt);damageAlpha=Math.max(0,damageAlpha-dt*1.6);$('damage-flash').style.opacity=damageAlpha;damageTextTime=Math.max(0,damageTextTime-dt);$('damage-number').style.opacity=Math.min(1,damageTextTime*3);hitTime=Math.max(0,hitTime-dt);$('hitmarker').style.opacity=hitTime>0?1:0;noticeTime=Math.max(0,noticeTime-dt);if(!noticeTime)$('notification').style.opacity=0;
 uiClock-=dt;if(uiClock<=0){uiClock=.2;updateHUD();}mapClock-=dt;if(mapClock<=0){mapClock=.15;{const radius=radarRadius(wallet.upgrades)*(floor===0?2.5:1),bears=enemies.filter(e=>e.alive&&(e.seen||Math.hypot(e.model.position.x-pos.x,e.model.position.z-pos.z)<radius||(floor===0&&story.blueprints&&insideBaseWalls(e.model.position.x,e.model.position.z)))).map(e=>({x:e.model.position.x,y:e.model.position.y,z:e.model.position.z,seen:e.seen,boss:e.boss,alert:e.group.alert>0}));world.drawMap(mapContext,pos,yaw,bears,{radius,expanded:$('map-wrap').classList.contains('expanded'),time:elapsed,...(cityOn()?{wanted,cars:world.vehicles.cars.filter(c=>c.group.visible).map(c=>({x:c.x,z:c.z})),contacts:Object.entries(contacts).filter(([k])=>!story.leads[k]&&!story.lost.includes(k)).map(([k,id])=>{const b=world.cityPlan.buildings.find(x=>x.id===id);return{x:b.x,z:b.z,label:LEADS[k].contact};}),truck:truck&&!truck.wrecked&&story.truck!=='used'?{x:truck.x,z:truck.z}:null}:{})});}}saveClock-=dt;if(dirtySave&&saveClock<=0){saveClock=.5;saveRun();}
}
// ---------- Fire ----------
function updateFires(dt){
 const guest=coop?.role==='guest';
 fires.update(dt,guest?{player:{pos,feet}}:{world,enemies,barrels,player:{pos,feet},
  heatPlayer:(dps,dt)=>{if(shield.active)return;playerHeat+=dt*2;if(playerHeat>1)playerBurn=Math.max(playerBurn,1.2);takeDamage(dps*dt*.5,true,{kind:'fire'});},
  heatEnemy:(e,dps,dt)=>{damageEnemy(e,dps*dt,null,true);burnEnemy(e,3);},
  heatBarrel:b=>barrelExplode(b),wallBetween,
  onIgnite:f=>{if(coop?.role==='host')emitNet('ignite',{p:f.pos.toArray(),size:f.size,fuel:Number.isFinite(f.fuel)?f.fuel:-1});fireAlert(f.pos);}});
 playerHeat=Math.max(0,playerHeat-dt);if(playerBurn>0){playerBurn=Math.max(0,playerBurn-dt*(keys.size?1.6:1));takeDamage(dt*4,true,{kind:'fire'});}
 if(coop?.role==='host'&&partner?.health>0&&partner.floor===floor){const q=new THREE.Vector3(...partner.p);for(const f of fires.fires)if(!f.follow&&Math.hypot(q.x-f.pos.x,q.z-f.pos.z)<.5+f.size*.55&&Math.abs(q.y-1.65-f.pos.y)<1.4){partnerHeat+=dt*12*f.size;}if(partnerHeat>2){emitNet('damage',{amount:partnerHeat});partnerHeat=0;}}
 const near=fires.nearest(pos);fieldAudio.fireLevel(near?{x:near.fire.pos.x,y:near.fire.pos.y+.6,z:near.fire.pos.z}:null,near?Math.min(1,near.fire.size*1.6/(1+near.distance*.35)):0);
}
function fireAlert(p){if(elapsed<fireTalkClock)return;const e=enemies.filter(e=>e.alive&&e.model.position.distanceTo(p)<12).sort((a,b)=>a.model.position.distanceTo(p)-b.model.position.distanceTo(p))[0];if(!e)return;fireTalkClock=elapsed+9;bearLine(e,'fire');if(elapsed>radioFireClock){radioFireClock=elapsed+35;queue(1.8,()=>radio(e.group,fillLine(lines.pick('rfire',RADIO_FIRE),{me:e.group.callsign,room:roomName(p),floor})));}}
// ---------- Bear dialogue director ----------
// Speech is spatial: voices come from each bear, are muffled by walls between you, and patrol
// radios replay walkie-talkie traffic from other squads.
function roomName(p){if(floor===0)return zoneAt(p.x,p.z).toLowerCase();const r=world?.roomAt?.(p.x,p.z);if(!r)return'stairwell';return r.kind==='hall'?'corridor':(ROOM_NAMES[r.type]||'office').toLowerCase();}
function members(g){return enemies.filter(e=>e.alive&&e.group===g);}
function speaker(e){const i=members(e.group).indexOf(e);return{id:e.id,name:e.boss?'GOGO':(e.group.callsign||'BEAR').toUpperCase()+' '+(i>=0?i+1:''),boss:e.boss,pitch:e.pitch,pos:()=>e.alive||e.model.parent?e.model.position.clone().setY(e.model.position.y+(e.boss?2.4:1.5)):null};}
function queue(delay,run){talkQueue.push({at:elapsed+delay,run});}
function runTalk(){if(!talkQueue.length)return;const due=talkQueue.filter(t=>t.at<=elapsed);if(!due.length)return;talkQueue=talkQueue.filter(t=>t.at>elapsed);for(const t of due)t.run();}
function say(e,text,opts={}){if(!e||(!e.alive&&!opts.dying))return 0;if(!opts.force&&elapsed<e.talkUntil)return 0;const dur=fieldAudio.say(text,{speaker:speaker(e),clip:CLIP_FOR[text]})||0;e.talkUntil=elapsed+dur+.3;return dur;}
function bearLine(e,kind,opts={}){if(!e)return 0;if(e.boss&&kind!=='down'&&kind!=='hit'&&kind!=='burning')kind='gogo';return say(e,lines.pick(kind,LINES[kind]),{...opts,dying:kind==='down'});}
// Walkie-talkie: the caller talks in person; every other squad's radio carrier replays it.
function radio(g,text,from=null){const caller=from||members(g)[0];if(!caller)return 0;const dur=fieldAudio.say(text,{speaker:speaker(caller),clip:null})||1.5;caller.talkUntil=elapsed+dur+.2;
 const heardDirect=fieldAudio.distance(caller.model.position)<14;
 const carriers=groups.filter(o=>o!==g).map(o=>members(o)[0]).filter(Boolean).sort((a,b)=>a.model.position.distanceTo(pos)-b.model.position.distanceTo(pos)).slice(0,2);
 carriers.forEach((r,k)=>{if(heardDirect&&k>0)return;fieldAudio.say(text,{speaker:{...speaker(caller),name:(g.callsign||'BEAR').toUpperCase()},radio:true,radioPos:()=>r.alive?r.model.position.clone().setY(r.model.position.y+1.3):null,at:.05+k*.03});});
 return dur;}
function groupChatter(g){const m=members(g);g.chatter=g.alert>0?5+Math.random()*4:13+Math.random()*12;if(!m.length)return;const near=m.filter(e=>e.model.position.distanceTo(pos)<34);if(!near.length)return;
 if(g.id==='boss'){if(g.alert>0)bearLine(m[0],'gogo');return;}
 if(g.alert>0){bearLine(near[Math.floor(Math.random()*near.length)],Math.random()<.65?'flank':'search');return;}
 if(m.length>=2&&Math.random()<.65){const [a,b]=lines.pick('chat',CHATTER),first=near[0],second=m.find(e=>e!==first);const d=say(first,a);if(d&&second)queue(d+.35,()=>say(second,b));}
 else bearLine(near[0],'search');}
function radioCheck(){const live=groups.filter(g=>members(g).length&&g.id!=='boss'&&g.alert<=0);if(live.length<2)return;const a=live[Math.floor(Math.random()*live.length)],b=live.filter(g=>g!==a)[Math.floor(Math.random()*(live.length-1))];const [call,reply]=lines.pick('rc',RADIO_CHECKS),bear=members(b)[0];const v={me:a.callsign,you:b.callsign,room:roomName(bear.model.position),floor};const d=radio(a,fillLine(call,v));queue(d+.7,()=>{if(members(b).length)radio(b,fillLine(reply,v));});}
function reportContact(e){const g=e.group;bearLine(e,e.boss?'gogo':'contact',{force:true});if(e.boss)return;const room=roomName(pos);queue(1.4,()=>{if(!e.alive)return;const d=radio(g,fillLine(lines.pick('rcontact',RADIO_CONTACT),{me:g.callsign,room,floor}),e);
 // One or two nearby squads acknowledge and move to help.
 const helpers=groups.filter(o=>o!==g&&o.id!=='boss'&&members(o).length&&o.alert<=0).map(o=>({o,d:members(o)[0].model.position.distanceTo(pos)})).filter(h=>h.d<36).sort((a,b)=>a.d-b.d).slice(0,2);
 helpers.forEach((h,k)=>queue(d+.5+k*1.6,()=>{if(!members(h.o).length)return;radio(h.o,fillLine(lines.pick('rack',RADIO_ACK),{me:h.o.callsign,room}));h.o.alert=10;h.o.lastSeen=pos.clone();h.o.goal=new THREE.Vector3(pos.x,feet,pos.z);h.o.goalKey++;h.o.wait=5;}));});}
function lostContact(g){const m=members(g);if(!m.length||g.id==='boss')return;bearLine(m[0],'lost');if(Math.random()<.5)queue(2.5,()=>{if(members(g).length&&g.alert<=0)radio(g,fillLine(lines.pick('rlost',RADIO_LOST),{me:g.callsign}));});}
function patrolLost(g){if(!g||g.id==='boss')return;queue(6+Math.random()*5,()=>{const other=groups.filter(o=>o!==g&&o.id!=='boss'&&members(o).length);if(!other.length)return;const c=other[Math.floor(Math.random()*other.length)];radio(c,fillLine(lines.pick('rmissing',RADIO_MISSING),{me:c.callsign,you:g.callsign,room:roomName(pos)}));});}
// Wall muffling: count wall sections and closed doors between the listener and a sound.
function occlusion(p){if(!world||floor===0||!world.navigation?.occ)return 0;const occ=world.navigation.occ,a=camera.position,dx=p.x-a.x,dz=p.z-a.z,dist=Math.hypot(dx,dz),steps=Math.ceil(dist/.2);let walls=0,inWall=false;for(let s=1;s<steps;s++){const t=s/steps,i=gridIndex(a.x+dx*t,a.z+dz*t);const wall=i>=0&&occ[i]===1;if(wall&&!inWall)walls++;inWall=wall;}
 for(const d of world.doors){if(d.angle>.6||d.cells.every(c=>c.hp<=0))continue;const along=d.edge.axis==='x',x1=d.center.x-(along?1.2:0),z1=d.center.z-(along?0:1.2),x2=d.center.x+(along?1.2:0),z2=d.center.z+(along?0:1.2);if(segmentsCross(a.x,a.z,p.x,p.z,x1,z1,x2,z2))walls++;}
 const ta=world.towerAt?.(a.x,a.z),tb=world.towerAt?.(p.x,p.z);if((ta||tb)&&ta?.tower!==tb?.tower)walls=Math.max(walls,1);if(Math.abs((p.y??a.y)-a.y)>4)walls++;return Math.min(3,walls);}
function wallBetween(a,b){if(!world?.navigation?.occ||floor===0)return false;const occ=world.navigation.occ,dx=b.x-a.x,dz=b.z-a.z,steps=Math.ceil(Math.hypot(dx,dz)/.2);for(let s=1;s<steps;s++){const i=gridIndex(a.x+dx*s/steps,a.z+dz*s/steps);if(i>=0&&occ[i]===1)return true;}return false;}
function segmentsCross(ax,az,bx,bz,cx,cz,dx,dz){const d=(bx-ax)*(dz-cz)-(bz-az)*(dx-cx);if(Math.abs(d)<1e-9)return false;const u=((cx-ax)*(dz-cz)-(cz-az)*(dx-cx))/d,v=((cx-ax)*(bz-az)-(cz-az)*(bx-ax))/d;return u>0&&u<1&&v>=0&&v<=1;}
fieldAudio.setOcclusion(occlusion);
window.addEventListener('keydown',e=>{if(state==='replay'){if(['Space','Escape','Enter'].includes(e.code)){e.preventDefault();stopReplay();}return;}
 if(e.code==='Tab'&&['playing','inventory'].includes(state)){e.preventDefault();if(!e.repeat)openBag();return;}
 if(state==='talk'){if(e.code==='Escape'||e.code==='KeyE'){closeTalk();return;}const m=e.code.match(/^Digit([1-9])$/);if(m){const b=$('talk-options').children[+m[1]-1];if(b&&!b.disabled)b.click();}return;}
 if(state!=='playing'){if(e.code==='Escape'&&state==='elevator'){closeElevator();return;}if(e.code==='Escape'&&state==='gallery')mainMenu();else if(state==='inventory'){if(e.code==='Escape')resume();else if(!e.repeat&&e.code==='KeyH')drinkPotion();else if(!e.repeat&&e.code==='KeyG'){resume();throwGrenade();}}return;}
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();keys.add(e.code);if(e.repeat)return;
 if(e.code==='KeyC')crouchHeld=true;if(e.code==='KeyF'&&health>0){toggleShield(shield);updateHUD();}if(e.code==='KeyR')reload();if(e.code==='KeyG')throwGrenade();if(e.code==='KeyH'){if(driving)carAudio.horn(driving,true);else drinkPotion();}if(e.code==='Space')jump();if(e.code==='KeyE')interact();if(e.code==='KeyM')$('map-wrap').classList.toggle('expanded');if(e.code==='Escape')pause();
 const slot=WEAPON_ORDER.find(w=>e.code==='Digit'+WEAPONS[w].key);if(slot)selectWeapon(slot);if(e.code==='KeyQ')selectWeapon(lastWeapon);
});
window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='KeyH'&&driving)carAudio.horn(driving,false);if(e.code==='KeyC')crouchHeld=false;});window.addEventListener('mousedown',e=>{if(state==='replay'){stopReplay();return;}if(e.target.closest('button,a,input'))return;if(state==='playing'&&e.button===0){firing=true;trigger=true;if(!document.pointerLockElement)lock();}if(state==='playing'&&e.button===2){scoped=WEAPONS[weaponId].scope?!scoped:false;if(!WEAPONS[weaponId].scope)notify('ONLY THE SNIPER HAS A SCOPE',1.2);}if(state==='gallery'||state==='playing'){dragging=true;lastX=e.clientX;lastY=e.clientY;}});window.addEventListener('mouseup',e=>{if(e.button===0)firing=false;dragging=false;});window.addEventListener('mousemove',e=>{if(state==='playing'&&(document.pointerLockElement===canvas||dragging)){const dx=document.pointerLockElement?e.movementX:e.clientX-lastX,dy=document.pointerLockElement?e.movementY:e.clientY-lastY;yaw-=dx*.002*sensitivity*(camera.fov<30?.3:1);pitch=Math.max(-1.3,Math.min(1.3,pitch-dy*.002*sensitivity*(camera.fov<30?.3:1)));}if(state==='gallery'&&dragging)galleryAngle+=(e.clientX-lastX)*.008;lastX=e.clientX;lastY=e.clientY;});window.addEventListener('wheel',e=>{if(state==='gallery')galleryDistance=Math.max(3.5,Math.min(12,galleryDistance+e.deltaY*.006));else if(state==='playing'&&Math.abs(e.deltaY)>4)cycleWeapon(e.deltaY>0?1:-1);},{passive:true});document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&state==='playing')pause();});window.addEventListener('blur',()=>{if(state==='playing')pause();keys.clear();firing=false;crouchHeld=false;});document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='playing')pause();});window.addEventListener('beforeunload',()=>{if(world&&!victory)saveRun();});window.addEventListener('contextmenu',e=>{if(state==='playing')e.preventDefault();});
window.addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);composer.setSize(innerWidth,innerHeight);for(const c of [camera,menuCamera,galleryCamera]){c.aspect=innerWidth/innerHeight;c.updateProjectionMatrix();}});
let last=performance.now();function animate(now){requestAnimationFrame(animate);const dt=Math.min((now-last)/1000,.05),time=now/1000;touchUI?.update();last=now;if(state==='menu'||state==='room'){menuCamera.position.set(89+Math.sin(time*.08)*3,43,124);menuCamera.lookAt(menuTarget);beams.forEach((b,i)=>b.rotation.z=Math.sin(time*.2+i*2)*.4+(i?.3:-.3));menuLion.rotation.y=.3+Math.sin(time*.2)*.08;renderer.render(menuScene,menuCamera);}else if(state==='gallery'){if(!dragging)galleryAngle+=dt*.13;galleryModel.rotation.y=galleryAngle;const target=new THREE.Vector3(innerWidth>850?.8:.3,modelName==='tower'?1.6:1.15,0);galleryCamera.position.set(target.x,2.15,galleryDistance*(innerWidth<550?1.4:1));galleryCamera.lookAt(target);renderer.render(galleryScene,galleryCamera);}else{if(state==='playing'||(coop&&['paused','inventory','elevator','talk'].includes(state)))update(dt,time);else if(state==='replay')updateReplay(dt,time);followSun();if(QUALITY[quality].ao)composer.render(dt);else renderer.render(gameScene,camera);}}
setupCoop();mainMenu();requestAnimationFrame(animate);show('loading',false);

// ---------- Express elevator ----------
// Coins go in at 100 per floor; the car rides up the shaft and opens on the paid-for floor.
function inElevator(p=pos){return !!world?.elevator?.inside(p.x,p.z)&&feet<1;}
function openElevator(){if(coop?.role==='guest'){notify('LION OPERATES THE ELEVATOR · STAND INSIDE WITH HIM',2.5);return;}if(floor>=100){notify('THIS IS THE TOP FLOOR',2);return;}state='elevator';elevatorDeposit=0;firing=false;trigger=false;keys.clear();crouchHeld=false;document.exitPointerLock?.();updateElevatorPanel();show('elevator');}
function closeElevator(){if(state!=='elevator')return;elevatorDeposit=0;show('elevator',false);state='playing';lock();}
function updateElevatorPanel(){const max=maxElevatorDeposit(wallet.coins,floor),floors=elevatorFloors(elevatorDeposit,floor);$('lift-current').textContent='YOU ARE ON FLOOR '+floor;$('lift-deposit').textContent=elevatorDeposit;$('lift-floors').textContent=floors?`${floors} FLOOR${floors>1?'S':''} UP · ARRIVE ON FLOOR ${floor+floors}`:'INSERT 100 COINS PER FLOOR';$('lift-coins').textContent=(wallet.coins-elevatorDeposit)+' COINS LEFT IN YOUR WALLET'+(max<ELEVATOR_FARE?' · NOT ENOUGH FOR ONE FLOOR':'');for(const [id,amount]of [['lift-100',100],['lift-500',500],['lift-1000',1000]])$(id).disabled=elevatorDeposit+amount>max;$('lift-max').disabled=elevatorDeposit>=max;$('lift-refund').disabled=!elevatorDeposit;$('lift-go').disabled=!floors;$('lift-go').textContent=floors?'GO · FLOOR '+(floor+floors):'GO';}
for(const [id,amount]of [['lift-100',100],['lift-500',500],['lift-1000',1000]])$(id).onclick=()=>{if(state!=='elevator')return;elevatorDeposit=Math.min(maxElevatorDeposit(wallet.coins,floor),elevatorDeposit+amount);sound('clear');updateElevatorPanel();};
$('lift-max').onclick=()=>{if(state!=='elevator')return;elevatorDeposit=maxElevatorDeposit(wallet.coins,floor);sound('clear');updateElevatorPanel();};
$('lift-refund').onclick=()=>{if(state!=='elevator')return;elevatorDeposit=0;updateElevatorPanel();};
$('lift-close').onclick=closeElevator;$('lift-go').onclick=()=>startRide();
function startRide(){const floors=elevatorFloors(elevatorDeposit,floor),cost=floors*ELEVATOR_FARE;if(state!=='elevator'||!floors||cost>wallet.coins)return;if(coop&&(!partner||partner.health<=0||partner.floor!==floor||!world.elevator.inside(partner.p[0],partner.p[2]))){notify('MEW MEW MUST BE IN THE ELEVATOR TOO',2.5);return;}
 show('elevator',false);state='playing';lock();elevatorDeposit=0;world.elevator.setOpen(false);elevatorRide={t:0,dur:Math.min(6,2.4+floors*.1),from:floor,target:floor+floors,cost};liftHum=0;notify('EXPRESS ELEVATOR · FLOOR '+(floor+floors),3);updateHUD();}
// Returns true when the frame was consumed by a floor change.
function updateElevator(dt){const el=world?.elevator;if(!el)return false;
 if(elevatorRide){const r=elevatorRide;r.t+=dt;shake=Math.max(shake,.004+.004*Math.sin(r.t*30));liftHum-=dt;if(liftHum<=0){liftHum=.9;fieldAudio.noise(1.1,150,.14);fieldAudio.noise(1.1,60,.1);}
  const k=Math.min(1,Math.max(0,(r.t-.6)/(r.dur-.6)));$('floor').textContent=String(Math.round(r.from+(r.target-r.from)*k)).padStart(2,'0');
  if(r.t>=r.dur){elevatorRide=null;buildFloor(r.target,{...loadout(),coins:wallet.coins-r.cost,health,armor,arrival:{elevator:true}});notify(`FLOOR ${floor} · ${world.layout.department.name.toUpperCase()}`,4);return true;}return false;}
 if(elevatorArrive>0){elevatorArrive-=dt;if(elevatorArrive<=0){el.setOpen(true);ding();}return false;}
 const door=el.center,near=a=>a&&Math.hypot(a.x-door.x,a.z-door.z)<2.3;const partnerNear=partner&&partner.floor===floor&&Math.hypot(partner.p[0]-door.x,partner.p[2]-door.z)<2.3;
 el.setOpen(health>0&&(near(pos)&&feet<1||partnerNear));return false;}
function ding(){if(!audio.enabled||!audio.ctx)return;const c=audio.ctx;for(const [f,at]of [[1318,0],[1047,.28]]){const o=c.createOscillator(),g=c.createGain(),t=c.currentTime+at;o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.12,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+1.1);o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+1.2);}}
// ---------- Gogo City: pedestrians, cars, the wanted level and bear chase squads ----------
let driving=null,heat=0,wanted=0,unseen=0,chaseClock=8,chaseCount=0,chaseRetarget=0,engineClock=0,carCam=null,shotPanic=0;
function cityOn(){return floor===0&&!!world?.life;}
function civSpeaker(n){return{id:'civ-'+n.name+'-'+n.species,name:n.name.toUpperCase(),pitch:n.pitch,voice:n.voice,pos:()=>n.model.parent?n.model.position.clone().setY(1.35):null};}
function crime(amount,label,at=pos){if(!cityOn()||coop?.role==='guest')return;const before=wanted;heat=Math.min(5.99,heat+amount);wanted=Math.floor(heat);unseen=0;if(wanted>before){notify('WANTED '+'★'.repeat(wanted)+'☆'.repeat(5-wanted)+(label?' · '+label:''),3);chaseClock=Math.min(chaseClock,2);}if(at)hearNoise(at,30);updateWanted();}
function updateWanted(){const el=$('wanted');if(!el)return;el.textContent=cityOn()&&wanted>0?'★'.repeat(wanted)+'☆'.repeat(5-wanted):'';el.classList.toggle('hot',unseen<2&&wanted>0);}
function setupCity(){if(!cityOn())return;driving=null;heat=wanted=0;unseen=0;chaseClock=8;carCam=null;const life=world.life,veh=world.vehicles;
 if(TOUCH){life.max=22;world.city.viewDistance=330;}
 life.say=(n,text)=>fieldAudio.say(text,{speaker:civSpeaker(n),clip:null});
 life.onRunOver=(n,c)=>{const was=n.alive;life.hurt(n,999,{x:c.x,z:c.z});if(!was)return;for(let i=0;i<14;i++)effects.particle(n.model.position.clone().setY(1),new THREE.Vector3((Math.random()-.5)*4,Math.random()*3,(Math.random()-.5)*4),.03,i%3?0xe8d9b6:0xb04040,1.6);carAudio.thud(n.model.position);if(c.car===driving)crime(1,'HIT AND RUN',null);life.threat(n.model.position,30);};
 world.city.hooks={built:furnishedShop,removed:clearedShop};
 life.onKnocked=(n,who)=>{fieldAudio.oneShot(n.model.position.clone().setY(.4),.6,input=>{fieldAudio.tone('sine',110,40,.2,.8,input);fieldAudio.noise(.14,600,.45,'lowpass',0,input);fieldAudio.noise(.05,1800,.15,'bandpass',0,input,.03);},{ref:2.5});if(who==='player'){shake=Math.max(shake,.05);crime(.25,null,null);}};
}
// Each shop gets a shopkeeper and a small stash the first time you walk in.
const STASH={bank:['coins',60],pharmacy:['potions',2],police:['ammo',48],garage:['grenades',2],gym:['armor',25],hotel:['coins',35],market:['potions',1],arcade:['coins',30],diner:['potions',1],toys:['coins',25]};
function furnishedShop(record){if(!cityOn())return;const b=record.b,L=record.layout,n=b.face==='n'?[0,1]:b.face==='s'?[0,-1]:b.face==='w'?[1,0]:[-1,0],depth=(b.face==='n'||b.face==='s'?b.d:b.w);
 const kx=L.door.x+n[0]*Math.min(5.5,depth*.55),kz=L.door.z+n[1]*Math.min(5.5,depth*.55);const lead=contactAt(b.id),C=lead&&LEADS[lead];record.keeper=world.life.spawn(null,{x:kx,z:kz,still:true,...(C?{name:C.contact,species:C.species,voice:C.voice}:{})});record.keeper.model.rotation.y=Math.atan2(-n[0],-n[1]);
 if(C){record.keeper.contact=lead;const mark=new THREE.Mesh(new THREE.OctahedronGeometry(.16),new THREE.MeshBasicMaterial({color:0xffd27a}));mark.position.y=2.25;mark.name='contact-mark';record.keeper.model.add(mark);}
 const [type,quantity]=STASH[b.shop]||['coins',12+(b.seed%14)],sx=L.door.x+n[0]*2.6,sz=L.door.z+n[1]*2.6;record.loot=['shop-'+b.id,'shop-'+b.id+'-coins'];
 for(const it of record.items)applyRealism(it.group,{textures:QUALITY[quality].textures});if(!pickups.some(p=>p.id===record.loot[0]))pickup({id:record.loot[0],type,quantity,x:sx+(n[1]?1:0)*.9,z:sz+(n[0]?1:0)*.9});if(!pickups.some(p=>p.id===record.loot[1]))pickup({id:record.loot[1],type:'coins',quantity:6+(b.seed%9),x:sx-(n[1]?1:0)*.9,z:sz-(n[0]?1:0)*.9});}
function disposeGroup(g){g.removeFromParent();g.traverse(o=>{if(o.isMesh&&o.geometry&&!o.geometry.userData.shared)o.geometry.dispose();});}
function clearedShop(record){if(record.keeper&&world.life.npcs.includes(record.keeper))world.life.remove(record.keeper);for(const id of record.loot||[]){const i=pickups.findIndex(p=>p.id===id);if(i>=0){disposeGroup(pickups[i].group);pickups.splice(i,1);}}}
function cityBlocked(x,z){for(const b of world.staticIndex.near(x,z,.6))if(Math.abs(x-b.x)<b.sx/2+.25&&Math.abs(z-b.z)<b.sz/2+.25&&b.y-b.sy/2<1.4)return true;return!!world.vehicles.blocks(x,z,.25);}
function cityTargets(){return cityOn()?[...world.vehicles.hitboxes(),...world.life.hitboxes()]:[];}
// A shot that hits a car or a pedestrian.
function cityHit(hit,amount){const car=hit.object.userData.car,civ=hit.object.userData.civilian;
 if(car){car.damage(amount*.6);effects.impact(hit.point,hit.face?hit.face.normal.clone().transformDirection(hit.object.matrixWorld):new THREE.Vector3(0,1,0),false,false);if(car.ai&&car.driver){car.ai.cruise=16;}return true;}
 if(civ){const dead=world.life.hurt(civ,amount,pos);for(let i=0;i<8;i++)effects.particle(hit.point,new THREE.Vector3((Math.random()-.5)*3,Math.random()*2.5,(Math.random()-.5)*3),.025,0xe8d9b6,1.2);hitTime=.15;crime(dead?1.2:.5,dead?'CIVILIAN DOWN':'ASSAULT');return true;}return false;}
function enterCar(car){if(health<=0)return;if(car.ai){const f=car.forward,side={x:car.x+f.z*2.4,z:car.z-f.x*2.4};const n=world.life.spawn(null,{x:side.x,z:side.z});n.state='flee';n.panic=9;n.threat={x:pos.x,z:pos.z};world.life.shout(n,'car');world.vehicles.traffic=world.vehicles.traffic.filter(c=>c!==car);car.ai=null;crime(1,'CARJACKING');}
 else if(Math.random()<.5){crime(.7,'CAR ALARM');carAudio.alarm(car,7);}
 carAudio.door(car,true);queue(.45,()=>carAudio.door(car,false));carAudio.start(car);queue(.75,()=>{if(driving===car)carAudio.engine(car,1);});
 driving=car;car.driver='player';car.parked=false;scoped=false;firing=trigger=false;crouch=crouchHeld=false;weapon.visible=false;carCam=null;yaw=car.heading+Math.PI;notify(TOUCH?'DRIVING · STICK STEERS (PUSH UP TO DRIVE) · GAS · BRAKE (HOLD TO REVERSE) · DRIFT · HORN · EXIT':'DRIVING · W/S GAS & BRAKE · A/D STEER · SPACE HANDBRAKE · H HORN · E TO GET OUT',4);sound('reload');}
function exitCar(force=false){const c=driving;if(!c)return;const f=c.forward,r={x:-f.z,z:f.x},s=c.spec;
 let spot=null;for(const [a,b]of [[-(s.W/2+.7),0],[s.W/2+.7,0],[0,-(s.L/2+.8)],[0,s.L/2+.8],[-(s.W/2+1.6),0],[s.W/2+1.6,0]]){const x=c.x+r.x*a+f.x*b,z=c.z+r.z*a+f.z*b;if(!world.blocked(x,z,0,.32,1.8)&&!world.vehicles.blocks(x,z,.32,c)){spot={x,z};break;}}
 if(!spot&&!force){notify('NO ROOM TO GET OUT HERE',1.5);return;}spot??={x:c.x-r.x*(s.W/2+.7),z:c.z-r.z*(s.W/2+.7)};pos.set(spot.x,1.65,spot.z);
 carAudio.horn(c,false);carAudio.stop(c,c.wrecked?.2:.9);carAudio.door(spot,true);queue(.35,()=>carAudio.door(spot,false));
 c.driver=null;c.parked=true;driving=null;feet=motion.feet=0;motion.velocity=0;motion.grounded=true;pitch=0;weapon.visible=true;camera.position.copy(pos);camera.fov=66;camera.updateProjectionMatrix();}
function driveCar(dt,time){const c=driving;if(health<=0){exitCar(true);return;}
 const input={throttle:keys.has('KeyW')||keys.has('ArrowUp'),brake:keys.has('KeyS')||keys.has('ArrowDown'),steer:(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)-(keys.has('KeyD')||keys.has('ArrowRight')?1:0),handbrake:keys.has('Space')};
 // Touch: the stick is an analog wheel; GAS, BRAKE and DRIFT are pedals.
 if(TOUCH&&touchUI){const t=touchUI.stick,p=touchUI.pedals;if(t.active)input.steer=stickSteer(t.x);input.throttle||=p.gas;input.brake||=p.brake;input.handbrake||=p.drift;}
 const before=c.speed,impact=c.drive(dt,input,world.vehicles.carBlocked(world)),v=Math.abs(c.speed),slip=input.handbrake&&v>4?1:Math.max(0,Math.abs(c.steer)*v/18-.35)+(input.brake&&before>11?.6:0);carAudio.drive(c,{throttle:input.throttle?1:0,slip:Math.min(1,slip),brake:input.brake?1:0});
 if(impact>7){shake=Math.max(shake,Math.min(.4,impact*.012));carAudio.crash(c,impact);if(impact>11)takeDamage((impact-11)*1.6,false,{kind:'crash',at:new THREE.Vector3(c.x,1,c.z)});world.life.threat({x:c.x,z:c.z},25);}
 // Bears in the way get run down.
 if(Math.abs(c.speed)>4)for(const e of enemies){if(!e.alive)continue;const p=e.model.position;if(c.contains(p.x,p.z,.45)){damageEnemy(e,Math.abs(c.speed)*9,p.clone().setY(p.y+1));c.damage(8);crime(.4,null,null);}}
 c.sync(dt);pos.set(c.x,1.65,c.z);feet=motion.feet=0;
 engineClock-=dt;if(engineClock<=0){engineClock=.22;fieldAudio.noise(.3,70+Math.abs(c.speed)*9,.05+Math.min(.12,Math.abs(c.speed)*.005));}
 // Chase camera: behind and above, looking past the bonnet.
 const f=c.forward,want=new THREE.Vector3(c.x-f.x*(c.spec.L+3.6),2.9+c.spec.H*.5,c.z-f.z*(c.spec.L+3.6));carCam=carCam||want.clone();carCam.lerp(want,1-Math.exp(-dt*5));camera.position.copy(carCam);camera.lookAt(c.x+f.x*5,1.3,c.z+f.z*5);camera.rotation.z+=(Math.random()-.5)*shake*.3;shake*=Math.exp(-dt*9);yaw=c.heading+Math.PI;pitch=0;
 const kmh=Math.round(Math.abs(c.speed)*3.6);$('prompt').textContent=`${kmh} KM/H · CAR ${Math.ceil(c.hp/c.spec.hp*100)}% · [ E ] GET OUT`;}
function updateCity(dt,time){if(!cityOn())return;const life=world.life,veh=world.vehicles;
 world.city.update(dt,pos,world.city.hooks);
 const others=[{x:pos.x,z:pos.z},...life.npcs.filter(n=>n.alive).map(n=>({x:n.x,z:n.z})),...enemies.filter(e=>e.alive&&e.model.visible).map(e=>e.model.position)];
 const crashes=veh.update(dt,pos,world,{driving,others});for(const k of crashes)if(Math.hypot(k.car.x-pos.x,k.car.z-pos.z)<70)carAudio.crash(k.car,k.impact);
 // Nearby traffic gets running engines; drivers lean on the horn when you block them.
 const near=veh.traffic.filter(c=>!c.wrecked&&c.group.visible&&Math.hypot(c.x-pos.x,c.z-pos.z)<45).sort((a,b)=>Math.hypot(a.x-pos.x,a.z-pos.z)-Math.hypot(b.x-pos.x,b.z-pos.z)).slice(0,3);
 for(const c of [...carAudio.engines.keys()])if(c!==driving&&!near.includes(c))carAudio.stop(c,.4);
 for(const c of near){carAudio.engine(c,.45);carAudio.drive(c,{throttle:c.ai&&c.speed<c.ai.cruise?1:0,brake:c.blockedFor>0?1:0});
  if(c.blockedFor>1.3&&!c.honked){const f=c.forward,blocker=[{x:pos.x,z:pos.z},...(driving?[driving]:[])].some(o=>{const ox=o.x-c.x,oz=o.z-c.z,ahead=ox*f.x+oz*f.z;return ahead>0&&ahead<14&&Math.abs(ox*f.z-oz*f.x)<2.6;});c.honked=true;carAudio.honk(c,blocker?[.25,.15,.25,.15,.6]:[.3]);if(blocker&&Math.random()<.7){const n=life.npcs.find(n=>n.alive&&Math.hypot(n.x-c.x,n.z-c.z)<12);if(n)life.shout(n,'car');}}
  if(!(c.blockedFor>0))c.honked=false;}
 // Bears barrel through crowds: anyone in a charging bear's way is knocked over.
 for(const e of enemies){if(!e.alive||!e.model.visible)continue;const q=e.model.position,lp=e.lastPos||(e.lastPos={x:q.x,z:q.z});const vx=(q.x-lp.x)/dt,vz=(q.z-lp.z)/dt;lp.x=q.x;lp.z=q.z;const sp=Math.hypot(vx,vz);if(sp>.5&&Math.hypot(q.x-pos.x,q.z-pos.z)<60)life.bump(q.x,q.z,vx,vz,sp,'bear');}
 for(const c of veh.cars){if(c.wrecked&&c.burnTimer===undefined){c.burnTimer=3;igniteAt(new THREE.Vector3(c.x,.8,c.z),{size:.85,fuel:9});if(c===driving){exitCar(true);notify('YOUR CAR IS ON FIRE · GET CLEAR',2.5);}}if(c.burnTimer>0){c.burnTimer-=dt;if(c.burnTimer<=0&&!c.exploded){c.exploded=true;if(c===driving){exitCar(true);}explode(new THREE.Vector3(c.x,1,c.z),6.5,130,160,{by:'car'});}}}
 const cars=veh.cars.filter(c=>c.group.visible&&Math.abs(c.speed)>1).map(c=>({x:c.x,z:c.z,fx:c.forward.x*Math.sign(c.speed),fz:c.forward.z*Math.sign(c.speed),speed:Math.abs(c.speed),car:c}));
 let aim=null;if(!driving&&health>0){camera.getWorldDirection(v2);aim={origin:pos,dir:v2};}
 life.update(dt,{player:pos,aim,cars,blocked:cityBlocked,playerSpeed:moveSpeed,wanted,driving:!!driving});
 shotPanic=Math.max(0,shotPanic-dt);
 if(coop?.role==='guest')return;
 // Wanted level: any bear that sees you reports you; it fades once you have been out of sight a while.
 const seen=enemies.some(e=>e.alive&&e.seen);if(seen&&!insideBaseZone()){unseen=0;if(heat<1)crime(1-heat+.01,'SPOTTED BY A BEAR PATROL',null);}else unseen+=dt;
 if(unseen>16&&heat>0){heat=Math.max(0,heat-dt*.14);const w=Math.floor(heat);if(w<wanted){wanted=w;notify(wanted?'WANTED LEVEL DOWN · '+'★'.repeat(wanted):'YOU LOST THE BEARS',2.5);}}
 updateWanted();
 // Chase squads: fresh bears arrive from the streets around you while you are wanted.
 const chasers=enemies.filter(e=>e.alive&&e.group.chase);
 if(wanted>0){chaseClock-=dt;if(chaseClock<=0&&chasers.length<wanted*3){chaseClock=Math.max(5,15-wanted*2);spawnChase();}
  chaseRetarget-=dt;if(chaseRetarget<=0){chaseRetarget=2.5;for(const g of groups)if(g.chase&&members(g).length){g.alert=Math.max(g.alert,12);g.lastSeen=pos.clone();g.goal=new THREE.Vector3(pos.x,0,pos.z);g.goalKey++;g.wait=3;}}}
 else{chaseClock=8;const gone=chasers.filter(e=>!e.seen&&e.model.position.distanceTo(pos)>90);if(gone.length){for(const e of gone){e.alive=false;disposeGroup(e.model);}enemies=enemies.filter(e=>!gone.includes(e));groups=groups.filter(g=>!g.chase||members(g).length);}}
}
// Walking into pedestrians shoves them aside (and slows you); sprinting into them knocks them flat.
function cityBump(dx,dz,dt){if(!cityOn()||health<=0||(!dx&&!dz))return 1;const sp=Math.hypot(dx,dz)/Math.max(dt,1e-4),b=world.life.bump(pos.x+dx*3,pos.z+dz*3,dx/dt,dz/dt,sp,'player');if(b.knocked){shake=Math.max(shake,.06);return .55;}return b.shoved?.4:1;}
function insideBaseZone(){return Math.abs(pos.x)<150&&pos.z>-150&&pos.z<160;}
function spawnChase(){const nav=world.navigation,cands=[];for(const n of nav.nodes.values()){if(n.tag!=='road'||!n.city)continue;const d=Math.hypot(n.x-pos.x,n.z-pos.z);if(d>65&&d<135&&!lineOfSight(new THREE.Vector3(n.x,1.6,n.z),pos))cands.push(n);}if(!cands.length)return;
 const n=cands[Math.floor(Math.random()*cands.length)],id='chase'+(++chaseCount),g={id,room:0,count:0,stairs:false,alert:30,goal:new THREE.Vector3(pos.x,0,pos.z),goalKey:1,wait:3,lastSeen:pos.clone(),callsign:CALLSIGNS[chaseCount%CALLSIGNS.length],chatter:5,chase:true};groups.push(g);
 const size=Math.min(4,1+Math.ceil(wanted/2));for(let i=0;i<size;i++){const e=spawnEnemy(n.x+(i%2?1.1:-1.1),n.z+(i>1?1.1:-1.1),id+':'+i,g);if(e){e.aware=20;e.speed+=.6+wanted*.15;}}
 queue(.6,()=>radio(g,`${g.callsign} responding. Suspect is a lion, ${wanted} star${wanted>1?'s':''}. Moving to intercept.`));}
function cityGunfire(){world.life.threat(pos,45);if(heat<1&&shotPanic<=0&&world.life.npcs.some(n=>n.alive&&Math.hypot(n.x-pos.x,n.z-pos.z)<30)){shotPanic=1;crime(1-heat+.01,'SHOTS FIRED');}}
function cityBlast(p,radius,power,by){const life=world.life;life.threat(p,70);let hurt=0;for(const c of world.vehicles.cars){const d=Math.hypot(c.x-p.x,c.z-p.z);if(d<radius*1.5)c.damage(blastDamage(d,radius*1.5,power)*2);}
 for(const n of [...life.npcs]){if(!n.alive)continue;const d=Math.hypot(n.x-p.x,n.z-p.z);if(d<radius){life.hurt(n,blastDamage(d,radius,power),p);hurt++;}}if(hurt&&by==='grenade')crime(1,'EXPLOSION',null);}
function carPrompt(){if(!cityOn()||health<=0)return'';if(driving){const c=driving;return`${Math.round(Math.abs(c.speed)*3.6)} KM/H · CAR ${Math.ceil(c.hp/c.spec.hp*100)}% · [ E ] GET OUT`;}const car=world.vehicles.nearestEnterable(pos);if(car&&!world.nearestDoor(pos))return car.wrecked?'WRECKED CAR':car.ai?'[ E ]  CARJACK · THE DRIVER WILL CALL THE BEARS':'[ E ]  STEAL '+car.type.toUpperCase();return'';}
// ---------- The city story: choosing a way into the base ----------
// Juniper, the handler, points Lion at four contacts. Each deal changes how the base plays:
// a uniform that fools bears at a distance, a supply truck the gate waves through, blueprints that
// show every patrol and let you pull a generator's fuses by paw, or a false alarm that empties
// the gate. Going in wanted puts the base on lockdown. The choices carry into the tower and the recap.
let story=newStory(),entryStory=newStory(),contacts={},beacons=[],talk=null,lastShotAt=-99,alarmUntil=0,sabotage=null,truck=null,truckCargo=false,storyTimers=[];
const handlerSpeaker={id:'juniper',name:'JUNIPER (RADIO)',voice:HANDLER.voice,pos:()=>camera.position.clone()};
function handlerSay(lines,delay=0){let t=delay;const epoch=worldEpoch;for(const text of lines){queue(t,()=>{if(state!=='ended'&&world&&epoch===worldEpoch)fieldAudio.say(text,{speaker:handlerSpeaker,radio:true,radioPos:()=>camera.position.clone()});});t+=estimateDuration(text,HANDLER.voice)+.9;}return t;}
function clearStoryTimers(){for(const id of storyTimers)clearTimeout(id);storyTimers=[];}
const contactAt=id=>Object.keys(contacts).find(k=>contacts[k]===id&&!story.lost.includes(k));
function setupStory(){clearStoryTimers();beacons=[];truck=null;truckCargo=false;sabotage=null;contacts=floor===0&&world.cityPlan?pickContacts(world.cityPlan,BASE.spawn):{};if(floor!==0)return;
 if(coop?.role==='guest')return;
 for(const k of LEAD_ORDER)if(contacts[k])beacons.push(makeBeacon(k));
 if(story.leads.truck&&story.truck==='none')story.truck='taken';if(story.truck==='taken')spawnTruck();
 if(!story.started){story.started=true;if(!story.cash){story.cash=true;wallet.coins+=START_CASH;}handlerSay(INTRO,1.6);}
 updateDisguiseLook();}
// A soft column of light over each contact's shop door, visible across town.
function makeBeacon(lead){const b=world.cityPlan.buildings.find(x=>x.id===contacts[lead]),door=world.cityPlan.nav.rooms[b.nodes.outside],g=new THREE.Group();g.position.set(door.x,0,door.z);
 const beam=new THREE.Mesh(new THREE.CylinderGeometry(.35,.35,46,10,1,true),new THREE.MeshBasicMaterial({color:0xffd27a,transparent:true,opacity:.22,depthWrite:false,side:THREE.DoubleSide}));beam.position.y=23;
 const star=new THREE.Mesh(new THREE.OctahedronGeometry(.6),new THREE.MeshBasicMaterial({color:0xffd27a}));star.position.y=5.2;g.add(beam,star);g.userData={lead,star};level.add(g);return g;}
function refreshBeacons(time){for(const g of beacons){const lead=g.userData.lead,gone=!!story.leads[lead]||story.lost.includes(lead);g.visible=!gone;g.userData.star.rotation.y=time*1.6;g.userData.star.position.y=5.2+Math.sin(time*2)*.25;}}
function nearContact(){if(!cityOn())return null;let best=null,d=2.8;for(const n of world.life.npcs){if(!n.contact||!n.alive)continue;const dd=Math.hypot(n.x-pos.x,n.z-pos.z);if(dd<d){d=dd;best=n;}}return best;}
function nearKeeper(){if(!cityOn())return null;let best=null,d=2.4;for(const n of world.life.npcs){if(!n.still||n.contact||!n.alive||n.panic>0)continue;const dd=Math.hypot(n.x-pos.x,n.z-pos.z);if(dd<d){d=dd;best=n;}}return best;}
// ---- Conversations ----
function openTalk(n){if(coop?.role==='guest'){notify('LION MAKES THE DEALS',2);return;}const lead=n.contact,L=LEADS[lead];talk={n,lead,timers:[]};state='talk';firing=trigger=false;keys.clear();crouchHeld=false;document.exitPointerLock?.();
 $('talk-name').textContent=L.contact;$('talk-role').textContent=L.title.toUpperCase()+' · '+world.cityPlan.buildings.find(b=>b.id===contacts[lead]).name.toUpperCase();
 const o=offer(story,lead,wallet.coins),lines=o.done?[{disguise:'Still fits? Good. Stay away from their noses.',truck:'Bring my truck back in one piece, lion.',blueprints:'Did the fuses come out easily?',alarm:'I made the call. Or I will. Get going.'}[lead]]:L.pitch;
 $('talk-line').textContent=lines.join(' ');renderTalkOptions(o.options);show('talk');n.model.rotation.y=Math.atan2(pos.x-n.x,pos.z-n.z);
 let t=0;for(const line of lines){talk.timers.push(setTimeout(()=>fieldAudio.say(line,{speaker:civSpeaker(n)}),t*1000));t+=estimateDuration(line,n.voice)+.35;}}
function renderTalkOptions(options){const host=$('talk-options');host.innerHTML='';options.forEach((o,i)=>{const b=document.createElement('button');b.className=o.id==='leave'?'secondary':'primary';b.disabled=!!o.disabled;b.innerHTML=`<kbd>${i+1}</kbd> ${o.label}${o.disabled?' · NOT ENOUGH COINS':''}`;b.onclick=()=>pickTalk(o.id);host.appendChild(b);});}
function closeTalk(){if(!talk)return;for(const id of talk.timers)clearTimeout(id);talk=null;show('talk',false);if(state==='talk'){state='playing';lock();}}
function pickTalk(id){if(!talk)return;const {n,lead}=talk;if(id==='leave'){closeTalk();return;}const r=choose(story,lead,id,wallet.coins);if(!r.ok){if(r.reason==='coins')notify('NOT ENOUGH COINS · SHOP STASHES AND BEARS CARRY MORE',2.5);return;}
 story=r.story;wallet.coins=r.coins;closeTalk();fieldAudio.say(r.line,{speaker:civSpeaker(n)});sound('clear');
 if(r.heat){world.life.threat(n.model.position,20);crime(r.heat,'THEFT');}
 if(lead==='truck')spawnTruck();if(lead==='disguise')updateDisguiseLook();
 notify(LEADS[lead].title.toUpperCase()+' · '+LEADS[lead].objective.toUpperCase(),6);
 const followUp={disguise:['Nice fit, Lion. Keep your distance from them, and do not shoot unless you have to.'],truck:['The white van, Lion. Drive it gently, and go in with no stars on you.'],blueprints:['With those plans, every bear in the base shows on your radar. Walk up to a generator and hold use to pull its fuses.'],alarm:['When you get close to the gate, Pickles makes the call. Stay out of sight while the squads run past.']}[lead];
 handlerSay(followUp,1.2+estimateDuration(r.line,n.voice));saveRun();updateHUD();}
// ---- The uniform ----
function updateDisguiseLook(){const worn=story.disguise==='worn',col=worn?0x8a5b36:coop?.role==='guest'?0xc7954d:0xe6d1a0;if(pawColor!==col){pawColor=col;equipModel(weaponId);}const b=$('disguise-badge');if(b){b.classList.toggle('hidden',!worn);}}
function blowDisguise(e){if(story.disguise!=='worn')return;story.disguise='blown';updateDisguiseLook();notify('DISGUISE BLOWN · THEY KNOW IT IS YOU',3);if(e){say(e,['Wait. You are not one of us!','That is no bear! That is the lion!','Hey! Show me your face! It is him!'][Math.floor(Math.random()*3)],{force:true});const g=e.group;g.alert=14;g.lastSeen=pos.clone();g.goal=new THREE.Vector3(pos.x,feet,pos.z);g.goalKey++;}saveRun();}
const UNIFORM_LINES=['Evening, private.','Move along, soldier.','You lost? Barracks are that way.','Nice night for a patrol.','Keep your eyes open out there.','Did you hear something? No? Okay.'];
// Applied to every sighting while the uniform is on. Returns true when the bear is fooled.
function uniformFools(e,distance,dt){if(story.disguise!=='worn'||e.boss)return false;const r=disguiseSight({worn:true,distance,wanted:cityOn()?wanted:0,sinceShot:elapsed-lastShotAt,suspicion:e.suspicion||0,dt});e.suspicion=r.suspicion;
 if(r.blown){blowDisguise(e);return false;}if(!r.fooled)return false;
 if(distance<14&&elapsed>(e.greetAt||0)&&Math.random()<.35){e.greetAt=elapsed+25;say(e,UNIFORM_LINES[Math.floor(Math.random()*UNIFORM_LINES.length)]);}
 if(e.suspicion>.55&&!e.doubted){e.doubted=true;say(e,'Hold on. Let me get a look at you.',{force:true});}return true;}
// ---- The supply truck ----
function spawnTruck(){if(!cityOn()||truck)return;const b=world.cityPlan.buildings.find(x=>x.id===contacts.truck);if(!b)return;const R=world.cityPlan.nav.rooms,road=R[b.nodes.road],door=R[b.nodes.outside],dx=door.x-road.x,dz=door.z-road.z,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l;
 const along=Math.abs(ux)<.5;truck=new Car(gameScene,{type:'van',color:0xe9e6dc,x:road.x+ux*4.4+(along?6:0),z:road.z+uz*4.4+(along?0:6),heading:along?Math.PI/2:0,parked:true});truck.supplyTruck=true;world.vehicles.cars.push(truck);}
function truckGate(){if(!truck||driving!==truck||story.truck!=='taken'||!inGateZone(truck.x,truck.z))return;
 if(wanted>0||truck.hp<truck.spec.hp*.55){story.truck='lost';notify(wanted?'THE GATE GUARDS KNOW YOUR FACE · THEY ARE ONTO YOU':'THE TRUCK IS SHOT FULL OF HOLES · THE GUARDS ARE ONTO YOU',3.5);const g=groups.find(g=>g.id==='gate');if(g){g.alert=16;g.lastSeen=pos.clone();g.goal=new THREE.Vector3(pos.x,0,pos.z);g.goalKey++;}return;}
 story.truck='inside';const g=groups.find(g=>g.id==='gate'),m=g&&members(g)[0];if(m)say(m,'Laundry is late again. Go on through.',{force:true});notify('WAVED THROUGH · PARK SOMEWHERE QUIET AND GET OUT',4);}
function leaveTruck(){if(story.truck!=='inside')return;story.truck='used';if(!truckCargo){truckCargo=true;pickup({id:'bramble-cargo-ammo',type:'ammo',quantity:48,x:pos.x+.8,z:pos.z});pickup({id:'bramble-cargo-grenades',type:'grenades',quantity:2,x:pos.x-.8,z:pos.z});notify('BRAMBLE HID SUPPLIES UNDER THE LAUNDRY · AMMO AND GRENADES',3);}}
// ---- Blueprints: pull a generator's fuses by paw ----
function nearGenerator(){if(floor!==0||!story.blueprints)return null;return world.generators.find(g=>!g.destroyed&&Math.hypot(g.x-pos.x,g.z-pos.z)<2.6)||null;}
function startSabotage(g){sabotage={g,t:0};notify('PULLING THE FUSES · STAY CLOSE AND STAY HIDDEN',2.5);fieldAudio.door({x:g.x,y:1.2,z:g.z},'open');}
function updateSabotage(dt){if(!sabotage)return;const g=sabotage.g;if(g.destroyed||Math.hypot(g.x-pos.x,g.z-pos.z)>3.2||health<=0||driving){sabotage=null;notify('SABOTAGE ABANDONED',1.5);return;}
 if(enemies.some(e=>e.alive&&e.seen)){sabotage=null;notify('SPOTTED · SABOTAGE ABANDONED',2);return;}
 sabotage.t+=dt;if(Math.random()<dt*6)effects.particle(new THREE.Vector3(g.x+(Math.random()-.5)*1.6,1.6,g.z+1.2),new THREE.Vector3((Math.random()-.5)*2,Math.random()*2,(Math.random()-.5)*2),.02,0xfff0a0,.4);
 if(sabotage.t>=2.6){sabotage=null;story.sabotaged++;g.destroyed=true;g.burn=0;fieldAudio.noise(.8,180,.4);world.onItemDestroyed?.(g,'sabotage');}}
// ---- The false alarm ----
function updateAlarm(){if(story.alarm==='armed'&&floor===0&&Math.hypot(pos.x,pos.z-170)<85&&!insideBaseWalls(pos.x,pos.z)){story.alarm='fired';alarmUntil=elapsed+180;
  const rooms=world.layout.rooms,far=rooms.filter(r=>r.city&&r.tag==='road'&&r.z>440).sort((a,b)=>Math.hypot(b.x-0,b.z-170)-Math.hypot(a.x-0,a.z-170))[0]||rooms[0];
  for(const g of decoyGroups(groups,rooms)){g.decoy=true;g.alert=0;g.goal=new THREE.Vector3(far.x+(Math.random()-.5)*8,0,far.z);g.goalKey++;g.wait=20;}
  fieldAudio.say('All units, all units! Armed robbery at the north side bank! Every squad near the base, respond now!',{speaker:{id:'pickles',name:'BEAR DISPATCH (RADIO)',voice:LEADS.alarm.voice,pos:()=>camera.position.clone()},radio:true,radioPos:()=>camera.position.clone()});
  const g=groups.find(g=>g.decoy&&members(g).length);if(g)queue(5,()=>radio(g,`${g.callsign} copies! Moving out!`));handlerSay(['Here they come. Stay out of sight until they are past, then go.'],8);notify('FALSE ALARM · THE GATE SQUADS ARE LEAVING · STAY HIDDEN',5);}
 if(story.alarm==='fired'&&elapsed>alarmUntil){story.alarm='spent';for(const g of groups)if(g.decoy){g.decoy=false;g.wait=0;}const g=groups.find(g=>members(g).length&&!g.city);if(g)radio(g,`${g.callsign} to dispatch. There is no robbery. Returning to base.`);}}
// ---- Crossing into the base ----
function updateEntry(){if(floor!==0||story.entry||!insideBaseWalls(pos.x,pos.z)||coop?.role==='guest')return;
 const inTruck=driving===truck&&!!truck,e=entryReport(story,{wanted,seenAtGate:enemies.some(x=>x.alive&&x.seen),inTruck});story.entry=e;notify(entryMessage(e),5);
 if(!e.quiet){for(const g of groups)if(!g.city&&!g.chase&&!g.stationary){g.alert=Math.max(g.alert,18);g.lastSeen=pos.clone();g.goal=new THREE.Vector3(pos.x,0,pos.z);g.goalKey++;g.decoy=false;}const g=groups.find(g=>g.id==='gate'&&members(g).length);if(g)radio(g,'All units! Intruder at the main gate! Lock it down!');handlerSay([e.heat?'You brought the whole town with you, Lion. Fight your way to those generators.':'They saw you. It is going to be loud now. Go.'],1);}
 else handlerSay([{truck:'Smooth. Park it somewhere dark and get out.',disguise:'Look at you. Just another bear. Do not linger near them.',alarm:'The gate is empty. Move.'}[e.via]||'You are in, and nobody knows it. Find those generators.'],1);saveRun();}
function storyObjective(){if(floor!==0||story.entry)return null;const taken=LEAD_ORDER.filter(k=>story.leads[k]);const last=taken.at(-1);
 if(last)return LEADS[last].objective;return'Choose your way in · talk to a ★ contact on your radar, or head for the gate';}
function storyPrompt(){if(state!=='playing'||health<=0)return'';if(sabotage)return'PULLING THE FUSES · '+Math.min(100,Math.round(sabotage.t/2.6*100))+'%';if(driving)return'';
 const c=nearContact();if(c)return'[ E ]  TALK TO '+c.name.toUpperCase();const g=nearGenerator();if(g)return'[ E ]  PULL THE FUSES (BLUEPRINTS)';const k=nearKeeper();if(k)return'[ E ]  CHAT WITH '+k.name.toUpperCase();return'';}
function storyInteract(){if(driving)return false;const c=nearContact();if(c){openTalk(c);return true;}const g=nearGenerator();if(g&&!sabotage){startSabotage(g);return true;}const k=nearKeeper();if(k){world.life.say?.(k,TIPS[Math.floor(Math.random()*TIPS.length)]);k.model.rotation.y=Math.atan2(pos.x-k.x,pos.z-k.z);return true;}return false;}
function updateStory(dt,time){if(floor===0&&cityOn()){refreshBeacons(time);if(truck?.wrecked&&story.truck==='taken'){story.truck='lost';notify('BRAMBLE\'S TRUCK IS WRECKED · THAT WAY IN IS GONE',3);}for(const n of world.life.npcs)if(n.contact&&!n.alive&&!story.lost.includes(n.contact)){story.lost.push(n.contact);notify(LEADS[n.contact].contact.toUpperCase()+' IS DOWN · THAT WAY IN IS GONE',3.5);}truckGate();if(truck&&story.truck==='inside'&&driving!==truck)leaveTruck();updateAlarm();updateEntry();}
 updateSabotage(dt);if(talk&&(!talk.n.alive||state!=='talk'))closeTalk();
 const b=$('disguise-badge');if(b&&story.disguise==='worn'){const s=Math.max(0,...enemies.filter(e=>e.alive).map(e=>e.suspicion||0));b.querySelector('i').style.width=Math.min(100,s/1.4*100)+'%';}}
// ---------- Death replay ----------
// The last few seconds are recorded at 30 Hz: the player, nearby bears, bullets in flight, shots,
// blasts and every hit taken. On death the moment replays in slow motion from an orbiting
// third-person camera before the end screen.
const REPLAY_WINDOW=3.4,REPLAY_TAIL=1.1,ghostMat=new THREE.MeshBasicMaterial({color:0xffc36a}),ghostGeo=new THREE.SphereGeometry(1,8,6),ghosts=[];
function logReplay(kind,data){if(state!=='playing'&&state!=='inventory')return;replayEvents.push({t:elapsed,kind,...data});}
function recordReplay(dt){replayClock+=dt;if(replayClock<1/30)return;replayClock=0;
 const near=enemies.filter(e=>e.model.position.distanceTo(pos)<55).map(e=>[e,e.model.position.x,e.model.position.y,e.model.position.z,e.model.rotation.y,e.model.rotation.x,e.pace,e.model.visible]);
 const shots=projectiles.filter(p=>p.kind==='bullet'||p.kind==='boss'||p.kind==='grenade').map(p=>{p.rid??=++replayIds;return[p.rid,p.kind,p.mesh.position.x,p.mesh.position.y,p.mesh.position.z];});
 replayFrames.push({t:elapsed,x:pos.x,feet,z:pos.z,yaw,crouch,en:near,pr:shots});
 while(replayFrames.length&&replayFrames[0].t<elapsed-5)replayFrames.shift();while(replayEvents.length&&replayEvents[0].t<elapsed-5)replayEvents.shift();}
function deathCause(){const h=lastHit;if(!h)return'KNOCKED OUT';const who=e=>e?.boss?'GOGO':e?speaker(e).name:'A BEAR';
 if(h.kind==='bullet')return h.by?.boss?'BLASTED BY GOGO':'SHOT BY '+who(h.by);if(h.kind==='bear')return'MAULED BY '+who(h.by);if(h.kind==='fire')return'BURNED';if(h.kind==='fall')return'FELL';if(h.kind==='crash')return'CAR CRASH';
 if(h.kind==='blast')return h.by==='grenade'?'CAUGHT IN YOUR OWN GRENADE':h.by==='barrel'?'CAUGHT IN A BARREL EXPLOSION':h.by==='gogo'?'BLASTED BY GOGO':h.by==='car'?'CAUGHT IN A CAR EXPLOSION':'CAUGHT IN AN EXPLOSION';return'KNOCKED OUT';}
function startReplay(){if(state!=='playing'&&state!=='inventory'||replayFrames.length<4){finish(false);return;}
 const end=elapsed,start=Math.max(replayFrames[0].t,end-REPLAY_WINDOW);state='replay';firing=trigger=false;keys.clear();show('inventory',false);fieldAudio.silence();document.exitPointerLock?.();
 replayAvatar??=(()=>{const m=createCoopAvatar(coop?.role==='guest'?'mew':'lion');m.getObjectByName('name-tag').visible=false;m.userData.character=true;gameScene.add(m);return m;})();replayAvatar.visible=true;replayAvatar.rotation.set(0,0,0);replayAvatar.scale.set(1,1,1);
 const last=replayFrames.at(-1);replay={t:start,start,end,fired:new Set(),angle:last.yaw+Math.PI*.8,saved:enemies.map(e=>({e,p:e.model.position.clone(),ry:e.model.rotation.y,rx:e.model.rotation.x,vis:e.model.visible})),camPos:null};
 weapon.visible=false;show('hud',false);show('replay');$('damage-number').style.opacity=0;$('notification').style.opacity=0;$('prompt').textContent='';$('replay-cause').textContent=deathCause();$('game').style.filter='saturate(.62) contrast(1.12) brightness(.95)';hurtSound();}
function frameAt(t){let i=replayFrames.findIndex(f=>f.t>=t);if(i<0)return[replayFrames.at(-1),replayFrames.at(-1),0];if(i===0)return[replayFrames[0],replayFrames[0],0];const a=replayFrames[i-1],b=replayFrames[i];return[a,b,(t-a.t)/Math.max(1e-4,b.t-a.t)];}
function updateReplay(dt,time){const r=replay;if(!r)return;const tail=Math.max(0,r.t-r.end),speed=r.t>r.end-.5?.26:.4;r.t+=dt*speed;
 const [a,b,k]=frameAt(Math.min(r.t,r.end)),L=(x,y)=>x+(y-x)*k;
 // Player stand-in, falling once the fatal hit lands.
 const px=L(a.x,b.x),pz=L(a.z,b.z),pf=L(a.feet,b.feet),moving=Math.hypot(b.x-a.x,b.z-a.z)>.01&&tail<=0;replayAvatar.position.set(px,pf,pz);replayAvatar.rotation.y=b.yaw+Math.PI;
 const fall=Math.min(1,tail/.7);replayAvatar.rotation.x=-fall*Math.PI/2*.96;replayAvatar.position.y=pf+fall*.25;replayAvatar.scale.y=b.crouch&&!fall?.62:1;
 replayAvatar.userData.legs?.forEach((l,i)=>l.rotation.x=moving?Math.sin(r.t*14+i*Math.PI)*.6:0);replayAvatar.userData.arms?.forEach((l,i)=>l.rotation.x=moving?Math.sin(r.t*14+i*Math.PI)*.3:0);
 // Bears replay their recorded movement and walk cycles.
 for(const row of b.en){const [e,x,y,z,ry,rx,pace,vis]=row,o=a.en.find(q=>q[0]===e)||row;e.model.position.set(o[1]+(x-o[1])*k,o[2]+(y-o[2])*k,o[3]+(z-o[3])*k);e.model.rotation.y=ry;e.model.rotation.x=o[5]+(rx-o[5])*k;e.model.visible=vis;const pc=o[6]+(pace-o[6])*k,sw=Math.abs(pace-o[6])>.001?.5:.03;e.model.userData.legs?.forEach((l,i)=>l.rotation.x=Math.sin(pc+i*Math.PI)*sw);}
 // Bullets and grenades in flight.
 let n=0;for(const q of b.pr){const o=a.pr.find(v=>v[0]===q[0]);const g=ghosts[n]??=(()=>{const m=new THREE.Mesh(ghostGeo,ghostMat);gameScene.add(m);return m;})();n++;g.visible=true;g.position.set(o?o[2]+(q[2]-o[2])*k:q[2],o?o[3]+(q[3]-o[3])*k:q[3],o?o[4]+(q[4]-o[4])*k:q[4]);g.scale.setScalar(q[1]==='boss'?.17:q[1]==='grenade'?.1:.055);}for(let i=n;i<ghosts.length;i++)ghosts[i].visible=false;
 // Shots, blasts and hits fire as the replay reaches them.
 replayEvents.forEach((ev,i)=>{if(ev.t<r.start-.02||ev.t>r.t||r.fired.has(i))return;r.fired.add(i);
  if(ev.kind==='shot'){effects.flash(ev.from,6,6,.25);fieldAudio.gunshot(ev.from,ev.boss);}
  else if(ev.kind==='blast'){effects.explosion(ev.p);fieldAudio.blast(ev.p);}
  else if(ev.kind==='hit'&&!ev.soft){const at=ev.at||replayAvatar.position.clone().add(new THREE.Vector3(0,1.1,0));effects.impact(at,new THREE.Vector3(0,1,0),true);for(let j=0;j<10;j++)effects.particle(at,new THREE.Vector3((Math.random()-.5)*4,Math.random()*3,(Math.random()-.5)*4),.02+Math.random()*.03,j%3?0xe8d9b6:0x92744f,1.6);$('damage-flash').style.opacity=.45;hurtSound();}});
 effects.update(dt*speed);fires.update(dt*speed,{player:{pos,feet}});world.update(dt*speed,pos,[]);
 $('damage-flash').style.opacity=Math.max(0,Number($('damage-flash').style.opacity||0)-dt*1.2);
 // Orbiting camera, pulled in when a wall would block the view.
 r.angle+=dt*.32;const target=replayAvatar.position.clone().add(new THREE.Vector3(0,fall?.5:1.05,0)),dist=3.3-fall*.6,want=target.clone().add(new THREE.Vector3(Math.sin(r.angle)*dist,1.15+fall*.6,Math.cos(r.angle)*dist));
 const dir=want.clone().sub(target),len=dir.length();ray.set(target,dir.normalize());ray.far=len;const hit=ray.intersectObjects(world.targets,false)[0];const cam=hit?target.clone().addScaledVector(dir,Math.max(.6,hit.distance-.3)):want;
 r.camPos=r.camPos?r.camPos.lerp(cam,1-Math.exp(-dt*6)):cam;camera.position.copy(r.camPos);camera.lookAt(target);fieldAudio.setListener(camera.position,Math.atan2(target.x-camera.position.x,target.z-camera.position.z)+Math.PI);fieldAudio.update(dt);
 $('replay-bar').style.width=Math.min(100,(r.t-r.start)/(r.end+REPLAY_TAIL-r.start)*100)+'%';
 if(r.t>=r.end+REPLAY_TAIL)stopReplay();}
function stopReplay(){if(!replay)return;for(const s of replay.saved){s.e.model.position.copy(s.p);s.e.model.rotation.y=s.ry;s.e.model.rotation.x=s.rx;s.e.model.visible=s.vis;}for(const g of ghosts)g.visible=false;replay=null;if(replayAvatar)replayAvatar.visible=false;weapon.visible=true;$('game').style.filter='';show('replay',false);state='playing';finish(false);}
function emitNet(kind,data){if(coop?.role!=='host')return;netEvents.push({id:++eventId,kind,...data,epoch:worldEpoch});if(netEvents.length>500)netEvents.shift();}
function playerState(){return{p:pos.toArray(),yaw,health,armor,crouch,shield:shield.active,energy:shield.energy,eventAck:lastEvent,floor,kit:loadout(),epoch:coop?.role==='guest'?guestEpoch:worldEpoch};}
function captureCoop(){if(!missionStarted)return{lobby:true,ready:true,started:false};if(coop.role==='guest')return playerState();return{...playerState(),started:true,restart:coopRestart,seed:runSeed,ended:state==='ended',won:victory,epoch:worldEpoch,enemies:enemies.map(e=>({id:e.id,p:e.model.position.toArray(),yaw:e.model.rotation.y,hp:e.hp,alive:e.alive,pace:e.pace})),surfaces:world.surfaces.map((s,i)=>[i,s.cells.flatMap((c,j)=>c.hp<c.max?[[j,Math.max(0,c.hp)]]:[])]).filter(s=>s[1].length),doors:world.doors.map(d=>[d.open,d.direction]),broken:networkSolids.flatMap((o,i)=>!o.parent?[i]:[]),barrels:barrels.map(b=>b.exploded),loot:pickups.map(({id,type,x,y,z,quantity})=>({id,type,x,y:y||0,z,quantity})),events:netEvents};}
function validPartner(s){return s&&Array.isArray(s.p)&&s.p.length===3&&s.p.every(n=>Number.isFinite(n)&&Math.abs(n)<10000)&&Number.isFinite(s.health)&&s.health>=0&&s.health<=100&&Number.isInteger(s.floor)&&s.floor>=0&&s.floor<=100;}
function enemyTarget(e){e.targetGuest=false;if(coop?.role==='host'&&partner?.health>0&&partner.floor===floor){const other=new THREE.Vector3(...partner.p);if(health<=0||e.model.position.distanceTo(other)<e.model.position.distanceTo(pos)){e.targetGuest=true;return other;}}return pos;}
function updatePartner(dt,time){if(!coop||!partnerModel||!partner)return;partnerModel.visible=partner.floor===floor;const target=new THREE.Vector3(...partner.p);target.y-=partner.crouch?.78:1.65;partnerModel.scale.y=THREE.MathUtils.damp(partnerModel.scale.y,partner.crouch?.62:1,10,dt);const moving=partnerModel.position.distanceTo(target)>.03;partnerModel.position.lerp(target,1-Math.exp(-dt*12));partnerModel.rotation.y=partner.yaw+Math.PI;partnerModel.rotation.z=partner.health<=0?Math.PI/2:0;partnerModel.getObjectByName('shield').visible=!!partner.shield;const tag=partnerModel.getObjectByName('name-tag');tag.lookAt(camera.position);partnerModel.userData.legs?.forEach((l,i)=>l.rotation.x=moving?Math.sin(time*12+i*Math.PI)*.6:0);partnerModel.userData.arms?.forEach((a,i)=>a.rotation.x=moving?Math.sin(time*12+i*Math.PI)*.3:0);}
function updateGuestEffects(dt){for(let i=projectiles.length-1;i>=0;i--){const p=projectiles[i];p.life-=dt;if(p.kind==='flame'){p.age=(p.age||0)+dt;p.vel.multiplyScalar(Math.exp(-dt*2.4));p.mesh.scale.setScalar(.2+p.age*2.4);}if(p.vel)p.mesh.position.addScaledVector(p.vel,dt);if(p.life<=0){p.mesh.removeFromParent();if(!p.shared){p.mesh.geometry.dispose();p.mesh.material.dispose();}projectiles.splice(i,1);}}}
let guestClimbed=false,reviveGrace=0,guestLastFire=0,guestLastGrenade=0;
function receiveCoop(result){
 if(!coop)return;
 roomConnected=!!result.connected;
 updateRoomHome();
 if(!missionStarted){
  if(coop.role==='guest'&&result.state.started===true&&validPartner(result.state))enterCoopMission();
  else return;
 }
 if(coop.role==='host'){
  if(peerId!==result.peerId){peerId=result.peerId;coop.ack=0;netEvents=[];partner=null;}
  if(validPartner(result.state))partner=result.state;
  if(!partner)return;
  for(const action of result.actions){if(action.seq<=coop.ack)continue;coop.ack=action.seq;if(action.floor!==floor||action.epoch!==worldEpoch)continue;handleGuestAction(action);}
  if(partner.epoch===worldEpoch&&health<=0&&partner.health<=0&&Date.now()>reviveGrace&&state!=='ended')finish(false);
  return;
 }
 const s=result.state;if(!validPartner(s)||!Number.isInteger(s.seed))return;
 if(guestEpoch!==s.epoch){
  const restarted=(s.restart||0)!==guestRestart;
  const kit=restarted?(s.floor===floor?entryLoadout:cleanLoadout({})):loadout();
  const climbing=!restarted&&s.floor===floor+1&&world?.towerAt?.(pos.x,pos.z)?.tower.role==='departure',lifting=!restarted&&s.floor>floor&&!!world?.elevator?.inside(pos.x,pos.z);
  buildFloor(s.floor,{...kit,health:restarted?100:health||100,armor,seed:s.seed,...(climbing?{arrival:{tower:true,feet:feet-STOREY,velocity:motion.velocity,grounded:motion.grounded}}:lifting?{arrival:{elevator:true}}:{})});guestClimbed=climbing||lifting;
  guestEpoch=s.epoch;
  guestRestart=s.restart||0;
  victory=false;
  if(!guestClimbed)pos.x+=.8;
  state='playing';
  for(const id of ['end','pause','inventory'])show(id,false);
  $('retry').textContent='RETRY THIS FLOOR';
  $('restart-floor').textContent='RESTART THIS FLOOR';
 }
 partner=s;
 {const ids=new Set((s.enemies||[]).map(d=>d.id));for(const e of enemies)if(e.id.startsWith('chase')&&!ids.has(e.id)){e.alive=false;e.model.visible=false;}}
 for(const data of s.enemies||[]){let e=enemies.find(e=>e.id===data.id);if(!e&&data.id.startsWith('chase')&&floor===0){const g=groups.find(g=>g.id==='pursuit')||(groups.push({id:'pursuit',alert:0,goal:null,goalKey:0,wait:2,lastSeen:null,callsign:'Pursuit',chatter:6,chase:true}),groups.at(-1));e=spawnEnemy(data.p[0],data.p[2],data.id,g);}if(!e)continue;const wasAlive=e.alive;e.hp=data.hp;e.alive=data.alive;e.model.position.fromArray(data.p);e.ground=data.p[1];e.model.rotation.y=data.yaw;e.model.visible=true;e.pace=data.pace;if(!e.alive){e.model.rotation.x=-Math.PI/2;e.model.position.y+=.19;}else{e.model.rotation.x=.03;e.model.userData.legs?.forEach((l,i)=>l.rotation.x=Math.sin(e.pace+i*Math.PI)*.55);}if(wasAlive&&!e.alive){defeated.add(e.id);kills++;fieldAudio.voice(e,'down',pos,yaw);}}
 for(const [i,cells] of s.surfaces||[]){const surface=world.surfaces[i];if(!surface)continue;for(const [j,hp]of cells)if(surface.cells[j]?.hp>hp)surface.damage(j,surface.cells[j].hp-hp);}
 (s.doors||[]).forEach(([open,direction],i)=>{const d=world.doors[i];if(d){d.open=open;d.direction=direction;}});
 for(const i of s.broken||[]){const o=networkSolids[i];if(o?.parent)world.damageHit({object:o},1e6);}
 (s.barrels||[]).forEach((dead,i)=>{if(barrels[i]){barrels[i].exploded=dead;barrels[i].group.visible=!dead;}});
 const ids=new Set((s.loot||[]).map(p=>p.id));for(let i=pickups.length-1;i>=0;i--)if(!ids.has(pickups[i].id)){pickups[i].group.removeFromParent();pickups.splice(i,1);}for(const data of s.loot||[]){const existing=pickups.find(p=>p.id===data.id);if(existing)existing.quantity=data.quantity;else{collected.delete(data.id);pickup(data);}}
 for(const event of s.events||[]){if(event.id<=lastEvent)continue;lastEvent=event.id;if(event.epoch!==guestEpoch)continue;
  if(event.kind==='damage')takeDamage(event.amount);
  if(event.kind==='revive'){health=50;shield.active=false;notify('LION REVIVED YOU · +50 HEALTH',4);}
  if(event.kind==='loot'){if(event.type==='weapon'){if(WEAPONS[event.weapon]&&!weapons.includes(event.weapon)){weapons=WEAPON_ORDER.filter(w=>w===event.weapon||weapons.includes(w));setMag(magazineFor(event.weapon,wallet.upgrades),event.weapon);notify('NEW WEAPON · '+WEAPONS[event.weapon].name.toUpperCase()+' · PRESS '+WEAPONS[event.weapon].key,4);}}else{if(event.type==='coins')wallet.coins+=event.quantity;else if(event.type==='armor')armor=Math.min(100,armor+event.quantity);else inventory[event.type]+=event.quantity;notify('+'+event.quantity+' '+event.type.toUpperCase());}}
  if(event.kind==='ignite'){fires.ignite(new THREE.Vector3(...event.p),{size:event.size||1,fuel:event.fuel<0?Infinity:event.fuel,visual:true});}
  if(event.kind==='flame'){flameVisual(new THREE.Vector3(...event.p),new THREE.Vector3(...event.d));}
  if(event.kind==='door-sound'){fieldAudio.door({x:event.p[0],y:event.p[1],z:event.p[2]},event.action,event.heavy);}
  if(event.kind==='blast'){const p=new THREE.Vector3(...event.p);effects.explosion(p);fieldAudio.blast(p);shake=.15;}
  if(event.kind==='bullet'){const m=new THREE.Mesh(new THREE.SphereGeometry(event.boss?.17:.045,6,6),new THREE.MeshBasicMaterial({color:0xffbf5b}));m.position.fromArray(event.p);gameScene.add(m);projectiles.push({mesh:m,vel:new THREE.Vector3(...event.vel),life:.5,kind:'remote'});fieldAudio.gunshot(m.position,event.boss);}
  if(event.kind==='shot'){tracer(new THREE.Vector3(...event.from),new THREE.Vector3(...event.to),0xffda8a,.1);}
 }
 level.updateMatrixWorld(true);show('boss-health',!!boss?.alive);if(s.ended&&state!=='ended')finish(s.won);updateHUD();
}
function handleGuestAction(a){
 if(a.kind==='retry'){retryFloor();return;}
 const gp=new THREE.Vector3(...partner.p),kit=cleanLoadout(partner.kit),now=Date.now();for(const event of netEvents)if(event.kind==='loot'&&event.id>(partner.eventAck||0)&&event.type!=='coins')kit.inventory[event.type]+=event.quantity;
 if(a.kind==='revive'){if(partner.health>0&&health<=0&&gp.distanceTo(pos)<3){health=50;reviveGrace=now+2000;notify('MEW MEW REVIVED YOU · +50 HEALTH',4);}return;}
 if(partner.health<=0)return;
 if(a.kind==='fire'||a.kind==='grenade'){
  if(partner.shield||!Array.isArray(a.dir)||a.dir.length!==3||!a.dir.every(Number.isFinite))return;const dir=new THREE.Vector3(...a.dir).normalize();if(!dir.lengthSq())return;
  if(a.kind==='fire'){
   // Each action is one shot from the guest's own weapon; sequence numbers keep them exactly once.
   guestLastFire=now;const id=WEAPONS[a.weapon]&&(a.weapon==='rifle'||kit.weapons.includes(a.weapon))?a.weapon:'rifle';level.updateMatrixWorld(true);if(!WEAPONS[id].flame){sound('shot-'+id,pos.distanceTo(gp));alertSquads(gp,25);}discharge(gp.clone(),dir,id,kit.upgrades,gp.clone().addScaledVector(dir,.6).add(new THREE.Vector3(0,-.2,0)),!!a.scoped);
  }else{if(now-guestLastGrenade<300)return;guestLastGrenade=now;const m=new THREE.Mesh(new THREE.SphereGeometry(.1,10,8),mat(0x5b6750).clone());m.position.copy(gp).addScaledVector(dir,.5);gameScene.add(m);projectiles.push({mesh:m,vel:dir.multiplyScalar(11).add(new THREE.Vector3(0,3,0)),life:1.65,kind:'grenade',stats:grenadeStats(kit.upgrades)});}
 }else if(a.kind==='door'){const d=world.doors[a.door];if(d&&Math.hypot(gp.x-d.center.x,gp.z-d.center.z)<3)world.toggleDoor(d,false,gp);
 }else if(a.kind==='loot'){const p=pickups.find(p=>p.id===a.id);if(!p||Math.hypot(gp.x-p.x,gp.z-p.z)>1.6||Math.abs(gp.y-(partner.crouch?.78:1.65)-(p.y||0))>.8)return;if(p.type==='armor'){const room=Math.floor(100-(partner.armor||0));if(room<=0)return;const qty=Math.min(room,p.quantity);emitNet('loot',{type:'armor',quantity:qty});p.quantity-=qty;if(p.quantity<=0){collected.add(p.id);p.group.removeFromParent();pickups.splice(pickups.indexOf(p),1);}return;}if(p.type==='weapon'){emitNet('loot',{type:'weapon',weapon:p.weapon,quantity:1});collected.add(p.id);p.group.removeFromParent();pickups.splice(pickups.indexOf(p),1);return;}const qty=p.type==='coins'?p.quantity:collectItem(kit.inventory,p.type,p.quantity,kit.upgrades);if(!qty)return;emitNet('loot',{type:p.type,quantity:qty});p.quantity-=qty;if(p.quantity<=0){collected.add(p.id);p.group.removeFromParent();pickups.splice(pickups.indexOf(p),1);}
 }else if(a.kind==='drop'){const item=a.item;if(item&&['ammo','grenades','potions'].includes(item.type)&&Number.isInteger(item.quantity)&&item.quantity>0&&item.quantity<25&&!pickups.some(p=>p.id===item.id)){pickup({id:String(item.id).slice(0,80),type:item.type,quantity:item.quantity,x:gp.x,y:gp.y-1.65,z:gp.z,availableAt:elapsed+2});}
 }else if(a.kind==='treasure'&&floor===100&&!boss?.alive&&treasure&&gp.distanceTo(treasure.position)<2.6)finish(true);
}
function updateRoomHome(status){
 if(!coop||missionStarted)return;
 const host=coop.role==='host';
 $('room-lion-state').textContent=host||roomConnected?'Joined':'Connecting…';
 $('room-mew-state').textContent=!host||roomConnected?'Joined':'Waiting for friend';
 $('room-start').disabled=!host||!roomConnected;
 $('room-start').textContent=host?'START MISSION':'WAITING FOR LION TO START';
 if(Date.now()<roomNoticeUntil&&status!=='closed')return;
 $('room-home-status').textContent=status==='closed'?'This room has closed. Leave and create a new room.':roomConnected?(host?'Both players are here. Start when you’re ready.':'You’re both here. Lion can start the mission.'):'Share the code or invite link with your friend.';
}
function enterCoopMission(){
 missionStarted=true;
 show('room-home',false);
 show('coop-status');
 start(0);
}
function setupCoop(){
 $('room-leave').onclick=mainMenu;
 $('room-start').onclick=()=>{if(coop?.role==='host'&&roomConnected&&!missionStarted)enterCoopMission();};
 const copyInvite=async(link)=>{
  if(!coop)return;
  const url=new URL(location.href);url.searchParams.set('room',coop.code);
  const value=link?url.href:coop.code;
  try{await navigator.clipboard.writeText(value);roomNoticeUntil=Date.now()+3000;$('room-home-status').textContent=link?'Invite link copied. Send it to your friend.':'Room code copied.';}
  catch{roomNoticeUntil=Date.now()+8000;$('invite-code').value=value;$('invite-code').focus();$('invite-code').select();$('room-home-status').textContent='Copy the selected invite using your keyboard.';}
 };
 $('room-copy-code').onclick=()=>copyInvite(false);
 $('room-copy-link').onclick=()=>copyInvite(true);

 $('coop-open').onclick=()=>show('coop-lobby');$('coop-close').onclick=()=>show('coop-lobby',false);
 const requested=new URLSearchParams(location.search).get('room');if(requested){$('room-code').value=requested.toUpperCase().replace(/[^A-Z2-9]/g,'').slice(0,8);show('coop-lobby');}
 $('coop-status').onclick=async()=>{if(!coop)return;const url=new URL(location.href);url.searchParams.set('room',coop.code);try{await navigator.clipboard.writeText(url.href);notify('INVITE LINK COPIED');}catch{notify('ROOM CODE: '+coop.code,6);}};
 const launch=async(code)=>{
  $('coop-host').disabled=$('coop-join').disabled=true;$('coop-message').textContent='Connecting to your mission…';
  const client=new CoopClient({capture:captureCoop,receive:receiveCoop,status:status=>{if(coop!==client)return;networkReady=status==='connected';roomConnected=networkReady;updateRoomHome(status);$('coop-status').textContent='ROOM '+client.code+' · '+(client.role==='host'?'LION':'MEW MEW')+'\n'+(status==='connected'?(partner?'PARTNER '+Math.ceil(partner.health)+' HP · CLICK TO COPY INVITE':'SYNCHRONIZING…'):status==='waiting'?'WAITING FOR YOUR PARTNER · CLICK TO COPY INVITE':status==='closed'?'ROOM CLOSED · RETURN TO HEADQUARTERS':status.toUpperCase()+' · MISSION HELD');}});
  try{await client.open(code);coop=client;coopRestart=guestRestart=0;pawColor=client.role==='guest'?0xc7954d:0xe6d1a0;partner=null;peerId=null;netEvents=[];lastEvent=eventId=0;guestEpoch=-1;networkReady=false;missionStarted=false;roomConnected=false;state='room';document.exitPointerLock?.();show('menu',false);show('header',false);show('hud',false);show('room-home');$('invite-code').value=client.code;updateRoomHome();partnerModel=createCoopAvatar(client.role==='host'?'mew':'lion');partnerModel.visible=false;gameScene.add(partnerModel);show('coop-lobby',false);show('coop-status',false);$('pause').querySelector('h2').textContent='Co-op controls.';$('pause').querySelector('.modal > p:not(.eyebrow)').textContent='The mission continues while your pack or controls are open. Either player can restart the floor for both teammates. Retrying restores full health and each player’s floor-entry supplies. Keep this tab open.';$('restart-floor').disabled=false;$('retry').disabled=false;client.start();}
  catch(error){client.close();coop=null;$('coop-message').textContent=error.message;}
  finally{$('coop-host').disabled=$('coop-join').disabled=false;}
 };
 $('coop-host').onclick=()=>launch();$('coop-join').onclick=()=>{const code=$('room-code').value.trim().toUpperCase();if(!/^[A-Z2-9]{8}$/.test(code)){$('coop-message').textContent='Enter your friend’s eight-character room code.';return;}launch(code);};
}
// Test hook: only exposed when the page is opened with ?debug.
if(new URLSearchParams(location.search).has("debug")){window.THREE=THREE;}
if(new URLSearchParams(location.search).has("debug"))window.__gogo={tick(n=1,dt=.05){for(let i=0;i<n;i++)update(dt,performance.now()/1000+i*dt);},start,buildFloor,explode,selectWeapon,advanceFloor,fire,igniteAt,
 get world(){return world;},get coopInfo(){return{epoch:worldEpoch,partner:partner&&{epoch:partner.epoch,floor:partner.floor,p:partner.p,health:partner.health},guestEpoch,networkReady};},get pos(){return pos;},get enemies(){return enemies;},get pickups(){return pickups;},get ride(){return elevatorRide;},get replay(){return replay;},updateReplay,stopReplay,openElevator,get armor(){return armor;},get fires(){return fires;},get state(){return state;},get floor(){return floor;},get feet(){return feet;},get weapons(){return weapons;},get health(){return health;},set health(v){health=v;},
 setView(y,p){yaw=y;pitch=p;},teleport(x,z,f=0){pos.set(x,f+1.65,z);feet=motion.feet=f;motion.grounded=true;},keys,unlock(){weapons=[...WEAPON_ORDER];for(const w of WEAPON_ORDER)if(w!=='rifle')mags[w]=magazineFor(w,wallet.upgrades);},coins(n){wallet.coins=n;},fieldAudio,radioCheck,get talk(){return talkQueue;},interact,get driving(){return driving;},get wanted(){return wanted;},crime,renderer,camera,initAudio,audio,get carAudio(){return carAudio;},say,get story(){return story;},get contacts(){return contacts;},get truck(){return truck;},get groups(){return groups;},pickTalk,closeTalk,get coins(){return wallet.coins;},set coins(v){wallet.coins=v;},get elapsed(){return elapsed;}};

// ---------- Touch controls (phones and tablets) ----------
$('map-wrap').addEventListener('click',()=>{if(state==='playing')$('map-wrap').classList.toggle('expanded');});
const touchUI=setupTouch({keys,get state(){return state;},get driving(){return!!driving;},get prompt(){return $('prompt').textContent;},get scopeable(){return!!WEAPONS[weaponId].scope;},get scoped(){return scoped;},get crouched(){return crouchHeld;},
 look(dx,dy){const k=.0047*sensitivity*(camera.fov<30?.3:1);yaw-=dx*k;pitch=Math.max(-1.3,Math.min(1.3,pitch-dy*k));},
 fire(on){if(on&&!driving){firing=true;trigger=true;}else firing=false;},jump,crouch(){crouchHeld=!crouchHeld;},reload,grenade:throwGrenade,interact,cycleWeapon:()=>cycleWeapon(1),
 scope(){scoped=WEAPONS[weaponId].scope?!scoped:false;},shield(){if(health>0){toggleShield(shield);updateHUD();}},horn(on){if(driving)carAudio.horn(driving,on);},gallery(dx){galleryAngle+=dx*.008;}});

// The story so far, shown as a card when Lion enters the tower.
let recapTimer=0;function showRecap(title){const card=$('story-card');card.querySelector('small').textContent=title;card.querySelector('div').innerHTML=recap(story).map(t=>`<p>${t}</p>`).join('');show('story-card');clearTimeout(recapTimer);recapTimer=setTimeout(()=>show('story-card',false),9000);}
$('talk-close').onclick=()=>closeTalk();
