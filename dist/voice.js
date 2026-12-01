import {LEXICON_DATA} from './lexicon.js';
// Speech synthesis for every character in the game. Text becomes ARPAbet phonemes (CMU
// dictionary, then letter-to-sound rules), the phonemes become a track of articulatory targets
// with natural durations and intonation, and a Klatt-style formant synthesizer renders samples:
// a glottal pulse source with jitter, shimmer and breath noise feeds five vocal-tract resonances;
// fricatives, plosive bursts and aspiration come from shaped noise. Pure JS, no Web Audio, so it
// is tested in Node and the browser plays the result through its spatial audio chain.
export const LEXICON=new Map(LEXICON_DATA.split('|').map(e=>{const [w,p]=e.split(':');return[w,p.split('.')];}));
const FUNCTION=new Set('a an the to of and or but is are was were be am in on at for with from by as it its i you he she we they me him her us them my your his our their this that do does did not no so if than then can will would should could has have had just at up'.split(' '));
const ONES=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'],TENS=['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
export function numberWords(n){n=Math.floor(n);if(n<20)return ONES[n];if(n<100)return TENS[Math.floor(n/10)]+(n%10?' '+ONES[n%10]:'');if(n<1000)return ONES[Math.floor(n/100)]+' hundred'+(n%100?' '+numberWords(n%100):'');if(n<1e6)return numberWords(n/1000)+' thousand'+(n%1000?' '+numberWords(n%1000):'');return'many';}
// ---------- Letter-to-sound fallback for names and words outside the lexicon ----------
const RULES=[['tion',['SH','AH0','N']],['sion',['ZH','AH0','N']],['eigh',['EY1']],['igh',['AY1']],['ough',['OW1']],['augh',['AO1']],['dge',['JH']],['tch',['CH']],['ph',['F']],['th',['TH']],['sh',['SH']],['ch',['CH']],['ck',['K']],['ng',['NG']],['qu',['K','W']],['wh',['W']],['wr',['R']],['kn',['N']],
 ['ee',['IY1']],['ea',['IY1']],['oo',['UW1']],['ou',['AW1']],['ow',['OW1']],['ai',['EY1']],['ay',['EY1']],['oa',['OW1']],['oi',['OY1']],['oy',['OY1']],['ie',['IY1']],['ei',['EY1']],['au',['AO1']],['aw',['AO1']],['ew',['UW1']],['ey',['IY0']],
 ['ar',['AA1','R']],['or',['AO1','R']],['er',['ER0']],['ir',['ER1']],['ur',['ER1']],['x',['K','S']],['s',['S']],['j',['JH']],['b',['B']],['d',['D']],['f',['F']],['h',['HH']],['k',['K']],['l',['L']],['m',['M']],['n',['N']],['p',['P']],['r',['R']],['t',['T']],['v',['V']],['w',['W']],['z',['Z']]];
const LONG={a:'EY1',e:'IY1',i:'AY1',o:'OW1',u:'UW1'},SHORT={a:'AE1',e:'EH1',i:'IH1',o:'AA1',u:'AH1'};
export function letterToSound(word){const w=word.replace(/[^a-z]/g,'');const out=[];let i=0;
 while(i<w.length){const rest=w.slice(i),ch=w[i];
  if(i>0&&ch===w[i-1]&&!'aeiou'.includes(ch)){i++;continue;}
  if(ch==='e'&&i===w.length-1&&w.length>2){if(/[^aeiou]le$/.test(w)){out.push('AH0','L');}i++;continue;}
  if(ch==='e'&&rest==='es'&&i>1&&/[sxz]|sh|ch/.test(w.slice(0,i))){out.push('IH0','Z');break;}
  if(rest==='ed'&&i>1){const prev=w[i-1];out.push(...('td'.includes(prev)?['IH0','D']:'pkfsx'.includes(prev)||w.slice(i-2,i)==='sh'||w.slice(i-2,i)==='ch'?['T']:['D']));break;}
  if(ch==='s'&&i===w.length-1&&i>0&&!'pktf'.includes(w[i-1])){out.push('Z');i++;continue;}
  if(ch==='c'){out.push('eiy'.includes(w[i+1]||'')?'S':'K');i++;continue;}
  if(ch==='g'){out.push(('ei'.includes(w[i+1]||'')&&i===w.length-2)?'JH':'G');i++;continue;}
  if(ch==='y'){if(i===0)out.push('Y');else out.push(i===w.length-1?(out.filter(p=>/\d/.test(p)).length?'IY0':'AY1'):'IH1');i++;continue;}
  if('aeiou'.includes(ch)){const r=RULES.find(([g])=>rest.startsWith(g)&&g.length>1&&'aeiou'.includes(g[0]));if(r){out.push(...r[1]);i+=r[0].length;continue;}
   const magic=/^[aeiou][^aeiouwxy]e$/.test(rest)||/^[aeiou][^aeiouwxy]e[sd]$/.test(rest);out.push(magic?LONG[ch]:SHORT[ch]);i++;continue;}
  const r=RULES.find(([g])=>rest.startsWith(g));if(r){out.push(...r[1]);i+=r[0].length;continue;}i++;}
 let first=true;return out.map(p=>{if(/1$/.test(p)){if(first){first=false;return p;}return p.replace('1','0');}return p;});}
