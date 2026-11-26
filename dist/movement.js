export const PLAYER_HEIGHT=1.8, JUMP_SPEED=6.2, GRAVITY=18;
export function beginJump(body){if(!body.grounded)return false;body.velocity=JUMP_SPEED;body.grounded=false;return true;}
export function advanceVertical(body,dt,ground,ceiling=Infinity){
 if(body.grounded&&ground!==null&&Math.abs(ground-body.feet)<.4){body.feet=ground;body.velocity=0;return 0;}
 body.grounded=false;body.velocity-=GRAVITY*dt;body.feet+=body.velocity*dt;
 if(body.velocity>0&&body.feet+PLAYER_HEIGHT>ceiling){body.feet=ceiling-PLAYER_HEIGHT;body.velocity=0;}
 if(ground!==null&&body.velocity<=0&&body.feet<=ground){const impact=body.velocity;body.feet=ground;body.velocity=0;body.grounded=true;return impact< -10?Math.abs(impact)*2:0;}
 return 0;
}
export function insideStairwell(x,z){return x>=16&&x<=24&&z>=-33.6&&z<=-18.4;}
export function safeStairStep(from,to,radius=.32){
 // Permanent handrail containment survives damage to the stairwell walls.
 if(!insideStairwell(from.x,from.z)||from.z> -20&&from.feet<3)return true;
 if(to.x<16+radius||to.x>24-radius||to.z< -33.6+radius)return false;
 if(from.feet>3&&to.z> -21&&to.x<20.3+radius)return false;
 if(to.z> -18.45-radius&&from.feet>3)return false;
 if(to.z> -30.2&&to.z< -20.65&&Math.abs(to.x-20)<.18+radius)return false;
 return true;
}
export function reachesNextFloor(floor,p,feet){return floor<100&&floor>0&&p.x>20.5&&p.x<23.6&&p.z> -20.6&&p.z< -18.7&&feet>=5.25;}
