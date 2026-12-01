// Car sound design on top of FieldAudio's spatial chain (HRTF, occlusion, distance, reverb).
// Engines are synthesized from firing pulses (four-stroke, four cylinders: rpm/30 Hz), a
// sub-harmonic crank rumble, intake/exhaust noise modulated by the firing rate and a saturating
// exhaust; a gearbox turns road speed into rpm, with a dip and bark on every upshift. Tyre roar
// and squeal follow speed and slip. Horns, crashes, doors, alarms and the starter are one-shots.
export const GEARS=[0,7.5,13.5,20,27.5,36,48];
// Road speed (m/s) and throttle -> engine rpm and selected gear.
export function engineRpm(speed,throttle,gearState={gear:1}){const v=Math.abs(speed);let g=gearState.gear||1;
 while(g<GEARS.length-1&&v>GEARS[g]*.96)g++;while(g>1&&v<GEARS[g-1]*.72)g--;const lo=g>1?GEARS[g-1]*.6:0,hi=GEARS[g];
 const span=Math.max(0,Math.min(1.08,(v-lo)/(hi-lo)));let rpm=g===1?Math.max(throttle?2400:850,900+span*5200):2300+span*3900;if(v<.6&&!throttle)rpm=850;
 const shifted=g!==gearState.gear;gearState.gear=g;return{rpm,gear:g,shifted};}