// Text -> words with phonemes and phrase breaks.
export function toPhonemes(text){const words=[];const clean=text.replace(/(\d+)/g,(_,n)=>' '+numberWords(+n)+' ').replace(/[“”"]/g,'').replace(/—|–|-/g,' ').replace(/&/g,' and ');
 for(const raw of clean.split(/\s+/)){if(!raw)continue;const end=(raw.match(/[,.;:!?…]+$/)||[''])[0],w=raw.toLowerCase().replace(/[^a-z']/g,'').replace(/^'+|'+$/g,'');if(w){let ph=LEXICON.get(w)||LEXICON.get(w.replace(/'s$/,''))?.concat(['Z'])||letterToSound(w);if(FUNCTION.has(w))ph=ph.map(p=>p.replace(/[12]$/,'0'));words.push({word:w,ph,stressed:!FUNCTION.has(w)});}
  if(end&&words.length)words.at(-1).pause=/[.!?…]/.test(end)?(end.includes('?')?'?':end.includes('!')?'!':'.'):',';}
 return words;}
// ---------- Phoneme targets (adult male reference; scaled per voice) ----------
// kind: v vowel, d diphthong, g glide/liquid, n nasal, f fricative, p plosive, a affricate, h aspirate
const P={
 IY:{k:'v',f:[310,2020,2960],d:120},IH:{k:'v',f:[400,1800,2570],d:85},EY:{k:'d',f:[480,1720,2520],f2:[330,2200,2650],d:140},EH:{k:'v',f:[530,1680,2500],d:100},AE:{k:'v',f:[620,1660,2430],d:135},
 AA:{k:'v',f:[700,1220,2600],d:135},AO:{k:'v',f:[590,880,2540],d:135},OW:{k:'d',f:[540,1050,2350],f2:[420,830,2300],d:140},UH:{k:'v',f:[450,1100,2350],d:85},UW:{k:'v',f:[320,950,2250],d:120},
 AH:{k:'v',f:[620,1220,2550],d:90},ER:{k:'v',f:[470,1270,1540],d:125},AY:{k:'d',f:[660,1200,2550],f2:[400,1880,2500],d:170},AW:{k:'d',f:[640,1230,2550],f2:[420,940,2350],d:170},OY:{k:'d',f:[550,960,2400],f2:[360,1820,2450],d:170},
 W:{k:'g',f:[290,610,2150],d:65},Y:{k:'g',f:[260,2070,3020],d:60},R:{k:'g',f:[310,1060,1380],d:65},L:{k:'g',f:[310,1050,2880],d:65},HH:{k:'h',d:60},
 M:{k:'n',f:[270,1100,2150],d:70},N:{k:'n',f:[270,1600,2600],d:60},NG:{k:'n',f:[270,2000,2700],d:75},
 S:{k:'f',f:[400,1700,2600],fr:[5500,1600],amp:.55,d:100},Z:{k:'f',f:[400,1700,2600],fr:[5500,1600],amp:.32,voiced:true,d:80},SH:{k:'f',f:[400,1900,2600],fr:[2900,1300],amp:.6,d:105},ZH:{k:'f',f:[400,1900,2600],fr:[2900,1300],amp:.35,voiced:true,d:80},
 F:{k:'f',f:[400,1000,2300],fr:[6500,4500],amp:.18,d:95},V:{k:'f',f:[400,1000,2300],fr:[6500,4500],amp:.12,voiced:true,d:60},TH:{k:'f',f:[400,1400,2500],fr:[6000,4500],amp:.14,d:90},DH:{k:'f',f:[400,1400,2500],fr:[5000,4000],amp:.08,voiced:true,d:45},
 P:{k:'p',f:[400,900,2300],burst:[1000,1500],d:85},B:{k:'p',f:[400,900,2300],burst:[900,1500],voiced:true,d:70},T:{k:'p',f:[400,1700,2600],burst:[4200,2000],d:75},D:{k:'p',f:[400,1700,2600],burst:[3800,2000],voiced:true,d:60},
 K:{k:'p',f:[400,1900,2500],burst:[2100,1200],d:85},G:{k:'p',f:[400,1900,2500],burst:[2000,1200],voiced:true,d:70},CH:{k:'a',f:[400,1900,2600],fr:[3000,1500],amp:.6,d:115},JH:{k:'a',f:[400,1900,2600],fr:[3000,1500],amp:.4,voiced:true,d:95}
};
const SR=22050,FRAME=110;const FRIC=.3,SMOOTH=.32,OQ=.58; // tuned against a speech-recognition intelligibility benchmark // 5 ms frames
const gauss=r=>(r()+r()+r()-1.5)*1.15;
function rng(seed){let s=seed>>>0||1;return()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return(s>>>0)/4294967296;};}
// Voice: f0 Hz, scale (vocal tract: <1 bigger), breath 0..1, rough 0..1 (jitter/creak), rate, tilt 0..1 (darker)
export const VOICES={bear:{f0:104,scale:.94,breath:.1,rough:.3,rate:1,tilt:.4},gogo:{f0:90,scale:.92,breath:.1,rough:.25,rate:.92,tilt:.4},civilian:{f0:190,scale:1.12,breath:.22,rough:.15,rate:1.04,tilt:.35}};
// Builds the frame-by-frame parameter track.
export function track(words,v,r){const frames=[];const rate=(v.rate||1)*1.06;const phones=[];
 for(const w of words){w.ph.forEach((p,i)=>phones.push({p:p.replace(/\d/,''),stress:+(p.match(/\d/)||[-1])[0],last:i===w.ph.length-1,word:w,wordEnd:i===w.ph.length-1}));if(w.pause)phones.push({pause:w.pause});}
 const voicedIdx=phones.map((q,i)=>q.p&&'vd'.includes(P[q.p]?.k)?i:-1).filter(i=>i>=0);
 // Phrase boundaries for intonation.
 let phraseStart=0;const phraseOf=[];phones.forEach((q,i)=>{phraseOf[i]=phraseStart;if(q.pause)phraseStart=i+1;});
 const ending=[...phones].reverse().find(q=>q.pause)?.pause||'.';
 const push=(n,o)=>{for(let k=0;k<n;k++)frames.push({...o});};
 const nextVowel=i=>{for(let j=i+1;j<phones.length&&!phones[j].pause;j++){const d=P[phones[j].p];if(d&&'vdg'.includes(d.k))return d.f;}return[500,1500,2500];};
 phones.forEach((q,i)=>{if(q.pause){push(Math.round((q.pause==='.'||q.pause==='?'||q.pause==='!'?210:120)/5/rate),{av:0,af:0,ah:0,f:frames.at(-1)?.f||[500,1500,2500],pause:true});return;}
  const d=P[q.p];if(!d)return;const next=phones[i+1];
  let dur=d.d;if('vd'.includes(d.k)){if(q.stress===0)dur*=q.p==='AH'||q.p==='IH'?.55:.72;else if(q.stress===1)dur*=1.12;
   // Phrase-final lengthening: the last vowel before a pause is drawn out.
   let j=i+1;while(j<phones.length&&!phones[j].pause&&!'vd'.includes(P[phones[j].p]?.k))j++;if(j>=phones.length||phones[j].pause)dur*=1.3;
   // Vowels are clipped before voiceless consonants and drawn out before voiced ones (a key English cue).
   const nx=next&&next.p?P[next.p]:null;if(nx&&'pfa'.includes(nx.k))dur*=nx.voiced?1.15:.72;}
  else{if(next&&next.p&&!'vd'.includes(P[next.p]?.k)&&!next.pause)dur*=.78;if(!next||next.pause)dur*=1.25;}
  const n=Math.max(2,Math.round(dur/5/rate)),vowelLike='vdg'.includes(d.k);
  const schwa=q.p==='AH'&&q.stress===0?[500,1500,2500]:null,f0t=schwa||d.f||nextVowel(i),f='pfan'.includes(d.k)?[d.k==='n'?270:220,f0t[1],f0t[2]]:f0t,f2=d.f2;
  const base={stress:q.stress,vowel:'vd'.includes(d.k),idx:i};
  if(d.k==='v'||d.k==='d'||d.k==='g'){for(let k=0;k<n;k++){const t=k/(n-1),ff=f2?f.map((x,j)=>x+(f2[j]-x)*Math.max(0,(t-.25)/.75)):f;frames.push({...base,av:d.k==='g'?.62:1,af:0,ah:0,f:ff,bw:d.k==='g'?1.4:1});}}
  else if(d.k==='n'){push(n,{...base,av:.55,af:0,ah:0,f,bw:2.6,nasal:1});}
  else if(d.k==='h'){const nv=nextVowel(i);push(n,{...base,av:0,af:0,ah:.55,f:nv,bw:1.3});}
  else if(d.k==='f'){push(n,{...base,av:d.voiced?.4:0,af:d.amp,ah:0,f,fr:d.fr,bw:1.2});}
  else if(d.k==='p'||d.k==='a'){const nv=nextVowel(i),initial=!phones[i-1]||phones[i-1].pause,closure=Math.round((initial?35:55)/5/rate),burst=2,asp=d.voiced?1:Math.round((next&&next.p&&'vdg'.includes(P[next.p]?.k)?(q.stress===0&&!(phones[i+1]?.stress>0)?35:60):30)/5/rate);push(closure,{...base,av:d.voiced?.12:0,af:0,ah:0,f,bw:1,closure:true});
   if(d.k==='a')push(Math.max(3,n-closure),{...base,av:d.voiced?.35:0,af:d.amp,ah:0,f,fr:d.fr,bw:1.2});
   else{const loud={P:.35,B:.25,T:.9,D:.6,K:.7,G:.5}[q.p]||.6;push(burst,{...base,av:d.voiced?.3:0,af:loud,ah:d.voiced?0:.2,f:[300,nv[1],nv[2]],fr:d.burst,bw:1,burst:true});push(asp,{...base,av:d.voiced?.55:0,af:0,ah:d.voiced?0:.6,f:[450,nv[1],nv[2]],bw:1.6});}}});
 if(!frames.length)return frames;
 // Smooth formant transitions (about 20 ms) and amplitude onsets (about 6 ms).
 const smooth=(get,set,a)=>{let s=get(frames[0]);for(const fr of frames){s+=(get(fr)-s)*a;set(fr,s);}s=get(frames.at(-1));for(let i=frames.length-1;i>=0;i--){s+=(get(frames[i])-s)*a;set(frames[i],s);}};
 for(let j=0;j<3;j++){frames.forEach(fr=>fr.f=fr.f.slice());smooth(fr=>fr.f[j],(fr,s)=>fr.f[j]=s,SMOOTH);}
 smooth(fr=>fr.av,(fr,s)=>fr.av=s,.55);smooth(fr=>fr.ah,(fr,s)=>fr.ah=s,.7);
 // Intonation: declination, pitch accents on stressed syllables of content words, phrase ends.
 const exclaim=ending==='!',question=ending==='?',accentScale=exclaim?.28:.16,base=v.f0*(exclaim?1.12:1);
 const vowelSpans=new Map();frames.forEach((fr,k)=>{if(fr.vowel){const s=vowelSpans.get(fr.idx)||[k,k];s[1]=k;vowelSpans.set(fr.idx,s);}});
 let accents=0;const accentOf=new Map();for(const [idx,[a,b]]of vowelSpans){const q=phones[idx];if(q.stress===1&&q.word?.stressed){accentOf.set(idx,{a,b,h:accents===0?accentScale*1.35:accentScale*(.8+r()*.4)});accents++;}}
 const lastVowel=[...vowelSpans.values()].at(-1);
 frames.forEach((fr,k)=>{const t=k/frames.length;let f0=base*(1.1-.22*t);const ac=fr.vowel?accentOf.get(fr.idx):null;if(ac){const u=(k-ac.a)/Math.max(1,ac.b-ac.a);f0*=1+ac.h*Math.sin(Math.PI*Math.min(1,u*1.2));}
  if(lastVowel&&k>=lastVowel[0]){const u=(k-lastVowel[0])/Math.max(1,lastVowel[1]-lastVowel[0]);f0*=question?1+.38*u:exclaim?1-.1*u:1-.16*u;}fr.f0=f0;});
 return frames;}
