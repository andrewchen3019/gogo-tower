import * as THREE from 'three';
// Realism pass: every static surface gets a procedural detail texture (concrete, metal, paint,
// wood or fabric) projected in world space, so walls, furniture and vehicles share one texel
// density with no stretching. The same height signal drives bump shading and roughness variation.
// Every solid object casts and receives shadows.
const SIZE=512;
function rng(seed){let a=seed>>>0;return()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};}
// Draws with wrap-around so every texture tiles seamlessly.
function wrapDraw(ctx,fn){for(const dx of [-SIZE,0,SIZE])for(const dy of [-SIZE,0,SIZE]){ctx.save();ctx.translate(dx,dy);fn(ctx);ctx.restore();}}
function canvas(base){const c=document.createElement('canvas');c.width=c.height=SIZE;const x=c.getContext('2d');x.fillStyle=base;x.fillRect(0,0,SIZE,SIZE);return[c,x];}
function speckle(x,r,n,lo,hi,alpha,size=1.6){for(let i=0;i<n;i++){const v=Math.round(lo+(hi-lo)*r());x.fillStyle=`rgba(${v},${v},${v},${alpha})`;x.fillRect(r()*SIZE,r()*SIZE,size*(.5+r()),size*(.5+r()));}}
function blotches(x,r,n,rad,dark,alpha){for(let i=0;i<n;i++){const px=r()*SIZE,py=r()*SIZE,rr=rad*(.4+r());wrapDraw(x,c=>{const g=c.createRadialGradient(px,py,0,px,py,rr);const v=dark?60:255;g.addColorStop(0,`rgba(${v},${v},${v},${alpha*(.5+r()*.5)})`);g.addColorStop(1,`rgba(${v},${v},${v},0)`);c.fillStyle=g;c.fillRect(px-rr,py-rr,rr*2,rr*2);});}}
const MAKERS={
 concrete(){const r=rng(11),[c,x]=canvas('#e6e3dc');blotches(x,r,40,90,true,.08);blotches(x,r,25,70,false,.1);speckle(x,r,26000,90,255,.22,1.4);speckle(x,r,1800,40,120,.35,2.2);
  x.strokeStyle='rgba(70,70,70,.35)';x.lineWidth=1;for(let i=0;i<7;i++){let px=r()*SIZE,py=r()*SIZE;const pts=[[px,py]];for(let j=0;j<9;j++){px+=(r()-.5)*40;py+=(r()-.5)*40;pts.push([px,py]);}wrapDraw(x,cx=>{cx.beginPath();pts.forEach(([a,b],k)=>k?cx.lineTo(a,b):cx.moveTo(a,b));cx.stroke();});}
  for(let i=0;i<6;i++){const px=r()*SIZE;wrapDraw(x,cx=>{const g=cx.createLinearGradient(px,0,px+12,0);g.addColorStop(0,'rgba(80,80,80,0)');g.addColorStop(.5,'rgba(80,80,80,.12)');g.addColorStop(1,'rgba(80,80,80,0)');cx.fillStyle=g;cx.fillRect(px,0,12,SIZE);});}return c;},
 metal(){const r=rng(23),[c,x]=canvas('#d9dcdd');for(let i=0;i<2600;i++){const y=r()*SIZE,v=Math.round(170+r()*85);x.fillStyle=`rgba(${v},${v},${v},.25)`;const len=30+r()*220,px=r()*SIZE;wrapDraw(x,cx=>cx.fillRect(px,y,len,.7+r()*.8));}
  x.strokeStyle='rgba(255,255,255,.35)';for(let i=0;i<70;i++){const px=r()*SIZE,py=r()*SIZE,a=r()*Math.PI,l=6+r()*40;wrapDraw(x,cx=>{cx.lineWidth=.6;cx.beginPath();cx.moveTo(px,py);cx.lineTo(px+Math.cos(a)*l,py+Math.sin(a)*l);cx.stroke();});}blotches(x,r,18,60,true,.07);return c;},
 paint(){const r=rng(37),[c,x]=canvas('#f0eeea');speckle(x,r,30000,200,255,.25,1.2);blotches(x,r,30,80,true,.05);blotches(x,r,20,60,false,.08);
  for(let i=0;i<22;i++){const px=r()*SIZE,py=r()*SIZE,s=2+r()*6;wrapDraw(x,cx=>{cx.fillStyle='rgba(90,90,90,.45)';cx.beginPath();cx.ellipse(px,py,s,s*(.4+r()*.6),r()*3,0,7);cx.fill();});}return c;},
 wood(){const r=rng(51),[c,x]=canvas('#e2d2bc');for(let y=0;y<SIZE;y+=2){const v=Math.round(185+40*Math.sin(y*.09+Math.sin(y*.013)*4)+r()*20);x.fillStyle=`rgba(${v},${v-14},${v-30},.55)`;x.fillRect(0,y,SIZE,2);}
  for(let i=0;i<14;i++){const px=r()*SIZE,py=r()*SIZE;wrapDraw(x,cx=>{cx.strokeStyle='rgba(90,60,40,.35)';cx.beginPath();cx.ellipse(px,py,14+r()*10,4+r()*3,0,0,7);cx.stroke();});}for(let y=0;y<SIZE;y+=64){x.fillStyle='rgba(60,40,30,.4)';x.fillRect(0,y,SIZE,1.5);}return c;},
 fabric(){const r=rng(67),[c,x]=canvas('#e8e6e2');for(let i=0;i<SIZE;i+=3){x.fillStyle=`rgba(255,255,255,${.08+r()*.08})`;x.fillRect(i,0,1.5,SIZE);x.fillStyle=`rgba(0,0,0,${.05+r()*.05})`;x.fillRect(0,i,SIZE,1.5);}speckle(x,r,9000,120,255,.18,1.2);blotches(x,r,16,70,true,.06);return c;}
};
const SCALE={concrete:.55,metal:.9,paint:.42,wood:.75,fabric:1.6},BUMP={concrete:1.4,metal:.35,paint:.45,wood:.8,fabric:.9};
const textures={};
function texture(kind){if(textures[kind])return textures[kind];const t=new THREE.CanvasTexture(MAKERS[kind]());t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.generateMipmaps=true;return textures[kind]=t;}
export function surfaceKind(m){
 if(m.userData.surface)return m.userData.surface;
 if((m.metalness??0)>=.45)return'metal';
 const c=m.color,r=c?.r??1,g=c?.g??1,b=c?.b??1;
 if((m.roughness??1)>=.9&&Math.abs(r-g)<.08&&Math.abs(g-b)<.1)return'concrete';
 if((m.roughness??1)>=.97)return'fabric';
 return(m.roughness??1)>=.85?'concrete':'paint';
}
const enhanced=new WeakMap();
// Returns a texture-detailed copy of a material; shared originals stay untouched for characters.
export function enhanceMaterial(m){
 if(!m||!m.isMeshStandardMaterial||m.transparent||m.userData.realism||m.name==='plush'||m.wireframe)return m;
 if(enhanced.has(m))return enhanced.get(m);
 const kind=surfaceKind(m),e=m.clone();e.userData={...m.userData,realism:kind};e.envMapIntensity=kind==='metal'?1:.6;
 const uniforms={detailMap:{value:texture(kind)},detailScale:{value:SCALE[kind]},detailBump:{value:BUMP[kind]},detailStrength:{value:1}};e.userData.detailUniforms=uniforms;
 e.onBeforeCompile=shader=>{Object.assign(shader.uniforms,uniforms);
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vDetailPos;\nvarying vec3 vDetailNormal;').replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
  vec4 dWorld=vec4(transformed,1.0);vec3 dNormal=objectNormal;
  #ifdef USE_INSTANCING
   dWorld=instanceMatrix*dWorld;dNormal=mat3(instanceMatrix)*dNormal;
  #endif
  dWorld=modelMatrix*dWorld;vDetailPos=dWorld.xyz-modelMatrix[3].xyz;vDetailNormal=normalize(mat3(modelMatrix)*dNormal);`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
  uniform sampler2D detailMap;uniform float detailScale;uniform float detailBump;uniform float detailStrength;varying vec3 vDetailPos;varying vec3 vDetailNormal;
  vec3 detailColor(){vec3 n=pow(abs(normalize(vDetailNormal)),vec3(4.0));n/=(n.x+n.y+n.z+1e-5);vec3 p=vDetailPos*detailScale;
   return texture2D(detailMap,p.zy).rgb*n.x+texture2D(detailMap,p.xz).rgb*n.y+texture2D(detailMap,p.xy).rgb*n.z;}
  vec3 detailPerturb(vec3 pos,vec3 nrm,float h){vec3 dpdx=dFdx(pos),dpdy=dFdy(pos);float dhdx=dFdx(h),dhdy=dFdy(h);vec3 r1=cross(dpdy,nrm),r2=cross(nrm,dpdx);float det=dot(dpdx,r1);if(abs(det)<1e-9)return nrm;vec3 grad=sign(det)*(dhdx*r1+dhdy*r2);return normalize(abs(det)*nrm-grad);}`)
   .replace('#include <map_fragment>','#include <map_fragment>\n vec3 dCol=detailColor();float dH=dot(dCol,vec3(.3333));diffuseColor.rgb*=mix(vec3(1.0),dCol*1.08,detailStrength);')
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor*mix(1.0,.78+.44*(1.0-dH),detailStrength),.04,1.0);')
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n normal=detailPerturb(-vViewPosition,normal,dH*detailBump*.02*detailStrength);');
 };
 e.customProgramCacheKey=()=>'realism-'+kind;enhanced.set(m,e);return e;
}
const flatGeometry=o=>o.geometry?.type==='PlaneGeometry'||o.geometry?.type==='CircleGeometry'||o.geometry?.type==='RingGeometry';
// Applies textures and shadow settings to a subtree. Characters (userData.character) keep their own
// UV-mapped plush materials; labels, glass, sprites and effects are left alone.
export function applyRealism(root,{textures:withTextures=true}={}){
 const visit=o=>{if(o.userData.character)return;
  if(o.isMesh&&!o.isSprite){const m=o.material;
   if(Array.isArray(m)||!m||m.isMeshBasicMaterial||m.transparent){o.castShadow=false;o.receiveShadow=!m?.isMeshBasicMaterial&&!m?.transparent;}
   else{if(withTextures)o.material=enhanceMaterial(m);const thin=(o.scale&&Math.min(o.scale.x,o.scale.y,o.scale.z)<.03&&o.geometry?.type==='BoxGeometry')||flatGeometry(o);o.castShadow=!thin;o.receiveShadow=true;}}
  for(const c of o.children)visit(c);};
 visit(root);
}
// Quality presets used by the pause menu.
export const QUALITY={
 ultra:{label:'Ultra',shadows:true,sunMap:4096,pointShadows:2,ao:true,textures:true},
 high:{label:'High',shadows:true,sunMap:2048,pointShadows:0,ao:false,textures:true},
 low:{label:'Low',shadows:false,sunMap:1024,pointShadows:0,ao:false,textures:false}
};
