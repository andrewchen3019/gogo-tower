import {generateLayout} from './layout.js';
// Floor plans are pure data: generating the next one here keeps the main thread free.
self.onmessage=e=>{const {id,floor,seed}=e.data;try{self.postMessage({id,layout:generateLayout(floor,seed)});}catch(err){self.postMessage({id,error:String(err)});}};
