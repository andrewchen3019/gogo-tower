import test from 'node:test';
import assert from 'node:assert/strict';
import {toPhonemes,letterToSound,synthesize,estimateDuration,numberWords,VOICES,LEXICON} from '../dist/voice.js';
import {engineRpm,GEARS} from '../dist/car-audio.js';
import {LINES} from '../dist/dialogue.js';
test('speech uses real pronunciations, with rules for names and numbers',()=>{
 assert.deepEqual(toPhonemes('Watch where you are going!').map(w=>w.word),['watch','where','you','are','going']);
 assert.deepEqual(LEXICON.get('lion'),['L','AY1','AH0','N']);assert.equal(toPhonemes('Lion!').at(-1).pause,'!');
 assert.ok(letterToSound('mochi').length>=3);assert.ok(letterToSound('sprout').includes('S'));assert.equal(numberWords(42),'forty two');
 // Every word the bears say is either in the lexicon or pronounceable by rule.
 for(const line of Object.values(LINES).flat())for(const w of toPhonemes(line.replace(/\{\w+\}/g,'')))assert.ok(w.ph.length,w.word);
});
test('rendered speech is clean audio whose timing follows the text and the voice',()=>{
 const a=synthesize('Hey! Watch where you are going!',VOICES.civilian,3);assert.ok(a.samples.length>a.rate*.8);let peak=0;for(const x of a.samples){assert.ok(Number.isFinite(x));peak=Math.max(peak,Math.abs(x));}assert.ok(peak>.5&&peak<=1);
 assert.deepEqual(synthesize('Hello there.',VOICES.bear,2).samples,synthesize('Hello there.',VOICES.bear,2).samples);
 assert.ok(Math.abs(estimateDuration('Hello there.',VOICES.bear)-synthesize('Hello there.',VOICES.bear,2).duration)<.01);
 assert.ok(estimateDuration('Check those rooms. Stay together.',VOICES.gogo)>estimateDuration('Check those rooms. Stay together.',VOICES.civilian),'Gogo speaks slowly');
 assert.ok(estimateDuration('bad')>estimateDuration('bat'),'vowels are longer before voiced consonants');
});
test('engines rev through the gears as the car speeds up',()=>{const g={gear:1};let last=null,shifts=0;
 for(let v=0;v<=45;v+=.5){const r=engineRpm(v,1,g);assert.ok(r.rpm>=800&&r.rpm<=6800,`${v}: ${r.rpm}`);if(r.shifted)shifts++;if(last&&!r.shifted)assert.ok(r.rpm>=last.rpm-1,'rpm rises within a gear');last=r;}
 assert.ok(shifts>=4);assert.equal(g.gear,GEARS.length-1);assert.ok(engineRpm(0,0,{gear:1}).rpm<1000,'idle');
});
