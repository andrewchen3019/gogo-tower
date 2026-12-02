import test from 'node:test';
import assert from 'node:assert/strict';
import {stickKeys,stickTurn,stickSteer} from '../dist/touch.js';
test('on foot the stick walks forward and back, sprints at full push, and turns you when pushed sideways',()=>{
 assert.equal(stickKeys(.1,-.1).size,0,'dead zone');
 assert.deepEqual([...stickKeys(0,-.6)],['KeyW']);assert.deepEqual([...stickKeys(0,.6)],['KeyS']);assert.ok(stickKeys(0,-1).has('ShiftLeft'),'full push sprints');
 assert.equal(stickKeys(-1,0).size,0,'pure sideways does not walk');
 assert.equal(stickTurn(.1),0);assert.ok(stickTurn(-1)>2,'full left turns left fast');assert.ok(stickTurn(1)<-2);assert.ok(Math.abs(stickTurn(.4))<Math.abs(stickTurn(.8)),'more push, faster turn');
});
test('in a car the stick is an analog wheel and pedals',()=>{
 assert.deepEqual([...stickKeys(0,-.6,true)],['KeyW']);assert.deepEqual([...stickKeys(0,.7,true)],['KeyS']);assert.equal(stickKeys(-.9,0,true).size,0);
 assert.equal(stickSteer(.05),0);assert.ok(stickSteer(-.5)>0&&stickSteer(-.5)<stickSteer(-1));assert.equal(stickSteer(-1),1);assert.equal(stickSteer(1),-1);
});
