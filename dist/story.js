// The city opening: how Lion gets into Gogo's base is the player's choice. A handler, Juniper,
// points to four people in Gogo City; each offers a different way in, at a different price.
// Whatever the player picks changes how the base plays (and a little of the tower). Pure data and
// rules, no three.js, so the tests can drive it.
export const HANDLER={name:'JUNIPER',voice:{f0:196,scale:1.12,breath:.2,rough:.08,rate:1,tilt:.32}};
export const START_CASH=80;
export const LEADS={
 disguise:{shop:'fashion',contact:'Velvet',species:'fox',title:'The Disguise',short:'DISGUISE',
  voice:{f0:176,scale:1.08,breath:.18,rough:.05,rate:1.02,tilt:.3},
  brief:'Velvet the tailor can dress you as a bear.',
  pitch:['Juniper sent you? Then you need a uniform.','Bear Patrol issue, my own stitching. From ten paces, you are just another bear.','Up close they will smell the mane. And the moment you fire, it is over.'],
  options:[{id:'buy',label:'Buy the uniform',cost:60},{id:'steal',label:'Grab it and run',heat:2},{id:'leave',label:'Not yet'}],
  accept:{buy:'Wear it well. Walk like you are bored.',steal:'Hey! Thief! Somebody call the bears!'},
  objective:'Walk in through the gate in uniform · keep your distance and do not fire'},
 truck:{shop:'garage',contact:'Bramble',species:'dog',title:'The Supply Truck',short:'TRUCK',
  voice:{f0:138,scale:1.02,breath:.14,rough:.2,rate:.97,tilt:.4},
  brief:'Bramble at the motor shop has a supply truck the gate guards wave through.',
  pitch:['You want the base? I run their laundry truck. Twice a week, right through the gate.','The guards never look inside. But they notice a truck full of holes.','Bring it in clean, and do not drive it in with the whole town chasing you.'],
  options:[{id:'take',label:'Take the truck'},{id:'leave',label:'Not yet'}],
  accept:{take:'Keys are in it. It is the white van out front.'},
  objective:'Drive the supply truck to the base gate · no damage, no stars'},
 blueprints:{shop:'books',contact:'Hazel',species:'mouse',title:'The Blueprints',short:'BLUEPRINTS',
  voice:{f0:250,scale:1.17,breath:.22,rough:.05,rate:1.08,tilt:.28},
  brief:'Hazel at the bookshop has the base blueprints.',
  pitch:['The base plans? Filed under architecture, between birds and boats.','They show every patrol route, and how each generator can be shut down quietly by paw.','No bang, no fire. Just walk up and pull the fuses.'],
  options:[{id:'buy',label:'Buy the blueprints',cost:40},{id:'leave',label:'Not yet'}],
  accept:{buy:'Return them when you are done. Or do not. I made copies.'},
  objective:'Blueprints: every bear shows on your radar in the base · hold USE at a generator to shut it down quietly'},
 alarm:{shop:'police',contact:'Pickles',species:'panda',title:'The False Alarm',short:'FALSE ALARM',
  voice:{f0:132,scale:.99,breath:.16,rough:.12,rate:.96,tilt:.42},
  brief:'Pickles works dispatch at the bear precinct and can fake a call that pulls patrols away.',
  pitch:['I answer the bear radio here. I could take a very urgent call.','A robbery on the far side of town. Every squad near the gate would go running.','It holds them about three minutes. I will make the call when you get close to the gate.'],
  options:[{id:'buy',label:'Pay for the call',cost:30},{id:'leave',label:'Not yet'}],
  accept:{buy:'Get near the gate. Then watch them run.'},
  objective:'Get near the base gate · the false alarm pulls patrols away for three minutes'}
};
export const LEAD_ORDER=['disguise','truck','blueprints','alarm'];
export const INTRO=[
 'Lion, it is Juniper. That base is Gogo\'s front door, and you cannot just walk through it.',
 'I know four people in this city who can get you inside. They are marked with a star on your radar.',
 ...LEAD_ORDER.map(k=>LEADS[k].brief),
 'I wired you eighty coins. Pick your way in, or go in loud. Your call.'];
