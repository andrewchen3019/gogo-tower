// Spatial Web Audio: HRTF positioning, wall occlusion (muffling), synthesized bear voices,
// walkie-talkie radio processing, door foley, fire crackle and surface-dependent footsteps.
const CLIPS={contact:'Contact! Lion spotted! Move up!',search:'Check those rooms. Stay together.',flank:'Cover me! Moving to flank!',hit:'Oof! I am hit!',down:'Aah! Bear down!',answer:'Copy that. Searching the next room.'};
const FORMANTS={a:[730,1090,2440],e:[530,1840,2480],i:[300,2200,2950],o:[570,840,2410],u:[320,870,2240],y:[300,2200,2950]};
// Occlusion: each wall between source and listener lowers the cutoff and the level.
export function occlusionFilter(walls){return walls<=0?{cutoff:17000,gain:1}:walls===1?{cutoff:950,gain:.52}:walls===2?{cutoff:560,gain:.32}:{cutoff:360,gain:.2};}
export function syllables(text){const out=[];for(const raw of text.split(/\s+/)){const word=raw.toLowerCase();if(!word)continue;const groups=word.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy]*$)?/g)||[word];groups.forEach((g,i)=>out.push({text:g,vowel:(g.match(/[aeiouy]/)||['a'])[0],hiss:/^[szfh]|sh|ch|th/.test(g),stop:/^[tkpbdgc]/.test(g),end:i===groups.length-1,pause:/[,.;:!?]$/.test(raw)&&i===groups.length-1?(/[.!?]$/.test(raw)?.22:.13):0,stress:raw.endsWith('!')}));}return out;}
export class FieldAudio{
 constructor(audio,caption){this.audio=audio;this.caption=caption;this.buffers={};this.active=new Set();this.emitters=new Set();this.loaded=false;this.wind=null;this.fire=null;this.occlude=()=>0;this.clock=0;this.speakers=new Map();this.listener={x:0,y:1.65,z:0,yaw:0};this.voices=0;}
 async load(){if(this.loaded||!this.audio.ctx)return;this.loaded=true;await Promise.all(Object.keys(CLIPS).map(async k=>{try{const r=await fetch('assets/audio/'+k+'.wav');if(!r.ok)throw new Error('Voice missing');this.buffers[k]=await this.audio.ctx.decodeAudioData(await r.arrayBuffer());}catch{this.buffers[k]=null;}}));}
 get ready(){return this.audio.enabled&&this.audio.ctx;}
 setOcclusion(fn){this.occlude=fn;}
 setListener(p,yaw){const c=this.audio.ctx;this.listener={x:p.x,y:p.y,z:p.z,yaw};if(!c)return;const l=c.listener,fx=-Math.sin(yaw),fz=-Math.cos(yaw),t=c.currentTime;if(l.positionX){l.positionX.setTargetAtTime(p.x,t,.02);l.positionY.setTargetAtTime(p.y,t,.02);l.positionZ.setTargetAtTime(p.z,t,.02);l.forwardX.setTargetAtTime(fx,t,.02);l.forwardY.setTargetAtTime(0,t,.02);l.forwardZ.setTargetAtTime(fz,t,.02);l.upX.value=0;l.upY.value=1;l.upZ.value=0;}else{l.setPosition(p.x,p.y,p.z);l.setOrientation(fx,0,fz,0,1,0);}}
 distance(p){const l=this.listener;return Math.hypot(p.x-l.x,(p.y??l.y)-l.y,p.z-l.z);}
 // Builds input -> occlusion lowpass -> gain -> HRTF panner -> destination.
 spatial(source,{ref=2.2,rolloff=1.05,max=80,occlude=true,volume=1}={}){
  const c=this.audio.ctx,input=c.createGain(),filter=c.createBiquadFilter(),gain=c.createGain(),panner=c.createPanner();filter.type='lowpass';panner.panningModel='HRTF';panner.distanceModel='inverse';panner.refDistance=ref;panner.rolloffFactor=rolloff;panner.maxDistance=max;
  const pos=typeof source==='function'?source:()=>source;const e={input,filter,gain,panner,pos,volume,walls:0,occlude,place(){const p=pos();if(!p)return;const t=c.currentTime;if(panner.positionX){panner.positionX.setTargetAtTime(p.x,t,.03);panner.positionY.setTargetAtTime(p.y??1.5,t,.03);panner.positionZ.setTargetAtTime(p.z,t,.03);}else panner.setPosition(p.x,p.y??1.5,p.z);},refresh:(instant=false)=>{const p=pos();if(!p)return;e.walls=occlude?this.occlude(p):0;const o=occlusionFilter(e.walls),t=c.currentTime;if(instant){filter.frequency.value=o.cutoff;gain.gain.value=o.gain*volume;}else{filter.frequency.setTargetAtTime(o.cutoff,t,.08);gain.gain.setTargetAtTime(o.gain*volume,t,.08);}},dispose:()=>{this.emitters.delete(e);for(const n of [input,filter,gain,panner])try{n.disconnect();}catch{}}};
  input.connect(filter);filter.connect(gain);gain.connect(panner);panner.connect(c.destination);const p=pos();if(panner.positionX&&p){panner.positionX.value=p.x;panner.positionY.value=p.y??1.5;panner.positionZ.value=p.z;}e.refresh(true);this.emitters.add(e);return e;
 }
 update(dt){if(!this.audio.ctx)return;this.clock-=dt;const refresh=this.clock<=0;if(refresh)this.clock=.15;for(const e of this.emitters){e.place();if(refresh)e.refresh();}}
 noise(duration,frequency,volume,type='lowpass',pan=0,dest=null,at=0){const a=this.audio;if(!a.enabled||!a.ctx)return;const c=a.ctx,t=c.currentTime+at,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=a.noise;f.type=type;f.frequency.value=frequency;s.connect(f);f.connect(g);let p=null;if(dest)g.connect(dest);else{p=c.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(c.destination);}g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(volume,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+duration);s.start(t,Math.random()*.7);s.stop(t+duration+.02);s.onended=()=>{s.disconnect();f.disconnect();g.disconnect();p?.disconnect();};}
 tone(type,f0,f1,duration,volume,dest,at=0){const c=this.audio.ctx,t=c.currentTime+at,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+duration);g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(dest);o.start(t);o.stop(t+duration+.02);o.onended=()=>{o.disconnect();g.disconnect();};}
 oneShot(pos,duration,build,opts={}){if(!this.ready)return;const e=this.spatial(pos,opts);build(e.input);setTimeout(()=>e.dispose(),(duration+.4)*1000);return e;}
 footstep(surface,sprint=false){if(!this.ready)return;const soft=['carpet','rubber'].includes(surface),metal=surface==='stairs';this.noise(.08,soft?230:metal?1800:950,soft?.045:.11);this.noise(.18,soft?650:2300,soft?.022:.038,'highpass',(Math.random()-.5)*.22);const c=this.audio.ctx;this.tone('sine',metal?170:100,soft?35:55,.12,sprint?.13:.085,c.destination);}
 // Positional gunfire and explosions, muffled through walls.
 gunshot(pos,heavy=false){this.oneShot(pos,.5,input=>{this.noise(heavy?.3:.14,heavy?900:2200,heavy?.9:.55,'lowpass',0,input);this.tone('triangle',heavy?140:220,50,.12,.35,input);},{ref:3.5,rolloff:.9});}
 blast(pos){this.oneShot(pos,1.6,input=>{this.noise(1.4,450,1.6,'lowpass',0,input);this.tone('sine',85,22,.8,1.2,input);},{ref:5,rolloff:.7});}
 // Doors: latch, hinge creak, air movement and a solid thud when they shut.
 door(pos,action,heavy=false){if(!this.ready)return;const c=this.audio.ctx;this.oneShot(pos,1.2,input=>{
  const latch=(at,v=.5)=>{this.noise(.03,3200,v,'highpass',0,input,at);this.tone('square',1900,1400,.025,.06,input,at);};
  const creak=(at,dur,up)=>{const t=c.currentTime+at,o=c.createOscillator(),f=c.createBiquadFilter(),g=c.createGain(),lfo=c.createOscillator(),lg=c.createGain();o.type='sawtooth';const base=heavy?95:140;o.frequency.setValueAtTime(up?base:base*1.7,t);o.frequency.linearRampToValueAtTime(up?base*1.8:base,t+dur);lfo.frequency.value=17+Math.random()*9;lg.gain.value=base*.12;lfo.connect(lg);lg.connect(o.frequency);f.type='bandpass';f.frequency.value=heavy?650:900;f.Q.value=6;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.09,t+.05);g.gain.setValueAtTime(.08,t+dur*.7);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(f);f.connect(g);g.connect(input);o.start(t);lfo.start(t);o.stop(t+dur+.05);lfo.stop(t+dur+.05);o.onended=()=>{o.disconnect();f.disconnect();g.disconnect();lfo.disconnect();lg.disconnect();};};
  if(action==='open'){latch(0,.55);creak(.05,.55,true);this.noise(.4,500,.12,'lowpass',0,input,.08);}
  else if(action==='close'){creak(0,.45,false);this.noise(.3,420,.1,'lowpass',0,input);}
  else if(action==='shut'){this.tone('sine',heavy?70:95,32,.22,.75,input);this.noise(.12,320,.5,'lowpass',0,input);latch(.02,.4);}
  else if(action==='locked'){for(let i=0;i<3;i++){latch(i*.09,.5);this.tone('square',820,760,.04,.05,input,i*.09+.01);}this.tone('sine',110,60,.12,.25,input,.25);}
  else if(action==='slide-open'||action==='slide-close'){this.noise(.7,260,.22,'lowpass',0,input);this.tone('triangle',action==='slide-open'?70:90,action==='slide-open'?95:60,.6,.12,input);latch(action==='slide-open'?0:.62,.25);}
  else if(action==='break'){this.noise(.5,1600,.6,'bandpass',0,input);this.tone('triangle',200,60,.3,.4,input);}
 },{ref:2.4,rolloff:1});}
 // Fire: looped crackle and random pops at the nearest fire.
 fireLevel(pos,level){const a=this.audio;if(!a.ctx)return;const c=a.ctx;if(!this.fire){const e=this.spatial(()=>this.firePos,{ref:2,rolloff:1.1});const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=a.noise;s.loop=true;f.type='bandpass';f.frequency.value=1700;f.Q.value=.6;s.connect(f);f.connect(g);g.connect(e.input);g.gain.value=0;s.start();this.fire={e,g,pop:0};}this.firePos=pos||this.firePos||{x:0,y:0,z:0};const t=c.currentTime;this.fire.g.gain.setTargetAtTime(a.enabled&&pos?Math.min(.9,level)*.5:0,t,.2);if(a.enabled&&pos&&level>.02){this.fire.pop-=.2;if(Math.random()<.6*level){const at=Math.random()*.2;this.noise(.02+Math.random()*.03,2500+Math.random()*2500,.25+Math.random()*.4*level,'highpass',0,this.fire.e.input,at);}}}
 ambience(strength,pan=0,outside=false){const a=this.audio;if(!a.ctx)return;const c=a.ctx;if(!this.wind){const s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),p=c.createStereoPanner();s.buffer=a.noise;s.loop=true;f.type='lowpass';f.frequency.value=550;s.connect(f);f.connect(g);g.connect(p);p.connect(c.destination);g.gain.value=0;s.start();this.wind={s,f,g,p};}const t=c.currentTime,gust=.72+.22*Math.sin(t*.41)+.08*Math.sin(t*1.7);this.wind.g.gain.setTargetAtTime(a.enabled?strength*.24*gust:0,t,.25);this.wind.f.frequency.setTargetAtTime(outside?800:420+strength*1300,t,.5);this.wind.p.pan.setTargetAtTime(pan,t,.3);}
 // Bear speech. Lines with a recorded clip use it; every other line is synthesized "plush bear"
 // speech whose rhythm, vowels and intonation follow the caption text.
 // opts: {speaker:{id,name,pos(),pitch,boss}, radio:false, clip:null, at:0}
 say(text,opts){const a=this.audio,c=a.ctx,sp=opts.speaker;if(!c)return 0;const pos=opts.radio?opts.radioPos:sp.pos;const p=pos();if(!p)return 0;const d=this.distance(p);const range=opts.radio?20:34;if(d>range)return 0;
  const walls=this.occlude(p),loud=occlusionFilter(walls).gain/(1+d*.12),audible=loud>.05;
  const syl=syllables(text),rate=(opts.rate||1)*(sp.boss?.82:1),dur=syl.reduce((n,s)=>n+(s.stop?.12:.135)/rate+s.pause,0)+.15+(opts.radio?.35:0);
  if(audible)this.caption((opts.radio?'📻 ':'')+(sp.name||'BEAR')+(walls?' (muffled)':'')+': “'+text+'”',dur+1.2);
  if(!a.enabled)return dur;if(this.voices>=4)return dur;
  const clip=opts.clip&&this.buffers[opts.clip];const e=this.spatial(pos,{ref:opts.radio?1.4:2.3,rolloff:1.1,volume:opts.radio?.8:1});let out=e.input;const t0=c.currentTime+(opts.at||0)+.02;const nodes=[];
  if(opts.radio){const hp=c.createBiquadFilter(),lp=c.createBiquadFilter(),sh=c.createWaveShaper(),g=c.createGain();hp.type='highpass';hp.frequency.value=480;lp.type='lowpass';lp.frequency.value=2700;const curve=new Float32Array(256);for(let i=0;i<256;i++){const x=i/128-1;curve[i]=Math.tanh(x*3.2);}sh.curve=curve;g.gain.value=.9;hp.connect(lp);lp.connect(sh);sh.connect(g);g.connect(e.input);out=hp;nodes.push(hp,lp,sh,g);
   this.noise(.16,2600,.22,'bandpass',0,e.input,opts.at||0);this.noise(.12,2400,.2,'bandpass',0,e.input,(opts.at||0)+dur-.2);this.tone('square',1250,1250,.05,.04,e.input,(opts.at||0)+dur-.22);
   const hiss=c.createBufferSource(),hg=c.createGain(),hf=c.createBiquadFilter();hiss.buffer=a.noise;hiss.loop=true;hf.type='bandpass';hf.frequency.value=3000;hg.gain.value=.025;hiss.connect(hf);hf.connect(hg);hg.connect(e.input);hiss.start(t0);hiss.stop(t0+dur);nodes.push(hiss,hg,hf);}
  this.voices++;
  if(clip){const s=c.createBufferSource();s.buffer=clip;s.playbackRate.value=sp.boss?.8:sp.pitch?(.9+(sp.pitch-1)*.5):1;const g=c.createGain();g.gain.value=1.1;s.connect(g);g.connect(out);s.start(t0+(opts.radio?.15:0));nodes.push(s,g);this.active.add(s);}
  else{
   const f0=(sp.boss?78:118)*(sp.pitch||1),src=c.createOscillator(),vib=c.createOscillator(),vg=c.createGain(),env=c.createGain(),mix=c.createGain();src.type='sawtooth';vib.frequency.value=5.2;vg.gain.value=f0*.025;vib.connect(vg);vg.connect(src.frequency);env.gain.value=0;mix.gain.value=1.4;
   const bands=[0,1,2].map(k=>{const f=c.createBiquadFilter();f.type='bandpass';f.Q.value=k?9:6;const g=c.createGain();g.gain.value=[1,.55,.22][k];src.connect(f);f.connect(g);g.connect(env);return f;});env.connect(mix);mix.connect(out);
   let t=t0+(opts.radio?.15:0);const n=syl.length,shift=sp.boss?.78:.86,question=/\?\s*$/.test(text),exclaim=/!/.test(text);
   syl.forEach((s,i)=>{const len=(s.stop?.12:.135)/rate*(s.end?1.15:1),fm=FORMANTS[s.vowel]||FORMANTS.a,prog=i/Math.max(1,n-1),contour=exclaim?1.18-.2*prog:question&&prog>.7?1+.35*(prog-.7)/.3:1.08-.16*prog,pitch=f0*contour*(s.stress?1.12:1)*(1+(Math.sin(i*2.3)*.04));
    src.frequency.setTargetAtTime(pitch,t,.025);bands.forEach((f,k)=>f.frequency.setTargetAtTime(fm[k]*shift,t,.02));
    if(s.hiss)this.noise(.06/rate,4200,.07,'highpass',0,out,t-c.currentTime);if(s.stop)this.noise(.025,1800,.09,'bandpass',0,out,t-c.currentTime);
    const peak=(exclaim?.5:.36)*(s.stress?1.2:1);env.gain.setTargetAtTime(peak,t+(s.stop?.02:0),.012);env.gain.setTargetAtTime(s.end?.0001:peak*.55,t+len*.7,.02);t+=len+s.pause+(s.end?.03:0);});
   env.gain.setTargetAtTime(0,t,.03);src.start(t0);vib.start(t0);src.stop(t+.3);vib.stop(t+.3);nodes.push(src,vib,vg,env,mix,...bands);this.active.add(src);
  }
  setTimeout(()=>{this.voices=Math.max(0,this.voices-1);for(const n of nodes){this.active.delete(n);try{n.disconnect();}catch{}}e.dispose();},(dur+(opts.at||0)+.6)*1000);
  return dur;
 }
 // Legacy entry point for the recorded lines.
 voice(enemy,key,listener,yaw){return this.say(CLIPS[key],{speaker:{id:enemy.id,name:enemy.boss?'GOGO':'BEAR',pos:()=>enemy.model.position.clone().setY(enemy.model.position.y+1.5),boss:enemy.boss},clip:key});}
 // Base alarm: a wailing siren from the nearest loudspeaker while any squad is on alert.
 siren(pos,on){const a=this.audio;if(!a.ctx)return;const c=a.ctx;if(!this.sirenNode){const e=this.spatial(()=>this.sirenPos,{ref:9,rolloff:.6,occlude:false});const o=c.createOscillator(),lfo=c.createOscillator(),lg=c.createGain(),f=c.createBiquadFilter(),g=c.createGain();o.type='sawtooth';o.frequency.value=720;lfo.frequency.value=.32;lg.gain.value=230;lfo.connect(lg);lg.connect(o.frequency);f.type='bandpass';f.frequency.value=900;f.Q.value=.9;o.connect(f);f.connect(g);g.connect(e.input);g.gain.value=0;o.start();lfo.start();this.sirenNode={g,e};}if(pos)this.sirenPos=pos;this.sirenNode.g.gain.setTargetAtTime(a.enabled&&on&&pos?.3:0,c.currentTime,.5);}
 silence(){if(this.wind&&this.audio.ctx)this.wind.g.gain.setTargetAtTime(0,this.audio.ctx.currentTime,.08);if(this.fire&&this.audio.ctx)this.fire.g.gain.setTargetAtTime(0,this.audio.ctx.currentTime,.08);if(this.sirenNode&&this.audio.ctx)this.sirenNode.g.gain.setTargetAtTime(0,this.audio.ctx.currentTime,.08);for(const s of this.active){try{s.stop();}catch{}}this.active.clear();}
}
export {CLIPS};
