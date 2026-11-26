import test from 'node:test';
import assert from 'node:assert/strict';
import {floorConfig,blastDamage,canAscend,safeCheckpoint} from '../dist/rules.js';
test('100 floors are valid; only the final floor has Gogo',()=>{for(let n=1;n<=100;n++){const c=floorConfig(n);assert.equal(c.floor,n);assert.equal(c.boss,n===100);assert.ok(c.count>=2&&c.count<=7);assert.ok(c.zone>=0&&c.zone<=4);assert.ok(c.fireInterval>=1.1);}assert.equal(floorConfig(100).count,2);});
test('ascending is locked by guards, boss, and the 100-floor ceiling',()=>{assert.equal(canAscend(1,3,false),false);assert.equal(canAscend(1,0,false),true);assert.equal(canAscend(99,0,false),true);assert.equal(canAscend(99,0,true),false);assert.equal(canAscend(100,0,false),false);});
test('explosions have falloff and no damage outside radius',()=>{assert.equal(blastDamage(0,6,100),100);assert.ok(blastDamage(2,6,100)>blastDamage(4,6,100));assert.equal(blastDamage(6,6,100),0);assert.equal(blastDamage(100,6,100),0);});
test('saved progress is bounded and rejects corrupt data',()=>{for(const value of [null,undefined,'garbage','-1','0','101','2.5'])assert.equal(safeCheckpoint(value),1);assert.equal(safeCheckpoint('45'),45);assert.equal(safeCheckpoint('100'),100);});
