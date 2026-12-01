import {seededRandom} from './layout.js';
import {partsOf} from './furnish.js';
// Gogo City: a street grid wrapped around the military base. Pure data (no three.js) so the
// renderer, the AI, the traffic and the tests all share one plan.
export const CITY={x0:-430,x1:430,z0:-430,z1:520,road:12,curb:6,sidewalk:8,lot:10};
export const XL=[-430,-362,-270,-178,0,178,270,362,430],ZL=[-430,-362,-270,-178,172,264,356,448,520];
export const BASE_HOLE={x0:-178,x1:178,z0:-178,z1:172};
export const FACADES=12;
// Shop types: interior recipes use the shared furniture catalogue.
export const SHOPS={
 cafe:{words:['Café','Coffee House','Espresso Bar','Tea Room'],wall:['counter','fridge','shelf_supply','plant'],center:['table_round','table_round','table_round'],floor:'wood'},
 bakery:{words:['Bakery','Bun Shop','Patisserie'],wall:['counter','shelf_supply','fridge','plant'],center:['table_round'],floor:'tile'},
 books:{words:['Books','Reading Room','Book Nook'],wall:['shelf_books','shelf_books','shelf_books','plant'],center:['bookcase','armchair'],floor:'wood'},
 pharmacy:{words:['Pharmacy','Apothecary','Health Shop'],wall:['med_cabinet','med_cabinet','counter','shelf_supply'],center:['display_case'],floor:'tile'},
 bank:{words:['Bank','Savings & Loan','Trust'],wall:['counter','safe','safe','filing'],center:['desk_exec','plant'],floor:'stone'},
 arcade:{words:['Arcade','Game Zone','Fun Palace'],wall:['vending','vending','vending','tv_stand'],center:['pool_table'],floor:'carpet'},
 toys:{words:['Toy Store','Plush Emporium','Toybox'],wall:['shelf_supply','display_case','shelf_supply'],center:['display_case','crates'],floor:'wood'},
 fashion:{words:['Boutique','Outfitters','Threads'],wall:['coat_rack','coat_rack','display_case','plant'],center:['sofa','coat_rack'],floor:'stone'},
 gym:{words:['Fitness','Gym','Boxing Club'],wall:['treadmill','treadmill','bench'],center:['weights'],floor:'rubber'},
 diner:{words:['Diner','Grill','Noodle House','Pizzeria'],wall:['counter','stove','fridge'],center:['table_long','table_round'],floor:'tile'},
 market:{words:['Market','Grocer','Mini Mart'],wall:['fridge','fridge','shelf_supply','counter'],center:['shelf_supply','shelf_supply'],floor:'tile'},
 laundry:{words:['Laundromat','Wash & Fold'],wall:['washer','washer','washer','washer'],center:['bench'],floor:'tile'},
 hotel:{words:['Hotel','Grand Hotel','Inn'],wall:['counter','sofa','plant','piano'],center:['armchair','statue'],floor:'carpet'},
 office:{words:['Offices','Tower','Plaza'],wall:['counter','plant','bench'],center:['sofa','statue'],floor:'stone'},
 garage:{words:['Garage','Auto Repair','Motors'],wall:['workbench','tool_cart','shelf_supply'],center:['crates'],floor:'concrete'},
 apartments:{words:['Apartments','Residences','Lofts','Court'],wall:['mail_sorter','bench','plant'],center:['plant'],floor:'stone'},
 music:{words:['Music','Records','Jazz Club'],wall:['shelf_books','tv_stand','sofa'],center:['piano'],floor:'wood'},
 police:{words:['Bear Patrol Precinct'],wall:['counter','filing','lockers','weapon_rack'],center:['desk_exec'],floor:'tile'}
};
export const SHOP_TYPES=Object.keys(SHOPS).filter(k=>k!=='police');
const NAMES=['Gogo','Honey','Teddy','Plush','Fluffy','Velvet','Button','Cotton','Stitch','Paws','Maple','Golden','Lucky','Royal','Sunny','Moonlight','Clover','Pebble','Biscuit','Marigold','Juniper','Bramble','Toffee','Willow','Hazel','Comet','Pudding','Sprout'];
export const CAR_TYPES=['sedan','hatch','van','taxi','pickup','coupe'];
export const CAR_COLORS=[0xb23a32,0x2f5d8a,0xe3e1d8,0x2b2f33,0x5e7d4f,0xd9a441,0x7a4b8c,0x9aa3a8,0x3f8a8c,0xc96a2b];
export const FUR=[0xd9b98c,0xf2efe8,0x8a6a4c,0xc98d52,0x6b6b6b,0xe8c9a0,0xb07b4c,0x2d2a28];
export const CLOTHES=[0xb23a32,0x2f5d8a,0x5e7d4f,0xd9a441,0x7a4b8c,0x3f8a8c,0xe3e1d8,0x2b2f33,0xc96a2b,0x9c4f6e];
export const SPECIES=['bunny','cat','dog','mouse','panda','fox'];
export function insideBase(x,z,pad=0){return x>BASE_HOLE.x0-pad&&x<BASE_HOLE.x1+pad&&z>BASE_HOLE.z0-pad&&z<BASE_HOLE.z1+pad;}
export function insideCity(x,z){return x>=CITY.x0-6&&x<=CITY.x1+6&&z>=CITY.z0-6&&z<=CITY.z1+6;}
export function roadSegments(){const out=[];for(const x of XL){if(x===0){out.push([[0,172],[0,520]],[[0,-430],[0,-178]]);}else out.push([[x,-430],[x,520]]);}for(const z of ZL)out.push([[-430,z],[430,z]]);return out;}
const ROADS=roadSegments();
export function onRoad(x,z,pad=0){const h=CITY.road/2+pad;return ROADS.some(([[x0,z0],[x1,z1]])=>x0===x1?Math.abs(x-x0)<h&&z>=Math.min(z0,z1)-h&&z<=Math.max(z0,z1)+h:Math.abs(z-z0)<h&&x>=Math.min(x0,x1)-h&&x<=Math.max(x0,x1)+h);}