// The building that hosts each contact: the nearest shop of the right kind to the start, one per lead.
export function pickContacts(plan,spawn={x:-10,z:282}){const out={},used=new Set();
 for(const k of LEAD_ORDER){const list=plan.buildings.filter(b=>b.shop===LEADS[k].shop&&b.nodes&&!used.has(b.id)).sort((a,b)=>Math.hypot(a.x-spawn.x,a.z-spawn.z)-Math.hypot(b.x-spawn.x,b.z-spawn.z));if(list[0]){out[k]=list[0].id;used.add(list[0].id);}}return out;}
export function newStory(){return{v:1,started:false,cash:false,leads:{},disguise:'none',truck:'none',blueprints:false,alarm:'none',lost:[],entry:null,sabotaged:0};}
const STATES={disguise:['none','worn','blown'],truck:['none','taken','inside','used','lost'],alarm:['none','armed','fired','spent']};
export function cleanStory(raw){const s=newStory();if(!raw||typeof raw!=='object')return s;s.started=!!raw.started;s.cash=!!raw.cash;s.blueprints=!!raw.blueprints;s.sabotaged=Math.max(0,Math.min(3,raw.sabotaged|0));
 for(const [k,v]of Object.entries(STATES))if(v.includes(raw[k]))s[k]=raw[k];
 // A truck mid-drive or a call still pending does not survive a reload; the deal itself does.
 if(s.truck==='taken')s.truck='none';if(s.alarm==='fired')s.alarm='spent';
 for(const k of LEAD_ORDER)if(raw.leads&&['buy','steal','take'].includes(raw.leads[k]))s.leads[k]=raw.leads[k];
 if(Array.isArray(raw.lost))s.lost=raw.lost.filter(k=>LEADS[k]);
 if(raw.entry&&typeof raw.entry==='object')s.entry={quiet:!!raw.entry.quiet,heat:Math.max(0,Math.min(5,raw.entry.heat|0)),via:LEAD_ORDER.includes(raw.entry.via)?raw.entry.via:null};
 return s;}
// What a contact offers right now (already done, unaffordable, lost).
export function offer(story,lead,coins){const L=LEADS[lead];if(story.lost.includes(lead))return{closed:true,options:[]};if(story.leads[lead])return{done:true,options:[{id:'leave',label:'Thanks'}]};
 return{options:L.options.map(o=>({...o,disabled:o.cost>coins,label:o.cost?`${o.label} · ${o.cost} coins`:o.heat?`${o.label} · ${'★'.repeat(o.heat)}`:o.label}))};}
// Accepts a deal. Returns the new state, coins and wanted heat to add, or {ok:false}.
export function choose(story,lead,option,coins){const L=LEADS[lead],o=L?.options.find(x=>x.id===option);if(!o||option==='leave'||story.leads[lead]||story.lost.includes(lead))return{ok:false,story,coins,heat:0};
 if(o.cost&&coins<o.cost)return{ok:false,story,coins,heat:0,reason:'coins'};
 const s=structuredClone(story);s.leads[lead]=option;
 if(lead==='disguise')s.disguise='worn';if(lead==='truck')s.truck='taken';if(lead==='blueprints')s.blueprints=true;if(lead==='alarm')s.alarm='armed';
 return{ok:true,story:s,coins:coins-(o.cost||0),heat:o.heat||0,line:L.accept[option]};}
// Disguise: bears read a uniformed lion as one of their own beyond arm's length. Closer, they grow
// suspicious; a lion who is wanted, or who just fired, fools nobody.
export const DISGUISE={close:4.5,blowAt:1.4,shotMemory:4};
export function disguiseSight({worn,distance,wanted=0,sinceShot=99,suspicion=0,dt=0}){
 if(!worn||wanted>0)return{fooled:false,suspicion:0,blown:false};
 if(sinceShot<DISGUISE.shotMemory)return{fooled:false,suspicion,blown:true};
 if(distance>DISGUISE.close)return{fooled:true,suspicion:Math.max(0,suspicion-dt*.5),blown:false};
 const s=suspicion+dt*(.6+(DISGUISE.close-distance)*.45);return{fooled:s<DISGUISE.blowAt,suspicion:s,blown:s>=DISGUISE.blowAt};}
