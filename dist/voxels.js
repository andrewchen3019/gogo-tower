// Shared collision/damage math used by both rendered surfaces and regression tests.
export function intersectsBody(cell,x,z,feet,radius=.32,height=1.8,lift=0){
 if(cell.hp<=0||cell.y+lift+cell.sy/2<=feet+.12||cell.y+lift-cell.sy/2>=feet+height)return false;
 const dx=Math.max(Math.abs(x-cell.x)-cell.sx/2,0),dz=Math.max(Math.abs(z-cell.z)-cell.sz/2,0);
 return dx*dx+dz*dz<radius*radius;
}
export function damageCell(cell,damage){if(cell.hp<=0||damage<=0)return false;cell.hp=Math.max(0,cell.hp-damage);return cell.hp===0;}
export function makePanel({x,z,axis='x',width=8,height=4.4,bottom=0,kind='wall',opening=false,window=false}){
 const cols=Math.round(width/.4),rows=Math.round(height/.55),cw=width/cols,ch=height/rows,cells=[];
 for(let c=0;c<cols;c++)for(let r=0;r<rows;r++){
  const along=-width/2+(c+.5)*cw,y=bottom+(r+.5)*ch;
  if(opening&&Math.abs(along)<1.21&&y<3.31)continue;
  if(window&&Math.abs(along)<2.41&&y>1.05&&y<3.31)continue;
  const hp=kind==='door'?34:kind==='glass'?8:88;
  cells.push({x:x+(axis==='x'?along:0),y,z:z+(axis==='z'?along:0),sx:axis==='x'?cw:.24,sy:ch,sz:axis==='z'?cw:.24,hp,max:hp,kind});
 }
 return cells;
}
