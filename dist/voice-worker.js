import {synthesize} from './voice.js';
// Renders speech off the main thread so a new line never stalls a frame.
self.onmessage=e=>{const {id,text,voice,seed}=e.data;const r=synthesize(text,voice,seed);const copy=new Float32Array(r.samples);self.postMessage({id,samples:copy,rate:r.rate},[copy.buffer]);};
