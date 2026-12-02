import test from 'node:test';
import assert from 'node:assert/strict';
import {stickKeys} from '../dist/touch.js';
test('the touch stick maps to movement keys with a dead zone, diagonals and sprint at full push',()=>{
 assert.equal(stickKeys(.1,-.1).size,0,'dead zone');
 assert.deepEqual([...stickKeys(0,-.6)],['KeyW']);assert.deepEqual([...stickKeys(0,.6)],['KeyS']);
 assert.deepEqual([...stickKeys(-.5,-.5)].sort(),['KeyA','KeyW']);assert.ok(stickKeys(0,-1).has('ShiftLeft'),'full push sprints');
 assert.ok(!stickKeys(.32,-.8).has('KeyD'),'walking forward with a slight sideways thumb does not strafe');
 assert.ok(stickKeys(.32,-.8,true).has('KeyD'),'while driving the same thumb steers');assert.ok(!stickKeys(0,-1,true).has('ShiftLeft'));
});
