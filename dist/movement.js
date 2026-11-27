import {toLocal,insideTower,towerHeight,insideFootprint as onPlate,insideElevator} from './layout.js';
const insideFootprint=(x,z)=>onPlate(x,z)||insideElevator(x,z);
export const PLAYER_HEIGHT=1.8, JUMP_SPEED=6.2, GRAVITY=18;
export function beginJump(body){if(!body.grounded)return false;body.velocity=JUMP_SPEED;body.grounded=false;return true;}
export function advanceVertical(body,dt,ground,ceiling=Infinity){
 if(body.grounded&&ground!==null&&Math.abs(ground-body.feet)<.4){body.feet=ground;body.velocity=0;return 0;}
 body.grounded=false;body.velocity-=GRAVITY*dt;body.feet+=body.velocity*dt;
 if(body.velocity>0&&body.feet+PLAYER_HEIGHT>ceiling){body.feet=ceiling-PLAYER_HEIGHT;body.velocity=0;}
 if(ground!==null&&body.velocity<=0&&body.feet<=ground){const impact=body.velocity;body.feet=ground;body.velocity=0;body.grounded=true;return impact< -10?Math.abs(impact)*2:0;}
 return 0;
}
// Which tower (if any) contains a point.
export function towerAt(towers,x,z){for(const t of towers){const l=toLocal(t.slot,x,z);if(l.w>0&&insideTower(l.u,l.w))return{tower:t,...l};}return null;}
// Tower doorways only join the floor at matching levels, so no doorway is a drop.
export function safeStairStep(from,to,towers=[],radius=.32){
 const a=towerAt(towers,from.x,from.z),b=towerAt(towers,to.x,to.z);
 if(!a&&!b)return insideFootprint(to.x,to.z);
 if(a&&b&&a.tower===b.tower)return true;
 const level=a?from.feet:0,target=b?towerHeight(b.u,b.w,from.feet-b.tower.offset)+b.tower.offset:insideFootprint(to.x,to.z)?0:null;
 return target!==null&&Math.abs(target-level)<.5&&Math.abs(target-from.feet)<.5;
}
// Climbing past the switchback landing of the departure tower hands over to the next floor.
export function reachesNextFloor(floor,p,feet,towers=[]){
 if(floor<1||floor>=100)return false;const t=towers.find(t=>t.role==='departure');if(!t)return false;
 const l=toLocal(t.slot,p.x,p.z);if(!(l.w>0&&insideTower(l.u,l.w)))return false;
 return feet-t.offset>=2.6&&(l.w>=10.6||l.u>=.3);
}