export function generateCity(seed=1){
 const rand=seededRandom(seed^0x6060c17),int=(a,b)=>a+Math.floor(rand()*(b-a+1)),pick=a=>a[Math.floor(rand()*a.length)],chance=p=>rand()<p;
 const blocks=[],buildings=[],parks=[],curb=[],parked=[];
 let policePlaced=false;
 for(let i=0;i<XL.length-1;i++)for(let j=0;j<ZL.length-1;j++){
  const bx0=XL[i],bx1=XL[i+1],bz0=ZL[j],bz1=ZL[j+1];if(bx0>=BASE_HOLE.x0&&bx1<=BASE_HOLE.x1&&bz0>=BASE_HOLE.z0&&bz1<=BASE_HOLE.z1)continue;
  const lot={x0:bx0+CITY.lot,x1:bx1-CITY.lot,z0:bz0+CITY.lot,z1:bz1-CITY.lot},w=lot.x1-lot.x0,d=lot.z1-lot.z0,id=blocks.length;
  const downtown=Math.abs((bx0+bx1)/2)<200&&(bz0+bz1)/2>172&&(bz0+bz1)/2<380;
  const park=!downtown&&chance(.13)&&w<130&&d<130;const block={id,i,j,x0:bx0,x1:bx1,z0:bz0,z1:bz1,lot,park,downtown,buildings:[]};blocks.push(block);
  if(park){parks.push({block:id,...lot,fountain:chance(.7),gazebo:chance(.4),seed:int(0,1e6)});}
  else{
   const nx=Math.max(1,Math.min(5,Math.round(w/40))),nz=Math.max(1,Math.min(5,Math.round(d/40))),pw=w/nx,pd=d/nz;
   for(let ix=0;ix<nx;ix++)for(let iz=0;iz<nz;iz++){
    const edges=[];if(iz===0)edges.push('n');if(iz===nz-1)edges.push('s');if(ix===0)edges.push('w');if(ix===nx-1)edges.push('e');if(!edges.length)continue;
    const face=pick(edges),gap=chance(.35)?int(2,4):.6;let bw=Math.min(46,pw-gap),bd=Math.min(46,pd-gap);if(bw<9||bd<9)continue;
    // Keep the building against its street edge so the storefront meets the sidewalk.
    let cx=lot.x0+(ix+.5)*pw,cz=lot.z0+(iz+.5)*pd;if(face==='n')cz=lot.z0+(iz*pd)+bd/2+.3;if(face==='s')cz=lot.z0+(iz+1)*pd-bd/2-.3;if(face==='w')cx=lot.x0+ix*pw+bw/2+.3;if(face==='e')cx=lot.x0+(ix+1)*pw-bw/2-.3;
    if(face==='n'||face==='s')bd=Math.min(bd,pd-gap);
    const floors=downtown?int(6,20):chance(.25)?int(1,2):int(3,9),style=int(0,FACADES-1);
    let shop=pick(SHOP_TYPES);if(!policePlaced&&downtown){shop='police';policePlaced=true;}
    const along=face==='n'||face==='s'?bw:bd,door=Math.round((rand()*2-1)*Math.max(0,along/2-4)*2)/2;
    const b={id:'b'+buildings.length,block:id,x:+cx.toFixed(2),z:+cz.toFixed(2),w:+bw.toFixed(2),d:+bd.toFixed(2),floors,h:+(4.4+(floors-1)*3.4).toFixed(2),face,door,style,
     tint:[.78+rand()*.22,.78+rand()*.22,.78+rand()*.22],shop,name:shop==='police'?SHOPS.police.words[0]:pick(NAMES)+' '+pick(SHOPS[shop].words),awning:pick(CLOTHES),
     features:{waterTower:chance(.22),ac:int(0,4),antenna:chance(.3),garden:chance(.15),balconies:chance(.35),fireEscape:chance(.3),cornice:chance(.7),billboard:chance(.12),setback:floors>8&&chance(.5),columns:chance(.25)},seed:int(0,1e6)};
    buildings.push(b);block.buildings.push(b.id);
   }
  }
  // Street furniture along the curb and parked cars in the kerbside lane.
  const sides=[['n',bz0,'x',lot.x0,lot.x1],['s',bz1,'x',lot.x0,lot.x1],['w',bx0,'z',lot.z0,lot.z1],['e',bx1,'z',lot.z0,lot.z1]];
  for(const [side,line,axis,a0,a1]of sides){const sign=side==='n'||side==='w'?1:-1,doorStops=buildings.filter(b=>b.block===id&&b.face===side).map(b=>side==='n'||side==='s'?b.x+b.door:b.z+b.door);
   for(let t=a0+8;t<a1-8;t+=13+rand()*5){if(doorStops.some(dp=>Math.abs(dp-t)<3.4))continue;const kind=park?(chance(.7)?'tree':'lamp'):pick(['tree','tree','tree','lamp','lamp','bench','hydrant','bin','tree']);const off=line+sign*CITY.curb*1.13;curb.push({kind,x:axis==='x'?+t.toFixed(2):off,z:axis==='x'?off:+t.toFixed(2),side});}
   if(parked.length<260)for(let t=a0+10;t<a1-10;t+=7.5){if(!chance(.27))continue;if(doorStops.some(dp=>Math.abs(dp-t)<3))continue;const off=line+sign*4.4;parked.push({x:axis==='x'?+t.toFixed(2):off,z:axis==='x'?off:+t.toFixed(2),heading:axis==='x'?(sign>0?-Math.PI/2:Math.PI/2):(sign>0?Math.PI:0),type:pick(CAR_TYPES),color:pick(CAR_COLORS)});}
  }
 }
 const roads=roadSegments();
 // Bear navigation: road graph (intersections, every ~45 m, and each storefront) plus door nodes.
 const rooms=[],links=[],keyed=new Map();const node=(x,z,tag)=>{const k=Math.round(x*2)+','+Math.round(z*2);if(keyed.has(k))return keyed.get(k);const r={id:rooms.length,x:+x.toFixed(2),y:0,z:+z.toFixed(2),tag};rooms.push(r);keyed.set(k,r.id);return r.id;};
 const link=(a,b)=>{if(a!==b)links.push([a,b]);};const doorsOn=new Map();
 const doorPoint=(b,out)=>{const n={n:[0,-1],s:[0,1],w:[-1,0],e:[1,0]}[b.face],x=b.face==='n'||b.face==='s'?b.x+b.door:b.x+n[0]*b.w/2,z=b.face==='n'||b.face==='s'?b.z+n[1]*b.d/2:b.z+b.door;return{x:x+n[0]*out,z:z+n[1]*out};};
 for(const b of buildings){const blk=blocks[b.block],p=doorPoint(b,0),line=b.face==='n'?{axis:'z',v:blk.z0,t:p.x}:b.face==='s'?{axis:'z',v:blk.z1,t:p.x}:b.face==='w'?{axis:'x',v:blk.x0,t:p.z}:{axis:'x',v:blk.x1,t:p.z};const key=line.axis+line.v;if(!doorsOn.has(key))doorsOn.set(key,[]);doorsOn.get(key).push({b,t:line.t});}
 for(const [[x0,z0],[x1,z1]]of roads){const vertical=x0===x1,len=Math.hypot(x1-x0,z1-z0),cuts=new Set([0,len]);for(let t=45;t<len;t+=45)cuts.add(t);
  for(const [[a0,b0],[a1,b1]]of roads){if(vertical&&b0===b1&&x0>=Math.min(a0,a1)&&x0<=Math.max(a0,a1)&&b0>=Math.min(z0,z1)&&b0<=Math.max(z0,z1))cuts.add(Math.abs(b0-z0));if(!vertical&&a0===a1&&a0>=Math.min(x0,x1)&&a0<=Math.max(x0,x1)&&z0>=Math.min(b0,b1)&&z0<=Math.max(b0,b1))cuts.add(Math.abs(a0-x0));}
  const doors=doorsOn.get(vertical?'x'+x0:'z'+z0)||[];for(const d of doors){const t=vertical?d.t-z0:d.t-x0;if(t>0&&t<len)cuts.add(t);}
  const ts=[...cuts].sort((a,b)=>a-b);let prev=null;for(const t of ts){const id=node(vertical?x0:x0+t,vertical?z0+t:z0,'road');if(prev!==null)link(prev,id);prev=id;}
  for(const d of doors){const t=vertical?d.t-z0:d.t-x0;if(t<=0||t>=len)continue;const r=node(vertical?x0:x0+t,vertical?z0+t:z0,'road'),o=doorPoint(d.b,1.6),i=doorPoint(d.b,-3.2),on=node(o.x,o.z,'door'),inn=node(i.x,i.z,'inside');link(r,on);link(on,inn);d.b.nodes={outside:on,inside:inn,road:r};}}
 // Pedestrian sidewalks: a loop around every block, with crosswalks at the corners.
 const walk=[],walkLinks=[],wkey=new Map();const wnode=(x,z)=>{const k=Math.round(x)+','+Math.round(z);if(wkey.has(k))return wkey.get(k);const id=walk.length;walk.push({id,x,z});wkey.set(k,id);return id;};
 const corners=new Map();
 for(const blk of blocks){const s=CITY.sidewalk,x0=blk.x0+s,x1=blk.x1-s,z0=blk.z0+s,z1=blk.z1-s,pts=[];const edge=(ax,az,bx,bz)=>{const len=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.round(len/22));for(let k=0;k<n;k++)pts.push(wnode(ax+(bx-ax)*k/n,az+(bz-az)*k/n));};
  edge(x0,z0,x1,z0);edge(x1,z0,x1,z1);edge(x1,z1,x0,z1);edge(x0,z1,x0,z0);for(let k=0;k<pts.length;k++)walkLinks.push([pts[k],pts[(k+1)%pts.length]]);
  corners.set(blk.i+','+blk.j,{nw:wnode(x0,z0),ne:wnode(x1,z0),sw:wnode(x0,z1),se:wnode(x1,z1)});}
 for(const blk of blocks){const c=corners.get(blk.i+','+blk.j),east=corners.get((blk.i+1)+','+blk.j),south=corners.get(blk.i+','+(blk.j+1));if(east){walkLinks.push([c.ne,east.nw],[c.se,east.sw]);}if(south){walkLinks.push([c.sw,south.nw],[c.se,south.ne]);}}
 return{seed,blocks,buildings,parks,curb,parked,roads,nav:{rooms,links},walk:{nodes:walk,links:walkLinks}};
}
// Interior furniture for a building's ground floor, in world coordinates, keeping a clear lane
// from the door to the middle of the room.
export function interiorProps(b){
 const rand=seededRandom(b.seed^0x1abc),recipe=SHOPS[b.shop]||SHOPS.office,props=[],inner={x0:b.x-b.w/2+.55,x1:b.x+b.w/2-.55,z0:b.z-b.d/2+.55,z1:b.z+b.d/2-.55};
 const door=b.face==='n'||b.face==='s'?{x:b.x+b.door,z:b.face==='n'?inner.z0:inner.z1}:{x:b.face==='w'?inner.x0:inner.x1,z:b.z+b.door};
 const clear=(x,z,r)=>Math.hypot(x-door.x,z-door.z)>r+2.2&&!(b.face==='n'||b.face==='s'?Math.abs(x-door.x)<1.8+r:Math.abs(z-door.z)<1.8+r);
 const wallSides=['n','s','w','e'].filter(s=>s!==b.face).concat([b.face]);let k=0;
 for(const side of wallSides)for(let t=-.5;t<=.5;t+=.25){const kind=recipe.wall[(k++)%recipe.wall.length],along=side==='n'||side==='s';const x=along?b.x+t*(b.w-4):side==='w'?inner.x0+.6:inner.x1-.6,z=along?(side==='n'?inner.z0+.6:inner.z1-.6):b.z+t*(b.d-4);const rot=side==='n'?0:side==='s'?2:side==='w'?1:3;if(clear(x,z,1.2)&&(side!==b.face||rand()<.5))props.push({kind,x:+x.toFixed(2),z:+z.toFixed(2),rot});}
 const cx=(inner.x0+inner.x1)/2,cz=(inner.z0+inner.z1)/2;for(let i=0;i<recipe.center.length;i++){const x=cx+(i-(recipe.center.length-1)/2)*3.4,z=cz+(rand()<.5?-1:1)*Math.min(3,(inner.z1-inner.z0)/4);if(clear(x,z,1.6)&&x>inner.x0+2&&x<inner.x1-2)props.push({kind:recipe.center[i],x:+x.toFixed(2),z:+z.toFixed(2),rot:Math.floor(rand()*2)*2});}
 // Drop anything that overlaps another piece or pokes outside the room.
 const kept=[],boxes=[];for(const p of props){const parts=partsOf(p);if(parts.some(q=>q.x-q.w/2<inner.x0||q.x+q.w/2>inner.x1||q.z-q.d/2<inner.z0||q.z+q.d/2>inner.z1))continue;if(parts.some(q=>boxes.some(o=>Math.abs(q.x-o.x)<(q.w+o.w)/2+.1&&Math.abs(q.z-o.z)<(q.d+o.d)/2+.1)))continue;boxes.push(...parts);kept.push(p);}
 return{props:kept,door,inner,floor:recipe.floor};
}
