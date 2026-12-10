import test from 'node:test';
import assert from 'node:assert/strict';
import {LEADS,LEAD_ORDER,START_CASH,pickContacts,newStory,cleanStory,offer,choose,disguiseSight,decoyGroups,entryReport,entryMessage,recap,revealsFloor,inGateZone,insideBaseWalls,INTRO} from '../dist/story.js';
import {generateCity} from '../dist/city-plan.js';
import {outdoorLayout,BASE} from '../dist/base-plan.js';
const plan=generateCity(7);
test('four contacts live in four different shops of the right kind, a short walk from the start',()=>{
 const c=pickContacts(plan,BASE.spawn);assert.deepEqual(Object.keys(c).sort(),[...LEAD_ORDER].sort());assert.equal(new Set(Object.values(c)).size,4);
 for(const [k,id]of Object.entries(c)){const b=plan.buildings.find(b=>b.id===id);assert.equal(b.shop,LEADS[k].shop);assert.ok(b.nodes,'enterable');assert.ok(Math.hypot(b.x-BASE.spawn.x,b.z-BASE.spawn.z)<420,`${k} is ${Math.round(Math.hypot(b.x-BASE.spawn.x,b.z-BASE.spawn.z))} m away`);}
 assert.ok(INTRO.length>=6);for(const k of LEAD_ORDER)assert.ok(LEADS[k].pitch.length>=2&&LEADS[k].objective);
});
test('the starting cash buys one paid way in or a combination; no deal can be taken twice',()=>{
 let s=newStory(),coins=START_CASH;assert.ok(offer(s,'disguise',coins).options.some(o=>o.id==='buy'&&!o.disabled));
 let r=choose(s,'blueprints','buy',coins);assert.ok(r.ok);s=r.story;coins=r.coins;assert.equal(coins,40);assert.ok(s.blueprints);
 r=choose(s,'alarm','buy',coins);assert.ok(r.ok);s=r.story;coins=r.coins;assert.equal(coins,10);assert.equal(s.alarm,'armed');
 assert.ok(offer(s,'disguise',coins).options.find(o=>o.id==='buy').disabled,'cannot afford the uniform now');assert.equal(choose(s,'disguise','buy',coins).ok,false);
 r=choose(s,'disguise','steal',coins);assert.ok(r.ok);assert.equal(r.heat,2,'stealing it brings the bears');assert.equal(r.coins,10);
 r=choose(r.story,'truck','take',r.coins);assert.ok(r.ok&&r.story.truck==='taken');assert.equal(choose(r.story,'truck','take',99).ok,false);assert.ok(offer(r.story,'truck',99).done);
});
test('the uniform fools bears at a distance, invites suspicion up close, and fails when wanted or after a shot',()=>{
 assert.ok(disguiseSight({worn:true,distance:12}).fooled);assert.equal(disguiseSight({worn:false,distance:12}).fooled,false);
 assert.equal(disguiseSight({worn:true,distance:12,wanted:1}).fooled,false,'every bear has your description');
 assert.ok(disguiseSight({worn:true,distance:20,sinceShot:1}).blown);
 let s=0,blown=false,t=0;while(!blown&&t<10){const r=disguiseSight({worn:true,distance:2,suspicion:s,dt:.1});s=r.suspicion;blown=r.blown;t+=.1;}assert.ok(blown&&t>.8&&t<3,`blown after ${t.toFixed(1)} s nose to nose`);
 assert.ok(disguiseSight({worn:true,distance:10,suspicion:1,dt:1}).suspicion<1,'suspicion fades with distance');
});
test('the false alarm pulls the patrols nearest the gate and leaves sentries and city squads alone',()=>{
 const l=outdoorLayout(7),picked=decoyGroups(l.groups,l.rooms);assert.ok(picked.length>=4);assert.ok(picked.every(g=>!g.city&&!g.stationary));
 assert.ok(picked.some(g=>g.id==='gate'),'the gate squad goes');
});
test('entering the base: quiet or loud, and the recap tells the story the player chose',()=>{
 assert.ok(inGateZone(0,170)&&!inGateZone(0,260));assert.ok(insideBaseWalls(0,100)&&!insideBaseWalls(0,200));
 let s=choose(newStory(),'truck','take',0).story;s.truck='inside';let e=entryReport(s,{inTruck:true});assert.deepEqual(e,{quiet:true,heat:0,via:'truck'});assert.match(entryMessage(e),/SUPPLY TRUCK/);
 e=entryReport(newStory(),{wanted:3});assert.equal(e.quiet,false);assert.match(entryMessage(e),/LOCKDOWN/);
 s.entry=entryReport(s,{inTruck:true});s.truck='used';const text=recap(s).join(' ');assert.match(text,/laundry truck carried you/);assert.match(text,/unseen/);
 assert.deepEqual(recap(newStory()),['You went in with nothing but nerve.']);
 const b=choose(newStory(),'blueprints','buy',80).story;assert.ok(revealsFloor(b,1)&&revealsFloor(b,5)&&!revealsFloor(b,6)&&!revealsFloor(newStory(),1));
});
test('story saves are cleaned: unknown values dropped, transient states settled',()=>{
 const c=cleanStory({started:true,leads:{disguise:'buy',hack:'x',truck:'nope'},disguise:'worn',truck:'taken',alarm:'fired',lost:['alarm','evil'],sabotaged:9,entry:{quiet:1,heat:12,via:'magic'}});
 assert.deepEqual(c.leads,{disguise:'buy'});assert.equal(c.truck,'none');assert.equal(c.alarm,'spent');assert.deepEqual(c.lost,['alarm']);assert.equal(c.sabotaged,3);assert.deepEqual(c.entry,{quiet:true,heat:5,via:null});
 assert.deepEqual(cleanStory(null),newStory());
});