export class CarAudio{
 constructor(fa){this.fa=fa;this.engines=new Map();this.horns=new Map();}
 get ctx(){return this.fa.audio.ctx;}
 get on(){return this.fa.ready;}
 // A running engine bound to a car. volume: 1 for the player's car, lower for traffic.
 engine(car,volume=1){if(!this.on)return null;let E=this.engines.get(car);if(E)return E;const c=this.ctx,a=this.fa.audio;
  const e=this.fa.spatial(()=>({x:car.x,y:.6,z:car.z}),{ref:volume>=1?4:3,rolloff:1,volume,reverb:.08});
  const fire=c.createOscillator(),sub=c.createOscillator(),harm=c.createOscillator(),am=c.createOscillator();fire.type='sawtooth';sub.type='triangle';harm.type='square';am.type='sine';
  const fg=c.createGain(),sg=c.createGain(),hg=c.createGain();fg.gain.value=.5;sg.gain.value=.45;hg.gain.value=.07;
  const noise=c.createBufferSource();noise.buffer=a.noise;noise.loop=true;const nf=c.createBiquadFilter();nf.type='bandpass';nf.frequency.value=300;nf.Q.value=.8;const ng=c.createGain();ng.gain.value=.0;const amg=c.createGain();amg.gain.value=.35;am.connect(amg);amg.connect(ng.gain);
  const mix=c.createGain(),shaper=c.createWaveShaper(),lp=c.createBiquadFilter(),out=c.createGain();const curve=new Float32Array(512);for(let i=0;i<512;i++){const x=i/256-1;curve[i]=Math.tanh(x*2.4)/Math.tanh(2.4);}shaper.curve=curve;lp.type='lowpass';lp.frequency.value=600;lp.Q.value=1.4;out.gain.value=0;
  fire.connect(fg);sub.connect(sg);harm.connect(hg);fg.connect(mix);sg.connect(mix);hg.connect(mix);noise.connect(nf);nf.connect(ng);ng.connect(mix);mix.connect(shaper);shaper.connect(lp);lp.connect(out);out.connect(e.input);
  // Tyres: road roar and a squeal for skids.
  const road=c.createBufferSource();road.buffer=a.noise;road.loop=true;const rf=c.createBiquadFilter();rf.type='lowpass';rf.frequency.value=500;const rg=c.createGain();rg.gain.value=0;road.connect(rf);rf.connect(rg);rg.connect(e.input);
  const sq=c.createOscillator(),sqv=c.createOscillator(),sqvg=c.createGain(),sqn=c.createBufferSource(),sqf=c.createBiquadFilter(),sqg=c.createGain();sq.type='sawtooth';sq.frequency.value=900;sqv.frequency.value=13;sqvg.gain.value=60;sqv.connect(sqvg);sqvg.connect(sq.frequency);sqn.buffer=a.noise;sqn.loop=true;sqf.type='bandpass';sqf.frequency.value=1250;sqf.Q.value=9;sq.connect(sqf);sqn.connect(sqf);sqf.connect(sqg);sqg.gain.value=0;sqg.connect(e.input);
  const t=c.currentTime;for(const o of [fire,sub,harm,am,noise,road,sq,sqv,sqn])o.start(t,o.buffer?Math.random()*.6:0);
  E={car,e,fire,sub,harm,am,ng,lp,out,rg,rf,sqg,sq,volume,gears:{gear:1},rpm:850,load:0,running:true,nodes:[fire,sub,harm,am,noise,road,sq,sqv,sqn,fg,sg,hg,nf,ng,amg,mix,shaper,lp,out,rf,rg,sqvg,sqf,sqg]};this.engines.set(car,E);return E;}
 // Per-frame engine state: throttle 0..1, slip 0..1 (skids), braking.
 drive(car,{throttle=0,slip=0,brake=0}={}){const E=this.engines.get(car);if(!E||!E.running)return;const c=this.ctx,t=c.currentTime,{rpm,shifted}=engineRpm(car.speed,throttle,E.gears);
  if(shifted&&throttle&&Math.abs(car.speed)>3){E.load=0;E.out.gain.setTargetAtTime(.25*E.volume,t,.02);this.fa.noise(.12,500,.08*E.volume,'lowpass',0,E.e.input);}
  E.rpm+=(rpm-E.rpm)*.18;E.load+=((throttle?1:brake?.1:.25)-E.load)*.12;const f=E.rpm/30;
  E.fire.frequency.setTargetAtTime(f,t,.03);E.sub.frequency.setTargetAtTime(f/2,t,.03);E.harm.frequency.setTargetAtTime(f*2.02,t,.03);E.am.frequency.setTargetAtTime(f,t,.03);
  E.lp.frequency.setTargetAtTime(260+E.rpm*.11+E.load*1500,t,.05);E.ng.gain.setTargetAtTime(.1+E.load*.35,t,.05);E.out.gain.setTargetAtTime((.22+E.load*.3+E.rpm/6500*.25)*.62*E.volume,t,.05);
  const v=Math.abs(car.speed);E.rg.gain.setTargetAtTime(Math.min(.32,v*.011)*E.volume,t,.1);E.rf.frequency.setTargetAtTime(280+v*24,t,.1);
  E.sqg.gain.setTargetAtTime(Math.min(.3,slip*.32)*E.volume,t,.04);E.sq.frequency.setTargetAtTime(850+v*9,t,.05);}
 stop(car,fade=.6){const E=this.engines.get(car);if(!E)return;this.engines.delete(car);E.running=false;const t=this.ctx.currentTime;E.fire.frequency.setTargetAtTime(14,t,fade/2);E.out.gain.setTargetAtTime(0,t,fade/3);E.rg.gain.setTargetAtTime(0,t,.1);E.sqg.gain.setTargetAtTime(0,t,.05);
  setTimeout(()=>{for(const n of E.nodes){try{n.stop?.();}catch{}try{n.disconnect();}catch{}}E.e.dispose();},fade*1000+500);}
 stopAll(){for(const car of [...this.engines.keys()])this.stop(car,.1);for(const car of [...this.horns.keys()])this.horn(car,false);}
 // Starter motor cranking, then the engine catches.
 start(car){if(!this.on)return;const fa=this.fa;fa.oneShot({x:car.x,y:.6,z:car.z},1.2,input=>{const c=this.ctx,t=c.currentTime;for(let i=0;i<6;i++){fa.noise(.09,700,.22,'bandpass',0,input,i*.1);fa.tone('square',55,48,.08,.05,input,i*.1);}fa.tone('sawtooth',40,95,.35,.18,input,.6);fa.noise(.3,400,.2,'lowpass',0,input,.6);},{ref:3});}
 // Dual-tone horn (about 420 and 520 Hz) through a resonant trumpet; held while on.
 horn(car,on){const H=this.horns.get(car);if(!on){if(H){const t=this.ctx.currentTime;H.g.gain.setTargetAtTime(0,t,.02);this.horns.delete(car);setTimeout(()=>{for(const n of H.nodes){try{n.stop?.();}catch{}try{n.disconnect();}catch{}}H.e.dispose();},300);}return;}
  if(H||!this.on)return;const c=this.ctx,e=this.fa.spatial(()=>({x:car.x,y:.9,z:car.z}),{ref:6,rolloff:.8,reverb:.25}),g=c.createGain(),bp=c.createBiquadFilter(),sh=c.createWaveShaper(),nodes=[g,bp,sh];const curve=new Float32Array(256);for(let i=0;i<256;i++){const x=i/128-1;curve[i]=Math.tanh(x*3);}sh.curve=curve;bp.type='bandpass';bp.frequency.value=1700;bp.Q.value=1.2;
  const pitch=car.spec?.L>5?.82:car.spec?.L<4?1.12:1;for(const f of [418,523]){const o=c.createOscillator();o.type='square';o.frequency.value=f*pitch*(1+(Math.random()-.5)*.01);o.connect(sh);o.start();nodes.push(o);}sh.connect(bp);bp.connect(g);g.connect(e.input);g.gain.value=0;g.gain.setTargetAtTime(.95,c.currentTime,.012);this.horns.set(car,{g,e,nodes});}
 honk(car,pattern=[.18,.12,.3]){if(!this.on)return;let at=0;pattern.forEach((len,i)=>{if(i%2===0){setTimeout(()=>this.horn(car,true),at*1000);setTimeout(()=>this.horn(car,false),(at+len)*1000);}at+=len;});}
 // Collision: body thump, crumpling sheet metal, rattling debris and, for big hits, breaking glass.
 crash(pos,impact){if(!this.on)return;const fa=this.fa,k=Math.min(1,impact/25);fa.oneShot({x:pos.x,y:.7,z:pos.z},1.6,input=>{
  fa.tone('sine',95,30,.35,.9*k+.25,input);fa.noise(.25,350,.9*k+.2,'lowpass',0,input);
  for(let i=0;i<4+Math.round(k*6);i++){const at=Math.random()*.18*(1+k),f=700+Math.random()*2600;fa.noise(.05+Math.random()*.12,f,.25+.45*k*Math.random(),'bandpass',0,input,at);fa.tone('triangle',f*.6,f*.45,.18+Math.random()*.3,.06+.1*k,input,at);}
  for(const f of [433,781,1127,1609])fa.tone('triangle',f,f*.97,.5+k*.4,.04+.06*k,input,.01);
  for(let i=0;i<6;i++)fa.noise(.03,1400+Math.random()*1800,.08*k,'bandpass',0,input,.2+Math.random()*.6);
  if(impact>13)for(let i=0;i<14;i++){const at=.02+Math.random()*.5;fa.noise(.02+Math.random()*.04,5000+Math.random()*4000,.25*Math.random()+.1,'highpass',0,input,at);fa.tone('sine',2600+Math.random()*4500,2400,.08+Math.random()*.15,.03,input,at);}
 },{ref:4,rolloff:.8,reverb:.3});}
 // A soft thud when a car strikes a body.
 thud(pos){if(!this.on)return;this.fa.oneShot({x:pos.x,y:.8,z:pos.z},.5,input=>{this.fa.tone('sine',120,45,.18,.7,input);this.fa.noise(.12,500,.4,'lowpass',0,input);},{ref:3});}
 door(pos,open=true){if(!this.on)return;const fa=this.fa;fa.oneShot({x:pos.x,y:1,z:pos.z},.8,input=>{if(open){fa.noise(.03,2600,.3,'highpass',0,input);fa.noise(.25,600,.08,'lowpass',0,input,.03);}else{fa.tone('sine',105,48,.16,.8,input);fa.noise(.1,420,.5,'lowpass',0,input);fa.noise(.025,3000,.25,'highpass',0,input,.01);}},{ref:2.5});}
 // Classic alarm: a siren sweep, chirps and two-tone yelps for several seconds.
 alarm(car,seconds=6){if(!this.on)return;const c=this.ctx,e=this.fa.spatial(()=>({x:car.x,y:1,z:car.z}),{ref:7,rolloff:.7,reverb:.3}),o=c.createOscillator(),g=c.createGain(),t=c.currentTime;o.type='square';g.gain.value=.16;o.connect(g);g.connect(e.input);
  for(let s=0;s<seconds;s+=.5){const phase=Math.floor(s/2)%3,at=t+s;if(phase===0){o.frequency.setValueAtTime(700,at);o.frequency.linearRampToValueAtTime(1300,at+.45);}else if(phase===1){o.frequency.setValueAtTime(s%1?1000:650,at);}else{o.frequency.setValueAtTime(1500,at);o.frequency.setValueAtTime(1500,at+.1);o.frequency.setValueAtTime(1100,at+.25);}}
  o.start(t);o.stop(t+seconds);o.onended=()=>{o.disconnect();g.disconnect();e.dispose();};}
}