// The squads the false alarm sends away: roaming base patrols, the ones nearest the gate first.
export function decoyGroups(groups,rooms,gate={x:0,z:150},share=.6){const base=groups.filter(g=>!g.city&&!g.stationary&&!g.chase&&g.id!=='boss'&&g.id!=='carry');
 const d=g=>{const r=rooms[g.room];return r?Math.hypot(r.x-gate.x,r.z-gate.z):1e9;};return base.sort((a,b)=>d(a)-d(b)).slice(0,Math.max(1,Math.round(base.length*share)));}
export const GATE={x0:-12,x1:12,z0:150,z1:186};
export const inGateZone=(x,z)=>x>GATE.x0&&x<GATE.x1&&z>GATE.z0&&z<GATE.z1;
export const insideBaseWalls=(x,z)=>Math.abs(x)<150&&z>-150&&z<159;
// How Lion got in, decided the moment Lion crosses into the base.
export function entryReport(story,{wanted=0,seenAtGate=false,inTruck=false}){const via=inTruck&&story.truck==='inside'?'truck':story.disguise==='worn'?'disguise':story.alarm==='fired'?'alarm':null;
 return{quiet:wanted===0&&!seenAtGate,heat:wanted,via};}
export function entryMessage(entry){if(!entry)return'';if(!entry.quiet)return entry.heat?'YOU BROUGHT THE HEAT · THE BASE IS ON LOCKDOWN':'SPOTTED AT THE GATE · THE BASE IS ON ALERT';
 return{truck:'WAVED THROUGH IN THE SUPPLY TRUCK · NOBODY KNOWS YOU ARE HERE',disguise:'JUST ANOTHER BEAR IN UNIFORM · YOU ARE IN',alarm:'THE GATE IS DESERTED · YOU ARE IN'}[entry.via]||'YOU SLIPPED IN · NOBODY KNOWS YOU ARE HERE';}
// The story so far, for the tower entrance and the end screen.
export function recap(story){const out=[],L=story.leads;
 if(!Object.keys(L).length&&!story.entry)return['You went in with nothing but nerve.'];
 if(L.disguise)out.push(L.disguise==='steal'?'You stole a bear uniform from Velvet\'s boutique.':'Velvet tailored you a bear uniform.');
 if(L.truck)out.push(story.truck==='inside'||story.truck==='used'?'Bramble\'s laundry truck carried you through the gate.':'You borrowed Bramble\'s laundry truck.');
 if(L.blueprints)out.push(story.sabotaged?`Hazel's blueprints let you pull the fuses on ${story.sabotaged} generator${story.sabotaged>1?'s':''}.`:'Hazel sold you the base blueprints.');
 if(L.alarm)out.push(story.alarm==='fired'||story.alarm==='spent'?'Pickles faked a robbery and the gate squads went running.':'Pickles was ready to fake a call.');
 for(const k of story.lost)out.push(`${LEADS[k].contact} never got to help.`);
 if(story.entry)out.push(story.entry.quiet?'You slipped into the base unseen.':story.entry.heat?`You stormed the base with ${story.entry.heat} star${story.entry.heat>1?'s':''} of heat behind you.`:'The gate guards saw you coming.');
 if(story.disguise==='worn')out.push('The uniform is still holding.');else if(story.disguise==='blown')out.push('Your disguise did not last.');
 return out;}
// Tower carry-overs: the blueprints map the first floors; the uniform holds until it is blown.
export const BLUEPRINT_FLOORS=5;
export const revealsFloor=(story,floor)=>!!story?.blueprints&&floor>=1&&floor<=BLUEPRINT_FLOORS;
// What ordinary shopkeepers say when you talk to them: gossip that points toward the four ways in.
export const TIPS=['Velvet makes the bears\' uniforms. Half the patrol buys from her.','Bramble\'s laundry truck goes in and out of that base twice a week.','Hazel has every map in this city. Even the ones she should not.','The dispatcher at the precinct, Pickles, hates Gogo more than anyone.','The gate guards never search a laundry truck. Too smelly.','Bears are not great with faces. Uniforms, though, they notice.','Those generators hum all night. Without them, the tower doors stay shut.','If the bears are after you, lie low for a while. They lose interest.'];