const cache=new Map();
// Renders text in a voice. Returns {samples: Float32Array, rate}.
export function synthesize(text,voice=VOICES.civilian,seed=1){const key=text+'|'+JSON.stringify(voice)+'|'+seed;if(cache.has(key))return cache.get(key);
 const r=rng(seed*7919+text.length),v={...VOICES.civilian,...voice},frames=track(toPhonemes(text),v,r);const n=frames.length*FRAME+Math.round(SR*.12),out=new Float32Array(n);
 const T=1/SR,res=()=>({a:0,b:0,c:0,y1:0,y2:0}),set=(R,F,BW)=>{F=Math.min(F,SR*.45);const c=-Math.exp(-2*Math.PI*BW*T),b=2*Math.exp(-Math.PI*BW*T)*Math.cos(2*Math.PI*F*T);R.c=c;R.b=b;R.a=1-b-c;},run=(R,x)=>{const y=R.a*x+R.b*R.y1+R.c*R.y2;R.y2=R.y1;R.y1=y;return y;};
 const cascade=[res(),res(),res(),res(),res()],fric=res(),fric2=res(),sc=v.scale;let phase=0,f0=v.f0,jit=1,shim=1,tiltY=0,noiseY=0,lowY=0;const oq=OQ+v.breath*.18,tilt=.25+.6*(1-v.tilt);
 set(cascade[3],3400*sc,250);set(cascade[4],4100*sc,300);
 for(let fi=0;fi<frames.length;fi++){const fr=frames[fi],nf=frames[fi+1]||fr;const bw=fr.bw||1;
  set(cascade[0],fr.f[0]*sc,(fr.nasal?110:60+fr.f[0]*.05)*bw);set(cascade[1],fr.f[1]*sc,(70+fr.f[1]*.03)*bw);set(cascade[2],fr.f[2]*sc,(110+fr.f[2]*.02)*bw);
  if(fr.fr){set(fric,fr.fr[0]*Math.min(1.15,sc),fr.fr[1]);set(fric2,Math.min(SR*.44,fr.fr[0]*1.45*sc),fr.fr[1]*1.5);}
  for(let s=0;s<FRAME;s++){const t=s/FRAME,av=fr.av+(nf.av-fr.av)*t,ah=fr.ah+(nf.ah-fr.ah)*t,af=fr.af+(nf.af-fr.af)*t,targetF0=(fr.f0+(nf.f0-fr.f0)*t);
   phase+=targetF0*jit*T;let pulse=0;if(phase>=1){phase-=1;jit=1+gauss(r)*.012*(.3+v.rough);shim=1+gauss(r)*.06*(.3+v.rough);if(v.rough>.5&&r()<(v.rough-.5)*.25)shim*=.45;}
   if(phase<oq){const x=phase/oq;pulse=(2*x-3*x*x)*1.6*shim;}
   tiltY+=(pulse-tiltY)*tilt;const noise=gauss(r);
   const breath=noise*v.breath*.18*(phase<oq?1:.35);
   const src=(tiltY+breath)*av+noise*ah*.32;
   let y=src;for(const R of cascade)y=run(R,y);
   if(af>0.001){noiseY=noise;let fz=run(fric,noiseY)*.55+run(fric2,noiseY)*.25;out[fi*FRAME+s]=y*.9+fz*af*FRIC;}else out[fi*FRAME+s]=y*.9;}}
 // Gentle low cut, normalize and fade.
 let peak=1e-6;for(let i=0;i<n;i++){const x=out[i];lowY+=(x-lowY)*.012;out[i]=x-lowY;peak=Math.max(peak,Math.abs(out[i]));}
 const g=.82/peak,fade=Math.round(SR*.006);for(let i=0;i<n;i++){let k=g;if(i<fade)k*=i/fade;if(i>n-fade*8)k*=Math.max(0,(n-i)/(fade*8));out[i]*=k;}
 const result={samples:out,rate:SR,duration:n/SR};if(cache.size>220)cache.delete(cache.keys().next().value);cache.set(key,result);return result;}
// Duration of a line without rendering it (for dialogue timing and captions).
export function estimateDuration(text,voice=VOICES.civilian){const v={...VOICES.civilian,...voice};return track(toPhonemes(text),v,rng(1)).length*FRAME/SR+.12;}
