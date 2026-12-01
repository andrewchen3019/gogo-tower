import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CityLife} from '../dist/city-life.js';
import {generateCity} from '../dist/city-plan.js';
const plan=generateCity(7);
function crowd(){const said=[];const life=new CityLife(new THREE.Scene(),plan);life.say=(n,t)=>said.push(t);return{life,said};}
const ctx=(p,extra={})=>({player:p,aim:null,cars:[],blocked:()=>false,playerSpeed:0,wanted:0,driving:false,...extra});
test('walking into a pedestrian shoves them aside; sprinting knocks them down, and they get up and complain',()=>{
 const {life,said}=crowd();const w=plan.walk.nodes[5],n=life.spawn(null,{x:w.x,z:w.z,still:true});
 let b=life.bump(n.x-.4,n.z,4.6,0,4.6,'player');assert.ok(b.shoved&&!b.knocked);assert.ok(n.x>w.x+.15,'pushed out of the way');assert.ok(said.length>=1,'they say something');
 n.stumble=0;life.time+=10;b=life.bump(n.x-.3,n.z,7,0,7,'player');assert.equal(b.knocked,n);assert.equal(n.state,'down');
 const p={x:n.x-3,z:n.z};let lowest=0;for(let i=0;i<120;i++){life.update(.05,ctx(p));lowest=Math.min(lowest,n.model.rotation.x);}
 assert.ok(lowest<-1.4,'falls flat on the back');assert.ok(['complain','idle','walk'].includes(n.state),n.state);assert.equal(n.model.rotation.x,0,'back on their feet');
 assert.ok(said.some(t=>/watch|wrong|kidding|back|rude|lion/i.test(t)),said.join(' | '));
});
test('pedestrians notice you, react to sprinting and crowding, and fear a wanted lion',()=>{
 const {life,said}=crowd();const w=plan.walk.nodes[40],n=life.spawn(null,{x:w.x,z:w.z,still:true});n.state='idle';
 for(let i=0;i<60;i++)life.update(.05,ctx({x:n.x+1.2,z:n.z}));assert.ok(said.length>=1,'close by for a while: they speak up');
 const m=life.spawn(null,{x:w.x+30,z:w.z+30,still:true});m.state='idle';life.update(.05,ctx({x:m.x+3,z:m.z},{wanted:3}));assert.equal(m.state,'cower');
 const o=life.spawn(null,{x:w.x+60,z:w.z,still:true});o.state='idle';const bear=life.bump(o.x-.3,o.z,4,0,4,'bear');assert.equal(bear.knocked,o,'a charging bear bowls people over');
});
